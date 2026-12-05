import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { Project } from '../../types/blueprint';
import { getProductPlan } from '../../project/productPlan';
import {
  approveDecision, currentMilestone, milestoneList, milestoneStatus, openDecisions, projectLink, promptFor,
  readJourney, recordOutcome, withJourney, type Milestone, type PendingDecision,
} from '../../project/projectJourney';
import { session } from '../../utils/browserStorage';
import { copyTextSafely } from '../../utils/copyText';
import { userFacingError } from '../../utils/userFacingError';
import { useAuth } from '../../firebase/authContext';
import { readRepositoryReport } from '../../utils/repositoryStorage';
import '../../styles/client-journey.css';

interface Props {
  page: 'overview' | 'blueprint' | 'roadmap';
  project: Project;
  onSave: (project: Project) => Promise<void>;
  children?: ReactNode;
}

const links = [
  ['overview', 'project_overview', 'Overview'],
  ['blueprint', 'architecture_spec', 'Blueprint'],
  ['roadmap', 'roadmap', 'Roadmap'],
] as const;

export function ClientJourney({ page, project, onSave, children }: Props) {
  const plan = getProductPlan(project);
  const { primaryGoal, targetUsers, mustHaveFeatures, futureFeatures } = plan.requirements;
  const state = readJourney(project);
  const milestones = milestoneList(project);
  const current = currentMilestone(project);
  const open = openDecisions(project);
  const capacity = open.find((item) => item.id.startsWith('capacity-'));
  const featureFromLink = new URLSearchParams(location.search).get('item');
  const currentItem = milestones.find((item) => item.id === featureFromLink) || current;
  const [active, setActive] = useState(currentItem?.id || '');
  const [decision, setDecision] = useState<PendingDecision | null>(null);
  const [prompt, setPrompt] = useState<{ milestone?: Milestone } | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [waiting, setWaiting] = useState(false);
  const inFlight = useRef(false);
  const opened = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (featureFromLink) document.getElementById(featureFromLink)?.scrollIntoView({ block: 'nearest' });
  }, [featureFromLink]);

  async function persist(next: Project, message: string) {
    if (inFlight.current) return false;
    inFlight.current = true;
    setWaiting(true);
    setError('');
    try {
      await onSave(next);
      setNotice(message);
      return true;
    } catch (cause) {
      setError(userFacingError(cause, 'The change could not be saved. Your input is still here.'));
      return false;
    } finally {
      inFlight.current = false;
      setWaiting(false);
    }
  }

  function review(id: string, question: string, proposed = '') {
    opened.current = document.activeElement as HTMLElement | null;
    setDecision(state.pending[id] || { featureId: id, question, proposed });
  }

  function closeReview() {
    setDecision(null);
    opened.current?.focus();
  }

  async function share() {
    const url = new URL(projectLink(project, page === 'overview' ? 'project_overview' : page === 'blueprint' ? 'architecture_spec' : 'roadmap', featureFromLink || undefined), location.href);
    setNotice(await copyTextSafely(url.href) ? 'Project link copied. Only authorized users can open it.' : 'Clipboard unavailable. Copy the address from your browser.');
  }

  return <section className="client-journey">
    <nav aria-label="Project navigation" className="journey-nav">
      {links.map(([id, screen, label]) => <a key={id} aria-current={page === id ? 'page' : undefined} href={projectLink(project, screen)}>{label}</a>)}
      <button type="button" onClick={() => void share()}>Copy project link</button>
    </nav>
    {notice && <p role="status" className="journey-status">{notice}</p>}
    {error && <p role="alert" className="journey-error">{error}</p>}
    {page === 'overview' && <header className="journey-card">
      <h1>{project.title}</h1><p>{primaryGoal || project.appIdea}</p>
      {current && <><h2>Current milestone</h2><p>{current.title}</p></>}
      {state.checkpoint?.issue && <p className="journey-error">Last issue: {state.checkpoint.issue}</p>}
      <div className="journey-actions">
        {open[0] ? <a className="journey-primary" href={projectLink(project, 'architecture_spec', open[0].id)}>Review an open decision</a>
          : current ? <a className="journey-primary" href={projectLink(project, 'roadmap', current.id)}>Continue building</a>
          : <a href={projectLink(project, 'roadmap')}>Review milestones</a>}
      </div>
    </header>}
    {page === 'blueprint' && <>
      <header className="journey-card">
        <h1>Blueprint</h1><p>{primaryGoal || project.appIdea}</p>
        {targetUsers.length > 0 && <p><strong>Intended users</strong> {targetUsers.join(', ')}</p>}
        <div className="journey-actions">{capacity ? <button type="button" className="journey-primary" onClick={() => review(capacity.id, capacity.text)}>Answer the booking question</button>
          : <button type="button" className="journey-primary" onClick={() => setPrompt({})}>Generate full project prompt</button>}</div>
        {prompt && !prompt.milestone && <PromptEditor project={project} busy={waiting} save={persist} close={() => setPrompt(null)} />}
      </header>
      {open.length > 0 && <section className="journey-card">
        <h2>Open questions and pending decisions</h2>
        <ul className="journey-list">{open.map((item) => <li id={item.id} key={item.id}>
          <p>{item.text}</p><div className="journey-actions">
            <span>{item.suggested ? 'Proposed change' : 'Open decision'}</span>
            <button type="button" onClick={() => review(item.id, item.text, item.suggested ? item.text : '')}>{item.suggested ? 'Review change' : 'Answer question'}</button>
          </div>
        </li>)}</ul>
      </section>}
      <section className="journey-card">
        <h2>First release</h2>
        {!mustHaveFeatures.length && <p>Confirm a feature before implementation.</p>}
        <ul className="journey-list">{mustHaveFeatures.map((feature) => {
          const related = milestones.filter((milestone) => milestone.featureId === feature.id);
          return <li id={feature.id} key={feature.id}>
            <h3>{feature.name}</h3><p>{feature.outcome !== feature.name && feature.outcome}</p>
            <div className="journey-actions"><span>{feature.origin === 'imported' ? 'From saved blueprint' : 'Confirmed requirement'}</span>
              {related.length ? related.map((milestone) => <a key={milestone.id} href={projectLink(project, 'roadmap', milestone.id)}>{milestone.title === feature.name ? 'View milestone' : milestone.title}</a>) : <span>Not scheduled yet</span>}
              <button type="button" onClick={() => review(feature.id, feature.name)}>Request a change</button>
            </div>
          </li>;
        })}</ul>
        {futureFeatures.length > 0 && <><h2>Save for later</h2><ul className="journey-list">{futureFeatures.map((feature) => <li key={feature.id}>{feature.name}</li>)}</ul></>}
      </section>
      {decision && <DecisionEditor key={decision.featureId} decision={decision} pending={state.pending[decision.featureId]} busy={waiting} close={closeReview}
        save={async (item) => {
          if (await persist(withJourney(project, { ...state, pending: { ...state.pending, [item.featureId]: item } }), 'Proposed change saved for review.')) closeReview();
        }}
        accept={async (item) => { if (await persist(approveDecision(project, item), 'Confirmed requirement updated.')) closeReview(); }} />}
    </>}
    {page === 'roadmap' && <>
      <header className="journey-card"><h1>Roadmap</h1><p>{primaryGoal || project.appIdea}</p>
        {current && <p><strong>Current milestone</strong> {current.title}</p>}
        {state.checkpoint?.lastCompleted && <p>Last verified: {state.checkpoint.lastCompleted}</p>}
      </header>
      {open.length > 0 && <section className="journey-card"><a href={projectLink(project, 'architecture_spec', open[0].id)}>Review open decisions</a></section>}
      {milestones.map((milestone) => {
        const status = milestoneStatus(state, milestone);
        const dependency = milestones.find((item) => item.id === milestone.dependsOn);
        const waitingOn = dependency && !['verified', 'previously completed'].includes(milestoneStatus(state, dependency));
        return <section className="journey-card journey-milestone" id={milestone.id} key={milestone.id}>
          <button type="button" className="journey-summary" aria-expanded={active === milestone.id} onClick={() => setActive(active === milestone.id ? '' : milestone.id)}>
            <span>{milestone.title}</span><span>{milestone.id === current?.id ? 'Current · ' : ''}{status}</span>
          </button>
          {active === milestone.id && <>
            <p>{milestone.result}</p><p><strong>Next step owner</strong> You or your developer</p>
            {waitingOn && <p>First verify <a href={projectLink(project, 'roadmap', dependency.id)}>{dependency.title}</a>.</p>}
            <div className="journey-actions"><a href={projectLink(project, 'architecture_spec', milestone.featureId)}>Blueprint feature</a>
              {capacity?.id === `capacity-${milestone.featureId}`
                ? <a href={projectLink(project, 'architecture_spec', capacity.id)}>Answer the booking question</a>
                : <button type="button" onClick={() => setPrompt({ milestone })}>Generate build prompt</button>}
              <a href={projectLink(project, 'ai_copilot', milestone.id)}>Open HeyTavo chat</a>
            </div>
            {prompt?.milestone?.id === milestone.id && <PromptEditor project={project} milestone={milestone} busy={waiting} save={persist} close={() => setPrompt(null)} />}
            <MilestoneMentor project={project} milestone={milestone} busy={waiting} blocked={Boolean(waitingOn)} save={persist} />
          </>}
        </section>;
      })}
      {!milestones.length && <p className="journey-card">Confirm the first release features in the Blueprint to plan your milestones.</p>}
    </>}
    {children && <details className="journey-technical"><summary>{page === 'blueprint' ? 'Technical architecture' : page === 'roadmap' ? 'Engineering tasks' : 'Project details'}</summary>{children}</details>}
  </section>;
}

type Persist = (project: Project, message: string) => Promise<boolean>;

function DecisionEditor({ decision, pending, busy, save, accept, close }: {
  decision: PendingDecision; pending?: PendingDecision; busy: boolean; save: (item: PendingDecision) => Promise<void>; accept: (item: PendingDecision) => Promise<void>; close: () => void;
}) {
  const [text, setText] = useState(decision.proposed);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog className="journey-dialog" ref={ref} aria-label="Review requirement change" onCancel={(event) => { event.preventDefault(); if (!busy) close(); }}>
    <h2>Review requirement change</h2>
    <p>{decision.question}</p>
    <label>Proposed requirement<textarea rows={3} value={text} maxLength={700} onChange={(event) => setText(event.target.value)} /></label>
    <div className="journey-actions">
      <button type="button" disabled={busy} onClick={close}>Cancel</button>
      <button type="button" disabled={busy || !text.trim()} onClick={() => void save({ ...decision, proposed: text.trim() })}>Save proposal</button>
      {pending && pending.proposed === text && <button type="button" className="journey-primary" disabled={busy} onClick={() => void accept(pending)}>Confirm requirement</button>}
    </div>
  </dialog>;
}

function PromptEditor({ project, milestone, busy, save, close }: { project: Project; milestone?: Milestone; busy: boolean; save: Persist; close: () => void }) {
  const key = milestone?.id || 'project';
  const state = readJourney(project);
  const expected = promptFor(project, milestone);
  const stored = state.prompts[key];
  const draftKey = `heytavo_prompt_draft:${project.ownerId}:${project.id}:${key}`;
  const [draft] = useState(() => {
    try {
      const value = JSON.parse(session.getItem(draftKey) || 'null');
      return typeof value?.text === 'string' && typeof value?.source === 'string' ? value as { text: string; source: string } : undefined;
    } catch { return undefined; }
  });
  const [text, setText] = useState(draft?.text ?? stored?.text ?? expected.text);
  const [source, setSource] = useState(draft?.source ?? stored?.source ?? expected.source);
  const changeText = (value: string) => { setText(value); session.setItem(draftKey, JSON.stringify({ text: value, source })); };
  const [message, setMessage] = useState('');
  const persist = async (text: string, source: string) => {
    const saved = await save(withJourney(project, { ...state, prompts: { ...state.prompts, [key]: { text, source } } }), 'Prompt saved.');
    if (saved) session.removeItem(draftKey);
    return saved;
  };
  const copy = async () => {
    const success = await copyTextSafely(text);
    setMessage(success ? 'Prompt copied. Milestone status did not change.' : 'Clipboard unavailable. Select the prompt to copy it.');
    if (success && (text !== stored?.text || source !== stored.source)) await persist(text, source);
  };
  return <div className="journey-prompt">
    <h3>{milestone ? 'Milestone prompt' : 'Full project prompt'}</h3>
    {source !== expected.source && <p className="journey-error">Out of date. A decision used by this prompt has changed.</p>}
    <label>Prompt text<textarea rows={10} value={text} maxLength={30000} onChange={(event) => changeText(event.target.value)} /></label>
    <div className="journey-actions">
      <button type="button" disabled={busy || !text.trim()} onClick={() => void copy()}>Copy {milestone ? 'build prompt' : 'prompt'}</button>
      <button type="button" disabled={busy || !text.trim()} onClick={() => void persist(text, source)}>Save edited prompt</button>
      {source !== expected.source && <button type="button" disabled={busy} onClick={async () => {
        if (await persist(expected.text, expected.source)) { setText(expected.text); setSource(expected.source); }
      }}>Accept replacement</button>}
      <button type="button" onClick={close}>Close</button>
    </div>
    <p role="status">{message}</p>
  </div>;
}

function MilestoneMentor({ project, milestone, busy, blocked, save }: { project: Project; milestone: Milestone; busy: boolean; blocked: boolean; save: Persist }) {
  const { user } = useAuth();
  const state = readJourney(project);
  const last = state.attempts[milestone.id]?.at(-1);
  const repository = readRepositoryReport(user?.uid, project.id);
  const words = milestone.title.toLowerCase().split(/\s+/).filter((word) => word.length > 4);
  const inspectedPath = repository?.findings.find((finding) => finding.path && words.some((word) => finding.path?.toLowerCase().includes(word)))?.path;
  const [mode, setMode] = useState<'guide' | 'stuck' | ''>('');
  const [outcome, setOutcome] = useState('');
  const [verified, setVerified] = useState(false);
  const [message, setMessage] = useState('');

  async function report(event: FormEvent) {
    event.preventDefault();
    if (!outcome.trim() || (verified && blocked)) return;
    if (await save(recordOutcome(project, milestone, outcome, verified), verified ? 'Verification recorded.' : 'Attempt saved.')) {
      setOutcome(''); setVerified(false); setMessage(verified ? 'Verified by you.' : 'Your outcome is saved for the next session.');
    }
  }

  return <section className="journey-mentor">
    <h3>Continue building</h3>
    <ul className="journey-checks">{milestone.checks.map((check) => <li key={check}>{check}</li>)}</ul>
    {last && <p><strong>{last.status === 'verified' ? 'Last verified result' : 'Last attempt'}</strong> {last.outcome}</p>}
    <div className="journey-actions">
      <button type="button" onClick={() => setMode('guide')}>Walk me through it</button>
      <button type="button" onClick={() => setMode('stuck')}>I’m stuck</button>
    </div>
    {mode && <div className="journey-tip" role="status">{mode === 'guide'
      ? <><p>{milestone.next}</p><p>Start {inspectedPath ? `by reviewing the repository finding in ${inspectedPath}` : 'with the relevant page or component. Paste that component if you need exact instructions'}.</p><p>This step matters because it leads to this result: {milestone.result} Use the acceptance checks above to verify it.</p></>
      : <><p>{last ? `Use this recorded outcome: ${last.outcome}. Reproduce it once and capture the first mismatch between what you expected and what happened.`
        : 'Try the shortest path that reproduces the problem. Record the first unexpected screen or exact error.'}</p><p>Record the result before trying another fix.</p></>}
    </div>}
    <form onSubmit={report}>
      <label>What happened?<textarea rows={2} maxLength={800} value={outcome} onChange={(event) => setOutcome(event.target.value)} placeholder="Describe the result or error you observed" /></label>
      <label className="journey-confirm"><input type="checkbox" checked={verified} disabled={blocked} onChange={(event) => setVerified(event.target.checked)} />I ran the checks above and observed the expected result</label>
      <button type="submit" className="journey-primary" disabled={busy || !outcome.trim()}>{verified ? 'Verify result' : 'Save attempt'}</button>
      <p role="status">{message}</p>
    </form>
  </section>;
}
