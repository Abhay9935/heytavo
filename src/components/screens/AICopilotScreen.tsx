import '../../styles/workspace-tools.css';
import GradientText from '../bits/GradientText';
import SpotlightCard from '../bits/SpotlightCard';
import { userFacingError } from '../../utils/userFacingError';
import { storage } from '../../utils/browserStorage';
import React, { useEffect, useRef, useState } from 'react';
import {
  Send,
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
  ListChecks,
} from 'lucide-react';
import type { Project } from '../../types/blueprint';
import { useAuth } from '../../firebase/authContext';
import { DevMentorLogoIcon } from '../brand/DevMentorLogo';
import { recordActivity, recordErrorActivity } from '../../utils/activityStore';
import {
  getAiConversation,
  saveAiConversation,
  type PersistedAiMessage,
} from '../../firebase/aiConversationService';
import { buildMentorProjectEvidence } from '../../utils/mentorContext';
import { GeminiPicker, geminiError } from '../ai/GeminiTools';
import { defaultMentorModel, mentorBrief, mentorModels, type MentorModel } from '../../project/mentorModels';
import { copyTextSafely } from '../../utils/copyText';
import { DeviceMentor } from '../../services/deviceMentor';
import { askProjectMentor } from '../../services/workspaceMentor';
import type { WorkspaceModelSelection } from '../../services/workspaceModels';
import { WorkspaceModelPicker } from './ModelsWorkspace';

type CopilotMode = 'guided' | 'normal' | 'expert';
type ChatMessage = PersistedAiMessage;

interface AICopilotScreenProps {
  project: Project;
}

export const AICopilotScreen: React.FC<AICopilotScreenProps> = ({ project }) => {
  const { user } = useAuth();
  const [mode, setMode] = useState<CopilotMode>(() => {
    const saved = storage.getItem('devmentor_copilot_mode');
    return saved === 'normal' || saved === 'expert' ? saved : 'guided';
  });
  const [cloudMessages, setMessages] = useState<ChatMessage[]>([]);
  const [deviceMessages, setDeviceMessages] = useState<ChatMessage[]>([]);
  const [provider, setProvider] = useState<'gemini' | 'linked' | 'device'>('gemini');
  const onDevice = provider === 'device';
  const linked = provider === 'linked';
  const [model, setModel] = useState<MentorModel>(defaultMentorModel);
  const [geminiMessages, setGeminiMessages] = useState<ChatMessage[]>([]);
  const [geminiFailure, setGeminiFailure] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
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

  const [selection, setSelection] = useState<WorkspaceModelSelection | null>(null);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [imageDataUrl, setImageDataUrl] = useState<string>();
  const [imageName, setImageName] = useState('');
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const conversationRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const log = conversationRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [messages, loading, historyLoading]);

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
        if (active) setHistoryError(userFacingError(error, 'Could not load HeyTavo history.'));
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
      setHistoryError(userFacingError(error, 'HeyTavo history could not be saved.')),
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

  async function sendGemini(message: string, screenshot?: string) {
    const text = message.trim() || (screenshot ? 'Review this screenshot and explain the next step.' : '');
    if (loading || !text || geminiRequest.current) return;
    if (text.length > 30000) {
      setGeminiFailure('Shorten your message to 30,000 characters and try again.');
      return;
    }
    const controller = new AbortController();
    geminiRequest.current = controller;
    setGeminiFailure('');
    setCopyStatus('');
    setLoading(true);
    const pending: ChatMessage = { role: 'user', text };
    setGeminiMessages([...geminiMessages, pending]);
    try {
      const { askCloudMentor } = await import('../../firebase/aiLogicService');
      controller.signal.throwIfAborted();
      const reply = await askCloudMentor({
        project, model, message: text, imageDataUrl: screenshot,
        copilotMode: mode, conversation: geminiMessages, signal: controller.signal,
      });
      controller.signal.throwIfAborted();
      setGeminiMessages([...geminiMessages, pending, { role: 'assistant', text: reply.text, model: reply.model }]);
      setQuestion(current => current === message ? '' : current);
      if (screenshot) { setImageDataUrl(undefined); setImageName(''); }
    } catch (error) {
      setGeminiMessages(geminiMessages);
      setGeminiFailure(controller.signal.aborted ? 'Stopped. Your draft is unchanged.' : geminiError(error));
    } finally {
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
        context: [project.title, project.appIdea.slice(0, 400), JSON.stringify(project.blueprint.overview.recommendedStack)].join(' · '),
        history: deviceMessages.slice(-4).map(item => ({ role: item.role, content: item.text.slice(0, 450) })),
        question: userMessage.text,
      }, controller.signal, setDeviceStatus);
      setDeviceMessages([...deviceMessages, userMessage, { role: 'assistant', text: answer }]);
      setQuestion(current => current === message ? '' : current);
    } catch {
      setDeviceMessages(deviceMessages);
      setDeviceError(controller.signal.aborted ? 'Stopped. Your question is still here.' :
        'The model could not finish. Check your download and available memory, then retry. Your question is still here.');
    } finally {
      deviceRequest.current = null;
      setLoading(false);
      setDeviceStatus('');
    }
  }

  const sendRequest = async (message: string, screenshot?: string) => {
    const text = message.trim() || (screenshot ? `Review this screenshot: ${imageName}` : '');
    if (!text || !linked || !selection || loading) return;
    setLoading(true);
    setHistoryError('');
    setConnectionError(false);
    const userMessage: ChatMessage = { role: 'user', text, createdAt: new Date().toISOString() };
    // Keep the draft and image in memory until the provider accepts the turn.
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
            title: project.title,
            goal: project.appIdea.slice(0, 4000),
            stack: project.blueprint.overview.recommendedStack,
            pages: project.blueprint.pages.slice(0, 12).map(({ path, name }) => ({ path, name })),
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
      setQuestion(current => current === message ? '' : current);
      if (screenshot) {
        setImageDataUrl(undefined);
        setImageName('');
      }
      if (user?.uid)
        recordActivity(user.uid, {
          type: 'ai',
          title: 'HeyTavo guidance received',
          detail: text.slice(0, 180),
          projectId: project.id,
          screen: 'ai_copilot',
          severity: 'info',
        });
    } catch (error: any) {
      setMessages(messages);
      const message = userFacingError(error, 'HeyTavo could not answer. Please retry.');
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
    if (!file || !file.type.startsWith('image/')) return;
    if (file.size > 2.5 * 1024 * 1024) {
      setAttachmentError('Please upload an image smaller than 2.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setImageDataUrl(String(reader.result));
      setImageName(file.name);
    };
    reader.readAsDataURL(file);
  };

  const projectEvidence = buildMentorProjectEvidence(project, user?.uid);
  const contextFacts = [
    `Goal: ${project.appIdea}`,
    `Frontend: ${project.blueprint.overview.recommendedStack.frontend}`,
    `Backend: ${project.blueprint.overview.recommendedStack.backend}`,
    `Database: ${project.blueprint.overview.recommendedStack.database}`,
    `Auth: ${project.needsLogin ? project.blueprint.overview.recommendedStack.auth : 'Not required'}`,
    `AI feature: ${project.needsAI ? 'Required by project brief' : 'Optional / not required'}`,
  ];

  const firstScreen = project.blueprint.pages.find(p => p.path !== '/login');
  const firstApi = project.blueprint.backend.endpoints[0];
  const firstTable = project.blueprint.database.tables[0];
  const workflows = [
    {
      icon: WandSparkles,
      label: 'Write a frontend prompt',
      prompt: `Write a ready-to-paste implementation prompt for ${firstScreen ? firstScreen.name + ' (' + firstScreen.path + ')' : 'the main screen'}. Trace the main action, empty and failure states, mobile layout and keyboard checks.`,
    },
    ...(firstApi ? [{
      icon: Code2, label: 'Write an API prompt',
      prompt: `Write a build prompt for ${firstApi.method} ${firstApi.path}. Include an example contract, input validation, permissions and a test for each important failure.`,
    }] : []),
    ...(firstTable ? [{
      icon: BookOpen, label: 'Write a database prompt',
      prompt: `Write a migration prompt for ${firstTable.name} with field constraints, queries, indexes, access checks, test fixtures and a safe rollback for my database engine.`,
    }] : []),
    {
      icon: WandSparkles,
      label: 'Plan a feature',
      prompt:
        'I want to add a feature to this project. Ask me what feature I want, then guide me one safe step at a time. Do not dump the full implementation until you understand the requirement.',
    },
    {
      icon: Bug,
      label: 'Debug an error',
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

  const starters = (
    <div className="tool-chat-ideas">
      {workflows.map(({ icon: Icon, label, prompt }) => (
        <SpotlightCard key={label} spotlightColor="#9876ff">
          <button
            disabled={loading || (linked && historyLoading)}
            onClick={() => {
              setQuestion((current) => (current.trim() ? current + '\n' + prompt : prompt));
              inputRef.current?.focus();
            }}
          >
            <Icon size={18} />
            {label}
            <ArrowUpRight size={15} />
          </button>
        </SpotlightCard>
      ))}
    </div>
  );
  return (
    <div className="workspace-tool tool-chat">
      <header className="tool-heading">
        <h1>
          <DevMentorLogoIcon className="size-8" />
          HeyTavo
        </h1>
        <div className="tool-options" role="group" aria-label="Response mode">
          {(['guided', 'normal', 'expert'] as const).map((item) => (
            <button
              key={item}
              onClick={() => changeMode(item)}
              aria-pressed={mode === item}
              className="capitalize"
            >
              {item}
            </button>
          ))}
        </div>
      </header>
      <details className="tool-chat-context">
        <summary>
          <ListChecks size={18} className="shrink-0 text-ui-accent" />
          Project context <strong className="text-ui-body truncate">{project.title}</strong>
        </summary>
        <ul className="grid sm:grid-cols-2 gap-3 mt-4">
          {contextFacts.map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
          {projectEvidence.repository && (
            <li>Repository: {projectEvidence.repository.findings.length} prioritized findings</li>
          )}
          <li>
            QA: {projectEvidence.qa.failed} failed and {projectEvidence.qa.passed} passed checks
          </li>
          <li>
            Deployment: {projectEvidence.deployment.verified}/{projectEvidence.deployment.totalChecks}{' '}
            verified
          </li>
        </ul>
      </details>
      {linked && historyLoading ? (
        <p role="status">Loading your conversation…</p>
      ) : messages.length === 0 ? (
        <>
          <div className="tool-chat-welcome">
            <Sparkles className="text-ui-accent mx-auto" size={32} />
            <h2>
              Hi, I’m{' '}
              <GradientText colors={['var(--ui-accent)', 'var(--ui-accent-secondary)', 'var(--ui-accent)']}>
                HeyTavo.
              </GradientText>
            </h2>
            <p>What would you like to work on today?</p>
          </div>
          {starters}
        </>
      ) : (
        <>
          <div
            ref={conversationRef}
            className="tool-chat-log"
            role="log"
            aria-label="Conversation"
            tabIndex={0}
          >
            {messages.map((message, index) => (
              <div key={index} className={message.role === 'user' ? 'tool-chat-user' : ''}>
                {message.role === 'assistant' && (
                  <strong className="text-ui-accent text-xs flex items-center gap-2 mb-1">
                    <Sparkles size={14} /> {onDevice ? 'Qwen · On this device' : linked ? message.model || 'HeyTavo' : mentorModels[message.model as MentorModel] || 'Gemini'}
                  </strong>
                )}
                {message.text}
                {message.role === 'assistant' && <div className="mt-3">
                  <button type="button" className="tool-button" onClick={async () =>
                    setCopyStatus(await copyTextSafely(message.text) ? 'Answer copied.' : 'Select the answer and copy it manually.')}>
                    <Copy size={14} /> Copy answer
                  </button>
                </div>}
              </div>
            ))}
            {loading && (
              <div className="flex items-start gap-2 text-ui-muted whitespace-pre-wrap">
                <Sparkles size={16} className="animate-pulse" />
                {onDevice ? deviceStatus : 'HeyTavo is thinking…'}
              </div>
            )}
          </div>
          <details>
            <summary className="text-sm text-ui-muted mb-2">Guided workflows</summary>
            {starters}
          </details>
        </>
      )}
      {attachmentError && <p role="alert">{attachmentError}</p>}
      {copyStatus && <p role="status" className="text-sm text-ui-muted">{copyStatus}</p>}
      {provider === 'gemini' && geminiFailure && <div className="tool-card text-sm">
        <p role="alert">{geminiFailure}</p>
        {question.trim() && <details className="mt-2">
          <summary>Use the text prompt in another AI chat</summary>
          <pre className="my-3 whitespace-pre-wrap">{mentorBrief(project, question)}</pre>
          <button type="button" className="tool-button" onClick={async () => setCopyStatus(
            await copyTextSafely(mentorBrief(project, question)) ? 'Prompt copied.' : 'Select the text and copy manually.')}>
            <Copy size={14} /> Copy with project context
          </button>
        </details>}
      </div>}
      {onDevice && deviceError && <p role="status" className="text-sm text-ui-muted">{deviceError}</p>}
      {linked && historyError && (
        <div role="alert" className="rounded-xl bg-ui-danger-tint p-3 text-sm text-ui-danger">
          {historyError}
          {connectionError && <> Choose another model below or <a className="underline" href="/?screen=models">reconnect in Models</a>.</>}
        </div>
      )}
      <form
        className="tool-card tool-chat-compose"
        onSubmit={(e) => {
          e.preventDefault();
          if (onDevice) {
            void sendOnDevice(question);
            return;
          }
          if (!linked) {
            void sendGemini(question, imageDataUrl);
            return;
          }
          if (loading || historyLoading || !selection) return;
          void sendRequest(question, imageDataUrl);
        }}
      >
        <div role="group" aria-label="Mentor model" className="tool-options mb-2">
          {(['gemini', 'linked', 'device'] as const).map(id => (
            <button key={id} type="button" aria-pressed={provider === id}
              disabled={loading || (id === 'device' && !!imageDataUrl)}
              onClick={() => {
                if (id === provider) return;
                if (onDevice) device.close();
                if (id === 'linked') { setHistoryLoading(!!user?.uid); setSelection(null); }
                setCopyStatus('');
                setGeminiFailure('');
                setProvider(id);
              }}>
              {{ gemini: 'Gemini', linked: 'Linked model', device: 'On-device Mentor' }[id]}
            </button>
          ))}
        </div>
        {provider === 'gemini' ? (
          <div className="gemini-actions">
            <GeminiPicker model={model} change={next => { setModel(next); setGeminiFailure(''); }} disabled={loading} />
            <span className="text-xs text-ui-muted">No download · Free tier subject to quota</span>
          </div>
        ) : onDevice ? (
          <p className="text-xs text-ui-muted">
            Qwen2.5 Coder 0.5B · Text only. Sending starts a download of about 670 MB from Hugging Face and this site unless cached. Use Wi-Fi and a device with enough free memory.
          </p>
        ) : <WorkspaceModelPicker key="linked" value={selection} onChange={setSelection} disabled={loading}
          missingRouteHint="Linked models are offline here. Choose Gemini above to ask without a model download." />}
        {linked && imageDataUrl && <span className="text-xs text-ui-muted">Remove the screenshot to use the text-only on-device model.</span>}
        {imageDataUrl && (
          <div className="flex items-center gap-3 rounded-xl bg-ui-inset p-2">
            <img src={imageDataUrl} alt="Attached screenshot" className="size-12 rounded-lg object-cover" />
            <span className="flex-1 text-xs truncate">{imageName}</span>
            <button
              type="button"
              aria-label="Remove screenshot"
              disabled={loading}
              onClick={() => {
                setImageDataUrl(undefined);
                setImageName('');
              }}
              className="p-2"
            >
              <X size={16} />
            </button>
          </div>
        )}
        <textarea
          ref={inputRef}
          rows={2}
          aria-label="Message HeyTavo"
          value={question}
          onChange={(e) => { setQuestion(e.target.value); setCopyStatus(''); }}
          placeholder="Tell HeyTavo what you are trying to do…"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
        />
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            handleImage(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <div className="tool-actions">
          {provider === 'gemini' && loading && <button type="button" className="tool-button" onClick={() => geminiRequest.current?.abort()}>Stop</button>}
          {onDevice && loading && <button type="button" className="tool-button" onClick={() => deviceRequest.current?.abort()}>Stop</button>}
          {!onDevice && <button
            className="tool-button"
            type="button"
            onClick={() => fileRef.current?.click()}
            aria-label="Attach screenshot"
            disabled={loading}
          >
            <Paperclip size={16} />
            <span className="hidden sm:inline">Attach screenshot</span>
          </button>}
          <span className="ml-auto text-xs text-ui-muted hidden md:inline">Shift + Enter for a new line</span>
          <button
            className="tool-button tool-primary ml-auto md:ml-2"
            disabled={loading || (linked && (historyLoading || !selection)) || (!question.trim() && !imageDataUrl)}
            aria-label="Send message"
          >
            {onDevice ? 'Send on device' : linked ? 'Send' : 'Send to Gemini'} <Send size={16} />
          </button>
        </div>
      </form>
      <p className="text-center text-xs text-ui-muted">
        {provider === 'gemini'
          ? 'Sending shares your message, attachment, project plan and recent Gemini chat with Google. Free-tier data may be used to improve models. Exclude private data. This chat clears when you leave Mentor.'
          : onDevice
          ? 'This conversation stays on this device until you leave Mentor. Check suggestions before applying them.'
          : 'The selected connection receives your message, screenshot, and project context. Conversations are saved to your account.'}
      </p>
    </div>
  );
};
