import { lazy, Suspense, useMemo, useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowUp, CalendarDays, PanelsTopLeft, ShoppingBag, Sparkles, ClipboardList, ExternalLink, X } from 'lucide-react';
import type { Project, ScreenId, TechStackPreference } from '../../types/blueprint';
import { useAuth } from '../../firebase/authContext';
import { createProjectWithBlueprint } from '../../firebase/firestoreService';
import { generateBlueprintWithFirebaseAI, planIntakeTurn } from '../../firebase/aiLogicService';
import { isFirebaseConfigured } from '../../firebase/config';
import { inferredBuildContext, mentionedTool } from '../../project/buildTool';
import { BuildToolPicker } from '../playbook/BuildToolPicker';
import { session, storage } from '../../utils/browserStorage';
import { applyProductPlan } from '../../project/productPlan';
import { requirementsFromDiscovery } from '../../project/requirements';
import { milestoneList, projectLink, readJourney, withJourney } from '../../project/projectJourney';
import { copyTextSafely } from '../../utils/copyText';
import { describeAIFailure } from '../../utils/aiFailure';
import { userFacingError } from '../../utils/userFacingError';
import { parkDiscovery, parkedDrafts, forgetParked, clearDiscovery, draftKey, guestDraftKey, handoffKey, loadDiscovery, saveDiscovery } from '../discovery/discoveryStorage';
import { newDiscovery, type DiscoveryDraft } from '../discovery/discoveryEngine';
import { discoveryRequest, projectFromDiscovery, validGeneratedBlueprint } from '../discovery/discoveryProject';
import { discoveryTopics, interviewHints, requiredDiscoveryTurns, type IntakeTopic } from '../discovery/intakeQuestions';
import { IntakeBlueprint, IntakeBrief } from '../discovery/IntakeBlueprint';
import {
  alternateItem, appendIntakeMessage, approveItem, briefText, canReview, discoveryCount, draftWithIntake, editPlanItem, localTurn, mergeSuggestion, startIntake,
  type IntakePlan, type IntakeSuggestion, type PlanItem, type PlanSection,
} from '../discovery/projectIntake';
import '../../styles/intake.css';

interface Props {
  onNavigate: (screen: ScreenId) => void;
  onProjectCreated: (project: Project) => void;
  onViewBlueprint: (project: Project) => void;
  savedProject?: Project;
  onUpdateProject: (project: Project) => Promise<void>;
}

const refineQuestion = { id: 'refine', text: 'What would you like to add or make clearer?', replies: [] };
const Studio = lazy(() => import('../../studio/Studio'));
const turnTimeout = 20_000;

export function CreateProjectScreen({ onNavigate, onProjectCreated, onViewBlueprint, savedProject, onUpdateProject }: Props) {
  const { user, loading } = useAuth();
  const owner = user?.uid;
  const savedId = savedProject?.id;
  const [draft, setDraft] = useState(() => {
    const restored = loadDiscovery(owner, savedId);
    const savedDiscovery = savedProject?.blueprint.geminiData?.discovery;
    if (!savedProject || restored.intake || restored.answers.idea) return restored;
    const existing = savedDiscovery?.intake;
    const tool = readJourney(savedProject).buildTool;
    return {
      ...restored, id: savedProject.id, answers: savedDiscovery?.answers || { idea: savedProject.appIdea },
      intake: existing ? { ...existing, tool, stage: 'review', reviewed: false, question: null } : undefined,
      details: { ...restored.details, ...savedDiscovery?.details, title: savedProject.title },
    };
  });
  const plan = startIntake(draft, Boolean(savedProject));
  const drafts = useMemo(() => !savedId ? parkedDrafts(owner).filter(row => row.draft.id !== draft.id) : [], [owner,savedId,draft.id]);
  const prototype = useMemo(() => plan.stage === 'brief' && plan.tool && plan.reviewed
    ? projectFromDiscovery(draft,owner || 'guest') : null, [draft,owner,plan.stage,plan.tool,plan.reviewed]);
  const progress = discoveryCount(plan);
  const readyToReview = canReview(plan, Boolean(savedProject));
  const pastAnswers = plan.history.map((entry) => entry.answer).join(' ');
  const replyStorage = owner ? storage : session;
  const replyKey = `${draftKey(owner, savedId)}:reply`;
  const [input, setInput] = useState(() => {
    const key = owner && session.getItem(handoffKey) === '1' ? `${guestDraftKey}:reply` : replyKey;
    return (key === replyKey ? replyStorage.getItem(key) || session.getItem(key) : session.getItem(key)) || '';
  });
  const [pending, setPending] = useState(false);
  const [localPlan, setLocalPlan] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState('');
  const planningLocally = plan.withoutAI === true;
  const [help, setHelp] = useState('');
  const [asked, setAsked] = useState<PlanItem | null>(null);
  const [proposed, setProposed] = useState<PlanItem | null>(null);
  const [editing, setEditing] = useState<PlanItem | null>(null);
  const [changed, setChanged] = useState('');
  const [copied, setCopied] = useState('');
  const [created, setCreated] = useState<Project | null>(null);
  const [reference, setReference] = useState<{ name: string; dataUrl: string }>();
  const [readingReference, setReadingReference] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [restart, setRestart] = useState(false);
  const busy = useRef(false);
  const controller = useRef<AbortController | null>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDialogElement>(null);
  const editor = useRef<HTMLDialogElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const prepared = useRef<{ draft: DiscoveryDraft; reference?: string; project: Project } | null>(null);
  const lastFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (created) return;
    if (owner && !savedId && session.getItem(handoffKey) === '1' && !parkDiscovery(owner)) {
      setError('Could not preserve your previous draft. Check browser storage before saving.');
      return;
    }
    const saved = saveDiscovery(draft, owner, savedId);
    if (!replyStorage.setItem(replyKey, input) || !saved) {
      setError('Autosave is unavailable. Keep this tab open and check browser storage.');
      return;
    }
    if (!savedId) forgetParked(draft.id, owner);
    if (owner && session.getItem(handoffKey) === '1') {
      session.removeItem(handoffKey);
      session.removeItem(guestDraftKey);
      session.removeItem(`${guestDraftKey}:reply`);
    }
  }, [draft, owner, replyKey, input, created, savedId, replyStorage]);

  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    const log = transcript.current;
    if (!log) return;
    log.scrollTop = log.scrollHeight;
    const resize = new ResizeObserver(() => { log.scrollTop = log.scrollHeight; });
    resize.observe(log);
    return () => resize.disconnect();
  }, [draft.intake?.history.length, draft.intake?.question?.id, draft.intake?.stage, asked]);
  useEffect(() => {
    if (!changed) return;
    const timer = window.setTimeout(() => setChanged(''), 850);
    return () => window.clearTimeout(timer);
  }, [changed]);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const fit = () => {
      const node = root.current;
      if (!node) return;
      node.style.setProperty('--intake-viewport', `${viewport.height}px`);
      const keyboardOpen = window.innerHeight - viewport.height > 110;
      node.dataset.keyboard = String(keyboardOpen);
      const chat = node.querySelector('.intake-chat');
      if (keyboardOpen && chat) {
        const top = Math.max(viewport.offsetTop, chat.getBoundingClientRect().top);
        node.style.setProperty('--intake-chat-room', `${Math.floor(viewport.offsetTop + viewport.height - top - 8)}px`);
      }
    };
    fit();
    viewport.addEventListener('resize', fit);
    viewport.addEventListener('scroll', fit);
    return () => {
      viewport.removeEventListener('resize', fit);
      viewport.removeEventListener('scroll', fit);
    };
  }, []);
  useEffect(() => {
    if (editing && !editor.current?.open) editor.current?.showModal();
  }, [editing]);

  const update = (value: IntakePlan) => setDraft((previous) => draftWithIntake(previous, value));
  const closeSheet = (restore = true) => {
    sheet.current?.close();
    setSheetOpen(false);
    if (restore) lastFocus.current?.focus({ preventScroll: true });
  };
  function openSheet() {
    lastFocus.current = document.activeElement as HTMLElement | null;
    setSheetOpen(true);
    sheet.current?.showModal();
  }
  function showReview() {
    if (!readyToReview) return;
    update({ ...plan, stage: 'brief', reviewed: false });
    setHelp('');
  }
  function editItem(item: PlanItem) {
    if (sheet.current?.open) closeSheet(false);
    setEditing(item);
  }
  function askItem(item: PlanItem) {
    if (sheet.current?.open) closeSheet(false);
    setAsked(item);
    setProposed(null);
    setHelp('');
    requestAnimationFrame(() => composer.current?.focus({ preventScroll: true }));
  }

  function applyAnswer(value: string, suggestion?: IntakeSuggestion, defer = false, planForTurn = plan) {
    const local = localTurn(planForTurn, value, defer);
    if (asked) {
      const replacement = asked.id === 'booking-method' ? alternateItem(asked, suggestion?.replacement || value)
        : suggestion?.replacement ? { ...asked, text: suggestion.replacement, approved: false } : alternateItem(asked, value);
      const note = suggestion?.note || (replacement ? 'Review this alternative before changing your plan.' : 'Tell me the outcome you want, or use Edit on this item to enter your change.');
      setProposed(replacement);
      update(appendIntakeMessage(planForTurn, { question: `About ${asked.text}`, answer: value, note }));
    } else {
      const next = suggestion ? mergeSuggestion(local, suggestion, value) : local;
      update(next);
      const changedItem = next.items.find((item) => !plan.items.some((previous) => previous.id === item.id && previous.text === item.text));
      const fact = Object.entries(next.facts || {}).find(([id, text]) => id !== 'goal' && plan.facts?.[id as IntakeTopic] !== text);
      setChanged(changedItem?.id || (next.goal !== plan.goal ? 'goal' : next.audience !== plan.audience ? 'audience' : fact ? `fact-${fact[0]}` : ''));
    }
    setHelp('');
    setInput('');
    setRetry('');
    setError('');
  }

  async function send(value = input, offline = false) {
    const answer = value.trim();
    if (!answer || busy.current || created) return;
    if (/^help me decide$/i.test(answer) && plan.question?.id === 'idea' && !asked) {
      setHelp('A website is a good fit when people need to find information or contact you. An app fits when they need to return and do something repeatedly. Tell me what you want people to do.');
      return;
    }
    if (/^help me decide$/i.test(answer) && plan.question?.help && !asked) {
      setHelp(plan.question.help);
      return;
    }
    if (/^help me decide$/i.test(answer) && !asked) {
      setHelp('Tell me what you do today or describe one example. If you want to revisit it later, choose Decide later.');
      return;
    }
    if (/^decide later$/i.test(answer) && !asked) {
      applyAnswer('Decide later', undefined, true);
      return;
    }
    if (!isFirebaseConfigured || offline || planningLocally) {
      applyAnswer(answer, undefined, false, offline ? { ...plan, withoutAI: true } : plan);
      return;
    }
    busy.current = true;
    setInput(answer);
    setPending(true);
    setError('');
    setRetry('');
    const request = new AbortController();
    controller.current = request;
    let timeout: number | undefined;
    try {
      const result = await Promise.race([
        planIntakeTurn({ plan, selected: asked || undefined, answer, signal: request.signal }),
        new Promise<never>((_, reject) => {
          timeout = window.setTimeout(() => { request.abort(); reject(new Error('Intake response timed out')); }, turnTimeout);
        }),
      ]);
      if (!request.signal.aborted) applyAnswer(answer, result);
    } catch (cause) {
      if (controller.current === request) {
        setRetry(answer);
        const issue = describeAIFailure(cause);
        setError(issue.kind === 'app-check'
          ? 'Firebase could not verify this site for Tavo AI. Your reply is still here. Continue without AI to build a plan from your answers.'
          : 'HeyTavo couldn’t answer this turn. Your reply is still here.');
      }
    } finally {
      window.clearTimeout(timeout);
      busy.current = false;
      setPending(false);
    }
  }

  function acceptProposal() {
    if (!proposed || !asked) return;
    const section = proposed.section === 'open' ? 'first' : proposed.section;
    const after = editPlanItem(plan, asked, proposed.text, section);
    update(after);
    setChanged(asked.id);
    setProposed(null);
    setAsked(null);
  }

  async function create() {
    if (busy.current || !readyToReview || !plan.reviewed || !plan.tool || loading || readingReference) return;
    if (!owner) {
      saveDiscovery(draftWithIntake(draft, plan));
      session.setItem(handoffKey, '1');
      session.setItem('devmentor_post_login_screen', 'create_project');
      onNavigate('login');
      return;
    }
    busy.current = true;
    setPending(true);
    setError('');
    let project = prepared.current?.draft === draft && prepared.current.reference === reference?.dataUrl ? prepared.current.project : undefined;
    try {
      const approved = draftWithIntake(draft, plan);
      if (savedProject) {
        const requirements = requirementsFromDiscovery(approved);
        const nextFeatures = new Map(requirements.mustHaveFeatures.map((item) => [item.id, item.name]));
        const state = readJourney(savedProject);
        const attempts = { ...state.attempts };
        const previousFeatures = new Map(savedProject.blueprint.productPlan?.requirements.mustHaveFeatures.map((item) => [item.id, item.name]) || []);
        milestoneList(savedProject).forEach((milestone) => {
          if (previousFeatures.get(milestone.featureId) !== nextFeatures.get(milestone.featureId)) delete attempts[milestone.id];
        });
        project = applyProductPlan({
          ...savedProject, title: draft.details.title.trim() || savedProject.title,
          blueprint: { ...savedProject.blueprint, geminiData: {
            ...savedProject.blueprint.geminiData,
            discovery: { ...savedProject.blueprint.geminiData?.discovery, answers: approved.answers, details: approved.details, intake: plan },
          } },
        }, requirements, savedProject.blueprint.productPlan?.selections);
        project = withJourney(project, { ...state, attempts, buildTool: plan.tool });
      } else if (!project) {
        setStatus('Preparing your development blueprint…');
        const request = new AbortController();
        controller.current = request;
        const timer = window.setTimeout(() => request.abort(), 45_000);
        let raw: Record<string, unknown> | undefined;
        try {
          if (!planningLocally) {
            const params = discoveryRequest(approved, reference?.dataUrl);
            const result = await generateBlueprintWithFirebaseAI({ ...params, idea: params.idea || plan.goal, signal: request.signal });
            if (validGeneratedBlueprint(result.blueprint)) raw = result.blueprint;
          }
        } catch {
          raw = undefined;
        } finally {
          window.clearTimeout(timer);
        }
        setLocalPlan(!raw && !planningLocally);
        project = projectFromDiscovery(approved, owner, raw);
        project = withJourney(project, { ...readJourney(project), buildTool: plan.tool });
        prepared.current = { draft, reference: reference?.dataUrl, project };
      }
      setStatus('Saving the blueprint to your account…');
      if (new TextEncoder().encode(JSON.stringify(project.blueprint)).byteLength > 900_000) throw new Error('This blueprint is too large to save. Shorten the longest items and try again.');
      if (savedProject) await onUpdateProject(project);
      else { await createProjectWithBlueprint(owner, project); onProjectCreated(project); }
      clearDiscovery(owner, savedId);
      replyStorage.removeItem(replyKey);
      session.removeItem(replyKey);
      setCreated(project);
    } catch (cause) {
      setError(userFacingError(cause, 'The saved project could not be created. Your draft is available to retry.'));
    } finally {
      busy.current = false;
      setPending(false);
      setStatus('');
    }
  }

  async function readReference(file?: File) {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 2.5 * 1024 * 1024) {
      setError('Choose a PNG, JPEG, or WebP image under 2.5 MB.');
      return;
    }
    setReadingReference(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      setReference({ name: file.name, dataUrl });
      setError('');
    } catch (cause) {
      setError(userFacingError(cause, 'The design reference could not be read.'));
    } finally {
      setReadingReference(false);
    }
  }

  function changeDetail(key: keyof DiscoveryDraft['details'], value: string) {
    setDraft((previous) => ({ ...previous, details: { ...previous.details, [key]: value } }));
  }

  function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const data = new FormData(event.currentTarget);
    const value = String(data.get('item') || '').trim();
    const section = (data.get('section') || editing.section) as PlanSection;
    if (!value) return;
    update(editPlanItem(plan, editing, value, section));
    setChanged(editing.id);
    editor.current?.close();
    setEditing(null);
  }

  const blueprint = {
    plan, changedId: changed, disabled: pending || Boolean(created), onEdit: editItem, onAsk: askItem,
    onApprove: (id: string) => { update(approveItem(plan, id)); setChanged(id); },
    onAdd: () => editItem({ id: `manual-${crypto.randomUUID()}`, text: '', section: 'first', approved: true }),
  };
  const showInput = !created && (Boolean(asked) || plan.stage === 'chat');
  const questionTopic = plan.question?.id as IntakeTopic | undefined;
  const firstAction = plan.items.find(item => item.section === 'first' && item.approved);
  const hint = !asked && questionTopic ? interviewHints[questionTopic] : undefined;
  const currentQuestion = asked ? `What would you like to change about “${asked.text}”?` : plan.question?.text;

  return <div className="intake-screen" ref={root}>
    <header className="intake-page-title">
      <div>{savedProject && <p>{savedProject.title}</p>}<h1>Plan your project</h1></div>
      <div className="intake-title-actions">
        {plan.goal && !savedProject && !created && !owner && <button type="button" className="intake-paper-button" disabled={pending || readingReference} onClick={() => onNavigate('create_project')}>New Project</button>}
        {plan.goal && !savedProject && !created && <button className="intake-paper-button" type="button" disabled={pending} onClick={() => setRestart(true)}>Start over</button>}
        {!created && <button className="intake-paper-button intake-mobile-blueprint" type="button" onClick={openSheet}><ClipboardList size={17} aria-hidden="true" />View my blueprint</button>}
      </div>
    </header>
    {!created && !savedId && (drafts.length > 0 || plan.stage === 'brief') && <div className="flex flex-wrap gap-2 items-center">
      {drafts.length > 0 && <select aria-label="Continue draft" className="intake-paper-button max-w-full" disabled={pending || readingReference} value=""
        onChange={event => {
          const row = drafts.find(item => item.draft.id === event.target.value);
          if (!row || !parkDiscovery(owner)) return setError('Could not save this draft. Check browser storage.');
          setDraft(row.draft); setInput(row.reply); setAsked(null); setProposed(null); setReference(undefined);
          setRestart(false); setHelp(''); setRetry(''); setStatus(''); setError('');
        }}>
        <option disabled value="">Continue draft ({drafts.length})</option>
        {drafts.map(({draft: d, reply}) => <option key={d.id} value={d.id}>{(d.details.title || d.answers.idea || reply).slice(0,75)}</option>)}
      </select>}
      {plan.goal && plan.stage === 'brief' && <button className="intake-paper-button" type="button" disabled={pending || readingReference}
        onClick={() => {
          if (!parkDiscovery(owner)) return setError('Could not save this draft. Check browser storage.');
          setDraft({...draft, id: newDiscovery().id, details: {...draft.details, title: ('Copy of ' + (draft.details.title || plan.goal)).slice(0,120)}});
          setStatus('Copied the plan into a separate draft. Attachments stay in this tab.');
        }}>Duplicate draft</button>}
    </div>}
    {restart && <div className="intake-restart" role="alert">Replace this unsaved chat and blueprint? <button type="button" className="intake-paper-button" onClick={() => setRestart(false)}>Keep planning</button><button type="button" className="intake-paper-button" onClick={() => { setDraft(newDiscovery()); setInput(''); setRetry(''); setError(''); setHelp(''); setAsked(null); setProposed(null); setReference(undefined); setRestart(false); }}>Replace draft</button></div>}
    {(plan.stage === 'brief' || plan.stage === 'tool') && !asked && !created ? <div className="intake-brief-wrap">
      <label className="intake-project-name">Project name<input maxLength={120} value={draft.details.title} onChange={(event) => setDraft((previous) => ({ ...previous, details: { ...previous.details, title: event.target.value } }))} /></label>
      <details className="intake-options">
        <summary>Project preferences and design reference</summary>
        <div className="intake-options-fields">
          {([
            ['designStyle', 'Look and feel'], ['colorPreference', 'Preferred colors'], ['inspiration', 'Inspiration'], ['deadline', 'Target deadline'],
            ['frontendRequirements', 'Frontend requirements'], ['backendRequirements', 'Backend requirements'],
            ['databaseRequirements', 'Data requirements'], ['securityRequirements', 'Security requirements'],
          ] as const).map(([key, label]) => <label key={key}>{label}<input value={draft.details[key]} maxLength={1000} onChange={(event) => changeDetail(key, event.target.value)} /></label>)}
          <label>Preferred stack<select value={draft.details.techStack} onChange={(event) => changeDetail('techStack', event.target.value as TechStackPreference)}>
            <option value="">Use the recommendation</option><option value="react_vite_tailwind">React and Firebase</option><option value="nextjs_supabase">Next.js and Supabase</option><option value="mern_stack">React, Express and MongoDB</option><option value="python_fastapi_react">Python, FastAPI and React</option>
          </select></label>
          {!savedProject && <label>Design reference image<input type="file" key={reference?.name || 'empty'} accept="image/png,image/jpeg,image/webp" onChange={(event) => void readReference(event.target.files?.[0])} /></label>}
          {reference && <div><span>{reference.name}</span> <button type="button" className="intake-paper-button" onClick={() => setReference(undefined)}>Remove image</button></div>}
        </div>
      </details>
      <IntakeBrief plan={plan} copied={copied} copy={() => { void copyTextSafely(briefText(plan)).then((success) => setCopied(success ? 'Brief copied.' : 'Clipboard unavailable. You can select and copy the brief.')); }} />
      {plan.stage === 'tool' ? <section className="intake-brief intake-tool">
        <BuildToolPicker goal={plan.goal} initialName={plan.tool?.name || (savedProject && readJourney(savedProject).buildTool?.name) || mentionedTool(pastAnswers)}
          context={plan.tool?.context || (savedProject && readJourney(savedProject).buildTool?.context) || inferredBuildContext(pastAnswers)}
          experience={draft.answers.experience || draft.knownSkill || pastAnswers.match(/beginner|never coded|non.coder|intermediate|advanced|experienced coder/i)?.[0]}
          busy={pending} onCancel={() => update({ ...plan, stage: 'brief' })}
          onConfirm={(tool) => update({ ...plan, tool, reviewed: true, stage: 'brief' })} />
      </section> : <div className="intake-brief-actions">
        <button type="button" className="intake-paper-button" disabled={pending}
          onClick={() => update({ ...plan, stage: 'review', reviewed: false })}>Refine my plan</button>
        {plan.reviewed && plan.tool ? <>
          <button type="button" className="intake-paper-button" disabled={pending}
            onClick={() => update({ ...plan, stage: 'tool' })}>Change build tool ({plan.tool.name})</button>
          <button className="intake-primary" type="button" disabled={pending || loading || readingReference}
            onClick={() => void create()}>{savedProject ? 'Save blueprint changes' : owner ? 'Save project and blueprint' : 'Sign in to save project'}</button>
        </> : <button className="intake-primary" type="button" disabled={!readyToReview || pending}
          onClick={() => update({ ...plan, stage: 'tool' })}>Approve blueprint</button>}
      </div>}
      {prototype && <Suspense fallback={<p>Loading workspace…</p>}><Studio key={prototype.id} project={prototype}/></Suspense>}
      {status && <p role="status">{status}</p>}{error && <p role="alert">{error}</p>}
    </div> : <div className="intake-layout">
      <section className="intake-chat" aria-label="Project conversation" aria-busy={pending}>
        <header className="intake-panel-heading">
          <span className="intake-avatar"><Sparkles size={21} aria-hidden="true" /></span>
          <h2>HeyTavo</h2>
          {!readyToReview && <progress aria-label="Project questions answered" value={progress} max={requiredDiscoveryTurns} />}
          <span className="intake-progress-count">{readyToReview ? 'Ready for review' : progress + '/' + requiredDiscoveryTurns}</span>
        </header>
        <div className="intake-transcript" ref={transcript} role="log" aria-label="Project messages" aria-live="polite">
          {plan.history.map((entry, index) => <div className="intake-exchange" key={index}>
            <p className="intake-message">{entry.question}</p>
            <p className="intake-message intake-answer">{entry.answer}</p>
            {entry.note && <p className="intake-message">{entry.note}</p>}
          </div>)}
          {showInput && <div className="intake-question">
            {!asked && questionTopic && discoveryTopics[questionTopic] && <p className="intake-progress">Question {Math.min(progress + 1, requiredDiscoveryTurns)} of {requiredDiscoveryTurns} · {discoveryTopics[questionTopic]}</p>}
            {firstAction && !asked && progress <= 3 && <div className="mb-3 rounded-xl border border-ui-line bg-ui-inset p-3 text-sm">
              <div className="flex items-center justify-between gap-3"><strong className="text-ui-accent">First action</strong>
                <button type="button" className="underline" disabled={pending} onClick={() => editItem(firstAction)}>Edit action</button></div>
              <p>{firstAction.text}</p>
            </div>}
            <p className="intake-message">{currentQuestion}</p>
            {hint && <p className="intake-hint">{hint[0]}{questionTopic === 'idea' && ' We’ll ask up to 10 questions and skip what you’ve already covered.'}</p>}
            {!plan.history.length && isFirebaseConfigured && !planningLocally && !asked &&
              <button type="button" className="intake-text-button" disabled={pending} onClick={() => update({ ...plan, withoutAI: true })}>Plan without AI</button>}
            {!plan.history.length && !asked && !plan.goal && <div className="intake-intro">
              {[
                { icon: CalendarDays, label: 'Booking app', idea: 'A booking app where clients can choose a service and reserve a time with ' },
                { icon: PanelsTopLeft, label: 'Portfolio site', idea: 'A portfolio website to show my work and help potential clients contact me about ' },
                { icon: ShoppingBag, label: 'Online store', idea: 'An online store where customers can browse, compare and order ' },
              ].map(({icon: Icon, label, idea}) => <button type="button" key={label} disabled={pending || !!input.trim()} onClick={() => {
                setInput(idea);
                composer.current?.focus();
              }}><Icon size={17} aria-hidden="true" />{label}</button>)}
            </div>}
          </div>}
          {!showInput && !created && <p className="intake-message">Your blueprint is ready to review. You can refine any item before saving the project.</p>}
          {created && <div className="intake-message">Your project is saved. {localPlan && <p>AI enrichment was unavailable. Your blueprint uses your approved answers.</p>}<div className="intake-saved-links"><button className="intake-primary" type="button" onClick={() => onViewBlueprint(created)}>View blueprint <ExternalLink size={16} aria-hidden="true" /></button>
            <a className="intake-text-button" href={projectLink(created, 'project_overview')}>Open my workflow</a>
            <a className="intake-text-button" href={projectLink(created, 'prompt_generator')}>Open build prompt</a>
            <a className="intake-text-button" href={projectLink(created, 'roadmap')}>View roadmap</a></div>
            {!savedProject && <button type="button" className="intake-text-button" onClick={() => { setDraft(newDiscovery()); setCreated(null); }}>Plan another project</button>}
          </div>}
        </div>
        {showInput && <form className="intake-composer" onSubmit={(event) => { event.preventDefault(); void send(); }}>
          {asked && <div className="intake-context">About this item <strong>{asked.text}</strong><button type="button" aria-label="Close item discussion" onClick={() => { setAsked(null); setProposed(null); }}><X size={17} /></button></div>}
          {!asked && plan.question && <div className="intake-replies">{[...new Set([...plan.question.replies.filter((reply) => !/^help me decide$|^decide later$/i.test(reply)).slice(0, 3), 'Help me decide', ...(questionTopic && discoveryTopics[questionTopic] ? ['Decide later'] : [])])].map((answer) => <button type="button" key={answer} disabled={pending} onClick={() => {
            if (plan.question?.id === 'idea' && ['Website', 'App'].includes(answer)) { setInput(`I want to build an ${answer.toLowerCase()} for `.replace('an website', 'a website')); composer.current?.focus(); }
            else void send(answer);
          }}>{answer}</button>)}</div>}
          {help && <p className="intake-help" role="status">{help}</p>}
          {proposed && <div className="intake-proposal"><strong>Suggested change</strong><p>{proposed.text}</p><button type="button" onClick={acceptProposal}>Accept change</button><button type="button" onClick={() => setProposed(null)}>Keep current plan</button></div>}
          {error && <div role="alert" className="intake-help">{error}{retry && <div><button type="button" onClick={() => void send(retry)}>Retry</button> <button type="button" onClick={() => { void send(retry, true); }}>Continue without AI</button></div>}</div>}
          {planningLocally && <p className="intake-help">Planning from your answers. <button type="button" onClick={() => update({ ...plan, withoutAI: false })}>Try Tavo AI again</button></p>}
          <label htmlFor="discovery-answer">Your reply</label>
          <div className="intake-input-row"><textarea rows={2} ref={composer} value={input} maxLength={4000} id="discovery-answer" placeholder={hint?.[1] || "Tell HeyTavo in your own words…"} readOnly={pending}
            onChange={(event) => { setInput(event.target.value); setError(''); setRetry(''); }}
            onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send(); } }} />
            <button className="intake-primary" type="submit" disabled={pending || !input.trim()} aria-label="Send reply"><ArrowUp size={20} /></button>
          </div>
          {pending && <p role="status">HeyTavo is considering your reply…</p>}
          {!asked && readyToReview && <button type="button" className="intake-text-button" disabled={pending} onClick={showReview}>Review my blueprint</button>}
        </form>}
        {!showInput && !created && <div className="intake-review-actions">
          <button type="button" className="intake-primary" onClick={showReview}>Review my blueprint</button>
          <button type="button" className="intake-text-button" onClick={() => update({ ...plan, stage: 'chat', question: plan.question || refineQuestion })}>Refine my plan</button>
        </div>}
      </section>
      <aside className="intake-paper"><IntakeBlueprint {...blueprint} /></aside>
    </div>}
    <dialog className="intake-sheet" ref={sheet} aria-label="Project Blueprint" onCancel={(event) => { event.preventDefault(); closeSheet(); }}>
      {sheetOpen && <IntakeBlueprint {...blueprint} onClose={() => closeSheet()} />}
    </dialog>
    <dialog className="intake-editor" ref={editor} aria-label="Edit blueprint item" onClose={() => setEditing(null)}>
      {editing && <form onSubmit={saveEdit}>
        <h2>{editing.text ? 'Edit blueprint item' : 'Add an item'}</h2>
        <label>{editing.id === 'goal' ? 'Project goal' : 'Description'}<textarea required rows={3} maxLength={1000} name="item" defaultValue={editing.text} /></label>
        <label>Section<select name="section" defaultValue={editing.section} disabled={['goal', 'audience'].includes(editing.id) || editing.id.startsWith('fact-')}>
          <option value="first">{editing.topic && editing.section === 'open' ? 'Record a decision' : 'Build first'}</option><option value="later">Save for later</option><option value="open">Still to decide</option>
        </select></label>
        <div className="intake-brief-actions"><button type="button" className="intake-paper-button" onClick={() => editor.current?.close()}>Cancel</button><button className="intake-primary" type="submit">Save change</button></div>
      </form>}
    </dialog>
  </div>;
}
