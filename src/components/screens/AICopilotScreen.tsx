import '../../styles/workspace-tools.css';
import '../../styles/mentor.css';
import { MentorAnswer, MentorMark, MentorModelPicker, type MentorSource } from '../ai/MentorControls';
import { aiToolLabel } from '../../project/aiToolLabel';
import { projectMemory } from '../../project/mentorModels';
import { readJourney, withJourney } from '../../project/projectJourney';
import { planningBlueprint } from '../../project/productPlan';
import { userFacingError } from '../../utils/userFacingError';
import { storage } from '../../utils/browserStorage';
import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp, Square, ChevronDown, FolderOpen, LayoutTemplate, Database, MessageCircle, Terminal,
  GraduationCap, MoreHorizontal, LockKeyhole, LoaderCircle,
  Copy,
  Sparkles,
  Bug,
  Code2,
  WandSparkles,
  ShieldCheck,
  BookOpen,
  Rocket,
  Paperclip,
  X,
  ArrowUpRight,
} from 'lucide-react';
import type { Project } from '../../types/blueprint';
import { useAuth } from '../../firebase/authContext';
import { recordActivity, recordErrorActivity } from '../../utils/activityStore';
import {
  getAiConversation,
  saveAiConversation,
  type PersistedAiMessage,
} from '../../firebase/aiConversationService';
import { buildMentorProjectEvidence } from '../../utils/mentorContext';
import { ChatHandoff, tavoError } from '../ai/TavoTools';
import { defaultMentorModel, mentorBrief, mentorModels, type MentorModel } from '../../project/mentorModels';
import { copyTextSafely } from '../../utils/copyText';
import { DeviceMentor } from '../../services/deviceMentor';
import { askProjectMentor } from '../../services/workspaceMentor';
import type { WorkspaceModelSelection } from '../../services/workspaceModels';
import { WorkspaceModelPicker } from './ModelsWorkspace';

type CopilotMode = 'guided' | 'normal' | 'expert';
type ChatMessage = PersistedAiMessage & { quickReply?: boolean };
type UnsentDraft = { text: string; image?: string; name: string };

// A greeting is a UI shortcut, never a fallback for a failed model request.
const greeting = /^(?:hi|hey|hello|hiya|good (?:morning|afternoon|evening))(?:[ ,]+ta[bv]o(?: ai)?)?[!.?,\s👋]*$/iu;

interface AICopilotScreenProps {
  project: Project;
  onSave: (project: Project) => Promise<void>;
}

export const AICopilotScreen: React.FC<AICopilotScreenProps> = ({ project, onSave }) => {
  const milestoneId = new URLSearchParams(location.search).get('item') || undefined;
  const memory = React.useMemo(() => projectMemory(project, milestoneId), [project, milestoneId]);
  const [includeMemory, setIncludeMemory] = useState(true);
  const [note, setNote] = useState(() => readJourney(project).mentorNote || '');
  const [savingNote, setSavingNote] = useState(false);
  const [noteStatus, setNoteStatus] = useState('');
  const contextRef = useRef<HTMLDetailsElement>(null);
  const noteRef = useRef<HTMLTextAreaElement>(null);
  async function saveNote() {
    if (savingNote) return;
    setSavingNote(true);
    setNoteStatus('');
    try {
      await onSave(withJourney(project, { ...readJourney(project), mentorNote: note.trim() }));
      setNoteStatus(note.trim() ? 'Saved for this project.' : 'Project note removed.');
    } catch (error) {
      setNoteStatus(userFacingError(error, 'Could not save. Your note is still here.'));
    } finally { setSavingNote(false); }
  }
  const { user } = useAuth();
  const [mode, setMode] = useState<CopilotMode>(() => {
    const saved = storage.getItem('devmentor_copilot_mode');
    return saved === 'normal' || saved === 'expert' ? saved : 'guided';
  });
  const [cloudMessages, setMessages] = useState<ChatMessage[]>([]);
  const [deviceMessages, setDeviceMessages] = useState<ChatMessage[]>([]);
  const [initialFreeModel] = useState(() => new URLSearchParams(location.search).get('freeModel'));
  const [provider, setProvider] = useState<MentorSource>(initialFreeModel ? 'linked' : 'gemini');
  const onDevice = provider === 'device';
  const linked = provider === 'linked';
  const [model, setModel] = useState<MentorModel>(() => {
    const saved = storage.getItem('heytavo_mentor_model');
    return saved && Object.hasOwn(mentorModels, saved) ? saved as MentorModel : defaultMentorModel;
  });
  const [moreIdeas, setMoreIdeas] = useState(false);
  const [readingFile, setReadingFile] = useState(false);
  const [geminiMessages, setGeminiMessages] = useState<ChatMessage[]>([]);
  const [geminiFailure, setGeminiFailure] = useState('');
  const [feedback, setFeedback] = useState('');
  const [attachmentError, setAttachmentError] = useState('');
  const geminiRequest = useRef<AbortController | null>(null);
  const [deviceStatus, setDeviceStatus] = useState('');
  const [deviceError, setDeviceError] = useState('');
  const deviceRequest = useRef<AbortController | null>(null);
  const [device] = useState(() => new DeviceMentor());
  useEffect(() => () => {
    deviceRequest.current?.abort();
    geminiRequest.current?.abort();
    device.close();
  }, [device, project.id, user?.uid]);
  const messages = onDevice ? deviceMessages : linked ? cloudMessages : geminiMessages;
  const [historyLoading, setHistoryLoading] = useState(Boolean(user?.uid));
  const [historyError, setHistoryError] = useState('');
  const [connectionError, setConnectionError] = useState(false);

  const [selection, setSelection] = useState<WorkspaceModelSelection | null>(
    initialFreeModel && initialFreeModel !== 'choose' ? {connectionId:'workers-free',modelId:initialFreeModel} : null
  );
  const [lastVerified, setLastVerified] = useState<WorkspaceModelSelection>();
  const [question, setQuestion] = useState('');
  const [unsent, setUnsent] = useState<UnsentDraft | null>(null);
  const [preview, setPreview] = useState('');
  const [loading, setLoading] = useState(false);
  const [imageDataUrl, setImageDataUrl] = useState<string>();
  const [imageName, setImageName] = useState('');
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const conversationRef = useRef<HTMLDivElement>(null);
  const streamScroll = useRef<number | null>(null);
  useEffect(() => {
    const log = conversationRef.current;
    if (!log) {
      streamScroll.current = null;
      return;
    }
    // Keep the reply in view as it grows, unless the reader scrolled away.
    if (streamScroll.current !== null && Math.abs(log.scrollTop - streamScroll.current) > 2) {
      if (!preview) streamScroll.current = null;
      return;
    }
    const last = log.lastElementChild;
    // Show the beginning of a long answer instead of skipping to its end.
    log.scrollTop = last instanceof HTMLElement && last.clientHeight > log.clientHeight ? last.offsetTop : log.scrollHeight;
    streamScroll.current = preview ? log.scrollTop : null;
  }, [messages, loading, historyLoading, preview]);

  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    if (!linked) return;
    if (!user?.uid) {
      setMessages([]);
      setHistoryLoading(false);
      return;
    }
    setHistoryLoading(true);
    setHistoryError('');
    getAiConversation(user.uid, project.id)
      .then((items) => {
        if (active) setMessages(items);
      })
      .catch((error) => {
        if (active) setHistoryError(userFacingError(error, 'Could not load linked chat history.'));
      })
      .finally(() => {
        if (active) setHistoryLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.uid, project.id, linked]);

  const persistMessages = (next: ChatMessage[]) => {
    if (!user?.uid) return;
    saveAiConversation(user.uid, project.id, next.slice(-40)).catch((error) =>
      setHistoryError(userFacingError(error, 'linked chat history could not be saved.')),
    );
  };

  useEffect(() => {
    const userKey = `devmentor_copilot_prefill:${user?.uid || 'anonymous'}`;
    const projectKey = `${userKey}:${project.id}`;
    const prefill = storage.getItem(projectKey) || storage.getItem(userKey);
    if (prefill) {
      setQuestion(prefill);
      storage.removeItem(userKey);
      storage.removeItem(projectKey);
    }
  }, [user?.uid, project.id]);

  const changeMode = (next: CopilotMode) => {
    setMode(next);
    storage.setItem('devmentor_copilot_mode', next);
  };

  // Each send handler closes over the submitted draft. Clear the composer
  // before awaiting the provider and never clear a follow-up on success.
  function clearComposer() {
    setQuestion('');
    setImageDataUrl(undefined);
    setImageName('');
    setFeedback('');
    setAttachmentError('');
    setUnsent(null);
  }

  function restoreDraft() {
    if (inputRef.current?.value) {
      setUnsent({ text: question, image: imageDataUrl, name: imageName });
      return;
    }
    setQuestion(question);
    setImageDataUrl(imageDataUrl);
    setImageName(imageName);
  }

  async function sendGemini(message: string, screenshot?: string) {
    const text = message.trim() || (screenshot ? 'Review this screenshot and explain the next step.' : '');
    if (loading || !text || geminiRequest.current) return;
    if (text.length > 30000) {
      setGeminiFailure('Shorten your message to 30,000 characters and try again.');
      return;
    }
    clearComposer();
    setGeminiFailure('');
    if (!screenshot && greeting.test(text)) {
      setGeminiMessages([...geminiMessages,
        { role: 'user', text, quickReply: true },
        { role: 'assistant', text: 'Hi! What would you like to work on in ' + project.title + '?', quickReply: true },
      ]);
      return;
    }
    const controller = new AbortController();
    geminiRequest.current = controller;
    setLoading(true);
    const pending: ChatMessage = { role: 'user', text };
    setGeminiMessages([...geminiMessages, pending]);
    // Firebase's request timeout ends when the stream opens. Bound idle
    // time as well, while allowing long answers that are making progress.
    const expire = () => controller.abort(new DOMException('Response timed out', 'TimeoutError'));
    let partialText = "";
    let idleTimer = setTimeout(expire, 60_000);
    try {
      const { askCloudMentor } = await import('../../firebase/aiLogicService');
      controller.signal.throwIfAborted();
      const reply = await askCloudMentor({
        project, model, message: text, imageDataUrl: screenshot, milestoneId, includeMemory,
        copilotMode: mode, conversation: geminiMessages.filter(item => !item.quickReply), signal: controller.signal,
        onPartial: partial => {
          if (controller.signal.aborted || geminiRequest.current !== controller) return;
          clearTimeout(idleTimer);
          idleTimer = setTimeout(expire, 60_000);
          partialText = partial;
          setPreview(partial);
        },
      });
      controller.signal.throwIfAborted();
      setGeminiMessages([...geminiMessages, pending, { role: 'assistant', text: reply.text, model: reply.model }]);
    } catch (error) {
      setGeminiMessages(partialText && (!controller.signal.aborted || controller.signal.reason?.name === 'TimeoutError') ? [...geminiMessages, pending, {
        role: 'assistant', text: 'Incomplete answer · review before using\n\n' + partialText,
      }] : geminiMessages);
      restoreDraft();
      if (controller.signal.reason?.name === 'TimeoutError') setGeminiFailure('Tavo AI took too long to respond. Please try again.');
      else if (controller.signal.aborted) setFeedback('Stopped. Your draft is unchanged.');
      else setGeminiFailure(tavoError(error));
    } finally {
      clearTimeout(idleTimer);
      setPreview('');
      geminiRequest.current = null;
      setLoading(false);
    }
  }

  async function sendOnDevice(message: string) {
    if (loading || !message.trim() || imageDataUrl || deviceRequest.current) return;
    if (message.length > 4000) {
      setDeviceError('Shorten your question to 4,000 characters for this model.');
      return;
    }
    const controller = new AbortController();
    deviceRequest.current = controller;
    setDeviceError('');
    clearComposer();
    setLoading(true);
    const userMessage: ChatMessage = { role: 'user', text: message.trim() };
    setDeviceMessages([...deviceMessages, userMessage]);
    try {
      const instructions = {
        guided: 'Use plain language. Explain one small next step and how to check it.',
        normal: 'Give a concise answer with a practical example.',
        expert: 'Give a technical answer covering tradeoffs and a verification step.',
      };
      const answer = await device.ask({
        instructions: instructions[mode],
        context: [project.title, includeMemory && memory.summary.slice(0, 900), project.appIdea.slice(0, 400), JSON.stringify(project.blueprint.overview.recommendedStack)].filter(Boolean).join(' · '),
        history: deviceMessages.slice(-4).map(item => ({ role: item.role, content: item.text.slice(0, 450) })),
        question: userMessage.text,
      }, controller.signal, setDeviceStatus);
      setDeviceMessages([...deviceMessages, userMessage, { role: 'assistant', text: answer }]);
    } catch {
      setDeviceMessages(deviceMessages);
      restoreDraft();
      if (controller.signal.aborted) setFeedback('Stopped. Your draft is unchanged.');
      else setDeviceError('The model could not finish. Check your download and available memory, then retry. Your question is still here.');
    } finally {
      deviceRequest.current = null;
      setLoading(false);
      setDeviceStatus('');
    }
  }

  const sendRequest = async (message: string, screenshot?: string) => {
    const text = message.trim() || (screenshot ? `Review this screenshot: ${imageName}` : '');
    if (!text || !linked || !selection || loading) return;
    clearComposer();
    setLoading(true);
    setHistoryError('');
    setConnectionError(false);
    const userMessage: ChatMessage = { role: 'user', text, createdAt: new Date().toISOString() };
    // The pending turn is visible locally, but a retry must not duplicate history.
    setMessages([...messages, userMessage]);
    try {
      const data = await askProjectMentor(user, {
        selection,
        mode,
        imageDataUrl: screenshot,
        prompt: JSON.stringify({
          question: text.slice(0, 8000),
          projectContext: {
            savedContext: includeMemory ? memory.summary : undefined,
            title: project.title,
            goal: project.appIdea.slice(0, 4000),
            stack: project.blueprint.overview.recommendedStack,
            pages: blueprint.pages.slice(0, 12).map(({ path, name }) => ({ path, name })),
          },
          evidence: {
            source: projectEvidence.source,
            qa: projectEvidence.qa,
            deployment: projectEvidence.deployment,
            repository: projectEvidence.repository,
          },
          conversation: messages.slice(-8).map(({ role, text }) => ({ role, text: text.slice(0, 1200) })),
        }),
      });
      setLastVerified(data.selection);
      const assistantMessage: ChatMessage = {
        role: 'assistant',
        text: data.answer,
        mode,
        model: data.selection.modelId,
        createdAt: new Date().toISOString(),
      };
      const next = [...messages, userMessage, assistantMessage];
      setMessages(next);
      persistMessages(next);
      if (user?.uid)
        recordActivity(user.uid, {
          type: 'ai',
          title: 'Tavo AI guidance received',
          detail: text.slice(0, 180),
          projectId: project.id,
          screen: 'ai_copilot',
          severity: 'info',
        });
    } catch (error: any) {
      setMessages(messages);
      restoreDraft();
      const message = userFacingError(error, 'Tavo AI could not answer. Please retry.');
      setHistoryError(message);
      setConnectionError(['connection_missing', 'credential_invalid', 'quota_exceeded', 'model_unavailable'].includes(error?.code));
      if (user?.uid)
        recordErrorActivity(
          user.uid,
          `HeyTavo API: ${error instanceof Error ? error.message : String(error)}`,
          'ai_copilot',
          project.id,
        );
    } finally {
      setLoading(false);
    }
  };

  const handleImage = (file?: File) => {
    setAttachmentError('');
    if (!file || loading || readingFile || onDevice) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setAttachmentError('Choose a PNG, JPEG or WebP screenshot.');
      return;
    }
    if (file.size > 2.5 * 1024 * 1024) {
      setAttachmentError('Please upload an image smaller than 2.5 MB.');
      return;
    }
    const reader = new FileReader();
    setReadingFile(true);
    reader.onloadend = () => setReadingFile(false);
    reader.onerror = () => setAttachmentError('Could not open this screenshot. Choose another image.');
    reader.onload = () => {
      setImageDataUrl(String(reader.result));
      setImageName(file.name);
    };
    reader.readAsDataURL(file);
  };

  const projectEvidence = React.useMemo(() => buildMentorProjectEvidence(project, user?.uid), [project, user?.uid]);
  const contextFacts = [
    `Goal: ${project.appIdea}`,
    `Frontend: ${project.blueprint.overview.recommendedStack.frontend}`,
    `Backend: ${project.blueprint.overview.recommendedStack.backend}`,
    `Database: ${project.blueprint.overview.recommendedStack.database}`,
    `Auth: ${project.needsLogin ? project.blueprint.overview.recommendedStack.auth : 'Not required'}`,
    `AI feature: ${project.needsAI ? 'Required by project brief' : 'Optional / not required'}`,
  ];

  const blueprint = React.useMemo(() => planningBlueprint(project), [project]);
  const page = blueprint.productPlan?.pages.find(p => p.route !== '/login');
  const firstScreen = page ? { name: page.name, path: page.route } : blueprint.pages.find(p => p.path !== '/login');
  const tables = blueprint.database.tables;
  const firstTable = tables.find(t => !/^(profiles|users|workspaces|memberships|ai_runs)$/.test(t.name)) || tables[0];
  const firstApi = blueprint.backend.endpoints.find(e => firstTable && e.path.split('/').includes(firstTable.name)) || blueprint.backend.endpoints[0];
  const workflows = [
    {
      icon: LayoutTemplate, label: 'Frontend prompt', detail: firstScreen?.name || 'Main screen',
      prompt: `Write a ready-to-paste implementation prompt for ${firstScreen ? firstScreen.name + ' (' + firstScreen.path + ')' : 'the main screen'}. Trace the main action, empty and failure states, mobile layout and keyboard checks.`,
    },
    ...(firstApi ? [{
      icon: Code2, label: 'API prompt', detail: firstApi.method + ' ' + firstApi.path,
      prompt: `Write a build prompt for ${firstApi.method} ${firstApi.path}. Include an example contract, input validation, permissions and a test for each important failure.`,
    }] : []),
    ...(firstTable ? [{
      icon: Database, label: 'Database prompt', detail: firstTable.name,
      prompt: `Write a migration prompt for ${firstTable.name} with field constraints, queries, indexes, access checks, test fixtures and a safe rollback for my database engine.`,
    }] : []),
    {
      icon: WandSparkles,
      label: 'Plan a feature', detail: 'Scope the next change',
      prompt:
        'I want to add a feature to this project. Ask me what feature I want, then guide me one safe step at a time. Do not dump the full implementation until you understand the requirement.',
    },
    {
      icon: Bug,
      label: 'Debug an error', detail: 'Find the cause and test a fix',
      prompt:
        'Help me debug an error. Ask me to paste the exact error first, then explain it in beginner language before suggesting changes.',
    },
    {
      icon: BookOpen,
      label: 'Explain code',
      prompt:
        'Help me understand some code. Ask me to paste the code or name the part I do not understand, then explain it simply with an example.',
    },
    {
      icon: Code2,
      label: 'Review code',
      prompt:
        'Ask me for the code or diff and its intended behavior. Review it for correctness, maintainability, and missing tests using the active project as context.',
    },
    {
      icon: ShieldCheck,
      label: 'Check safety',
      prompt:
        'Review the change I am planning for security and beginner mistakes. Ask what I changed, then tell me what to verify before I continue.',
    },
    {
      icon: Rocket,
      label: 'Prepare to launch',
      prompt:
        'Help me prepare this project for deployment. Ask what platform I plan to deploy on, then guide me through the launch checks one at a time.',
    },
  ];

  const pending = loading || readingFile || (linked && historyLoading);
  const limit = onDevice ? 4000 : linked ? 8000 : 30000;
  const tooLong = question.length > limit;
  const hasChat = messages.length > 0;
  const freeModel = linked && selection?.connectionId === 'workers-free';
  const personalKey = linked && selection?.connectionId.startsWith('byok-');
  const textOnly = freeModel || personalKey;
  const ready = !(textOnly && imageDataUrl) && !pending && !tooLong && (!linked || !!selection) && (!!question.trim() || !!imageDataUrl);
  const failure = linked ? historyError : onDevice ? deviceError : geminiFailure;
  const modeOptions = [
    { id: 'guided', label: 'Guided', icon: GraduationCap, hint: 'Step-by-step explanations with checks' },
    { id: 'normal', label: 'Standard', icon: MessageCircle, hint: 'Concise answers with examples' },
    { id: 'expert', label: 'Expert', icon: Terminal, hint: 'Implementation details and tradeoffs' },
  ] as const;
  const resetFeedback = () => {
    setFeedback('');
    setGeminiFailure('');
    setDeviceError('');
    setAttachmentError('');
  };
  const insertIdea = (text: string) => {
    resetFeedback();
    setQuestion(current => current.trim() ? current + '\n' + text : text);
    setMoreIdeas(false);
    requestAnimationFrame(() => {
      const input = inputRef.current;
      input?.focus();
      input?.setSelectionRange(input.value.length, input.value.length);
      input?.scrollIntoView({ block: 'nearest' });
    });
  };
  const starter = ({ icon: Icon, label, detail, prompt }: typeof workflows[number]) =>
    <button type="button" key={label} disabled={pending} onClick={() => insertIdea(prompt)}>
      <Icon size={17} aria-hidden="true" />
      <span>{label}{detail && <small title={detail}>{detail}</small>}</span>
      <ArrowUpRight size={15} aria-hidden="true" />
    </button>;

  return (
    <div className={'mentor-page' + (hasChat ? ' has-chat' : '')}>
      <div className="mentor-head">
        <details ref={contextRef} className="mentor-context">
          <summary aria-label={'Project context for ' + project.title}>
            <FolderOpen size={17} /><strong>{project.title}</strong><ChevronDown size={15} />
          </summary>
          <div>
            <h2>Project context</h2>
            <p>{project.title}</p>
            <label className="mt-3 block font-semibold">Project memory
              <textarea aria-label="Project memory" ref={noteRef} className="tool-field block w-full mt-2" value={note} disabled={savingNote}
                onChange={event => { setNote(event.target.value); setNoteStatus(''); }} maxLength={1200} rows={3}
                placeholder="Save a decision, useful answer or approach to avoid repeating."/>
            </label>
            <p className="text-xs text-ui-muted">Only save details you want in future prompts. Leave out private data and keys. Clear the note and save to remove it.</p>
            <button className="tool-button my-2" type="button" onClick={() => void saveNote()} disabled={savingNote || pending}>{savingNote ? 'Saving…' : 'Save project note'}</button>
            <p role="status">{noteStatus}</p>
            <label><input type="checkbox" checked={includeMemory} disabled={pending} onChange={event => setIncludeMemory(event.target.checked)}/> Include project memory with the next message</label>
            {includeMemory && <p className="whitespace-pre-line my-2">{memory.summary}</p>}
            <ul>{contextFacts.map(fact => <li key={fact}>{fact}</li>)}
              {projectEvidence.repository && <li>Repository findings · {projectEvidence.repository.findings.length}</li>}
              <li>Tests · {projectEvidence.qa.failed} failed, {projectEvidence.qa.passed} passed</li>
              <li>Deployment checks · {projectEvidence.deployment.verified} of {projectEvidence.deployment.totalChecks} verified</li>
            </ul>
          </div>
        </details>
        <div className="mentor-modes" role="group" aria-label="Response style">
          {modeOptions.map(({id, label, icon: Icon, hint}) =>
            <button key={id} aria-pressed={mode === id} title={hint} onClick={() => changeMode(id)}>
              <Icon size={15} aria-hidden="true" />{label}
            </button>)}
        </div>
      </div>
      <div className="mentor-desk">
        {linked && historyLoading ? <p role="status">Loading your conversation…</p> :
          !hasChat ? <div className="mentor-welcome">
            <MentorMark />
            <h1>What can I help you <em>build?</em></h1>
            <p>{modeOptions.find(item => item.id === mode)?.hint} for your project.</p>
            {includeMemory && memory.milestone && <button type="button" className="tool-button mt-3" onClick={() => insertIdea(
              memory.attempts.at(-1)?.status === 'attempted'
                ? 'Help me fix the last reported failure on “' + memory.milestone!.title + '”. Compare my attempts and show me how to retest.'
                : 'Walk me through the next check for “' + memory.milestone!.title + '”.'
            )}><Sparkles size={15}/> Continue · {memory.milestone.title}</button>}
          </div> :
          <div ref={conversationRef} className="mentor-log" role="log" aria-label="Conversation" tabIndex={0}>
            <h1 className="sr-only">Tavo AI conversation</h1>
            {messages.map((message, index) => message.role === 'user'
              ? <div className="mentor-mine" key={index}>{message.text}</div>
              : <article key={index} className="mentor-reply">
                <header><Sparkles size={16} />{message.quickReply ? 'Tavo AI · Local greeting' : onDevice ? 'Qwen · On this device' : linked ? aiToolLabel(message.model || 'Linked model')
                  : mentorModels[message.model as MentorModel] || 'Tavo AI'}</header>
                <MentorAnswer text={message.text} />
                <button type="button" onClick={async () => setFeedback(
                  await copyTextSafely(message.text) ? 'Answer copied.' : 'Select the answer and copy it manually.'
                )}><Copy size={14} /> Copy answer</button>
                {!message.quickReply && <button type="button" disabled={pending || savingNote} onClick={() => {
                  if (contextRef.current) contextRef.current.open = true;
                  const next = [note.trim(), message.text].filter(Boolean).join('\n\n');
                  setNote(next.slice(0, 1200));
                  setNoteStatus(next.length > 1200 ? 'Only the first 1,200 characters fit. Edit before saving.' : 'Review this excerpt and save it to remember it.');
                  noteRef.current?.focus();
                }}>Add to project note</button>}
              </article>)}
            {preview && <article className="mentor-reply" aria-busy="true">
              <header><Sparkles size={16} />{mentorModels[model]}</header>
              <MentorAnswer text={preview} />
            </article>}
            {loading && !preview && <div className="mentor-thinking" role="status">
              <LoaderCircle className="motion-safe:animate-spin" size={16} />{onDevice ? deviceStatus || 'Starting the model…' : 'Waiting for a reply…'}
            </div>}
          </div>}
        {(failure || attachmentError) && <div role="alert" className="mentor-alert">
          {attachmentError || failure}
          {!attachmentError && linked && connectionError && <> <a href="/?screen=models">Reconnect in Models</a></>}
        </div>}
        {feedback && <p role="status" className="mentor-feedback">{feedback}</p>}
        {unsent && <div className="mentor-unsent">
          <span>Your previous draft is still available.</span>
          <button type="button" disabled={!!unsent.image && (onDevice || !!imageDataUrl || readingFile)}
            onClick={() => {
              setQuestion(current => [unsent.text, current].filter(Boolean).join('\n'));
              if (unsent.image) { setImageDataUrl(unsent.image); setImageName(unsent.name); }
              setUnsent(null);
              inputRef.current?.focus();
            }}>Insert previous draft</button>
          <button type="button" aria-label="Dismiss previous draft" onClick={() => setUnsent(null)}><X size={16} /></button>
        </div>}
        {linked && <div className="mentor-linked">
          <WorkspaceModelPicker lastVerified={lastVerified} value={selection} onChange={setSelection} disabled={loading}
            missingRouteHint="Linked models are offline here. Choose Tavo AI to continue without a download." />
        </div>}
        {onDevice && <p className="mentor-device">Qwen2.5 Coder 0.5B · Text only. Your first message downloads about 670 MB from Hugging Face and HeyTavo unless cached.</p>}
        <form className="mentor-compose" onSubmit={event => {
          event.preventDefault();
          if (!ready) return;
          if (onDevice) void sendOnDevice(question);
          else if (linked) void sendRequest(question, imageDataUrl);
          else void sendGemini(question, imageDataUrl);
        }}>
          {imageDataUrl && <div className="mentor-attachment">
            <img src={imageDataUrl} alt="Attached screenshot" />
            <span>{imageName}</span>
            <button type="button" aria-label="Remove screenshot" disabled={loading}
              onClick={() => { setImageDataUrl(undefined); setImageName(''); setAttachmentError(''); }}><X size={16} /></button>
          </div>}
          <textarea ref={inputRef} rows={2} aria-label="Message Tavo AI" aria-describedby="mentor-disclosure"
            value={question} placeholder="Ask Tavo AI about your project…"
            onChange={event => { setQuestion(event.target.value); resetFeedback(); }}
            onPaste={event => {
              const file = event.clipboardData.files[0];
              if (file && !onDevice && !textOnly && !loading) { event.preventDefault(); handleImage(file); }
            }}
            onKeyDown={event => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && !event.repeat) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden
            onChange={event => { handleImage(event.target.files?.[0]); event.target.value = ''; }} />
          <div className="mentor-toolbar">
            {!onDevice && !textOnly && <button className="mentor-attach" type="button" aria-label="Attach screenshot" title="Attach screenshot · PNG, JPEG or WebP"
              onClick={() => fileRef.current?.click()} disabled={loading || readingFile}>
              <Paperclip size={18} />
            </button>}
            <MentorModelPicker source={provider} model={model} busy={loading || readingFile} attached={!!imageDataUrl}
              select={(id, next) => {
                if (id !== provider && onDevice) device.close();
                if (id === 'linked' && !linked) { setHistoryLoading(!!user?.uid); setSelection(null); }
                resetFeedback();
                setProvider(id);
                setModel(next);
                storage.setItem('heytavo_mentor_model', next);
              }} />
            <span className="mentor-shortcut"><kbd>Shift</kbd> + <kbd>Enter</kbd> for a new line</span>
            {loading && !linked
              ? <button key="stop" className="mentor-send" type="button" title="Stop response" aria-label="Stop response"
                  onClick={event => {
                    // A fast abort can restore the submit button during this same click.
                    event.preventDefault();
                    (onDevice ? deviceRequest : geminiRequest).current?.abort();
                  }}><Square size={15} fill="currentColor" /></button>
              : <button key="send" className="mentor-send" type="submit" title="Send message (Enter)" disabled={!ready} aria-label="Send message">
                  <ArrowUp size={21} strokeWidth={2.5} />
                </button>}
          </div>
        </form>
        {textOnly && imageDataUrl && <p role="alert" className="mentor-alert">Remove your screenshot or choose Tavo AI to send an image.</p>}
        {tooLong && <p role="alert" className="mentor-alert">Remove {(question.length - limit).toLocaleString()} characters to send with this model.</p>}
        <div id="mentor-disclosure" className="mentor-privacy">
          {provider === 'gemini' ? <details>
            <summary><LockKeyhole size={13} /><span>Google may use your inputs to improve its models. <strong>Data &amp; limits</strong></span><ChevronDown size={13} /></summary>
            <p>Simple greetings stay on your device. For cloud replies, Tavo AI sends your message, attachment, project plan, enabled project memory and recent chat to Google. Leave out private data. Free usage limits apply. Your chat clears when you leave Mentor.</p>
          </details> : onDevice
            ? 'Your messages stay on this device. This chat clears when you leave Mentor.'
            : personalKey ? 'Sending uses your provider’s API credits and shares your message, project context and recent linked chat with that provider. Chat is saved to your account.'
            : freeModel ? 'Cloudflare receives your message and project context. Chat is saved to your account. Free daily limits apply.'
            : 'Your provider receives the message, attachment and project context. Linked conversations are saved to your account.'}
        </div>
        {provider === 'gemini' && !!question.trim() && !loading &&
          <ChatHandoff text={mentorBrief(project, question, blueprint, milestoneId, includeMemory)} expanded={!!geminiFailure} />}
        <div className="mentor-ideas">
          {!hasChat && <div className="mentor-starters">{workflows.slice(0, 3).map(starter)}</div>}
          <div className="mentor-quick">
            {workflows.slice(hasChat ? 0 : 3, moreIdeas ? undefined : hasChat ? 0 : 5).map(starter)}
            <button type="button" aria-expanded={moreIdeas} onClick={() => setMoreIdeas(!moreIdeas)}>
              <MoreHorizontal size={16} />{moreIdeas ? 'Show fewer' : hasChat ? 'Prompt ideas' : 'More ideas'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
