import { MasterPrompt, readPromptDraft } from './MasterPrompt';
import { ProjectPulse } from './ProjectPulse';
import { PromptRefiner } from "../ai/TavoTools";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowRight, ArrowUpRight, Check, ChevronDown, ChevronRight, CircleHelp, Copy, FileStack, Flag,
  Wrench, Layers, LayoutDashboard, Link2, ListChecks, Map as RoadmapIcon, MessageCircle, Pencil, Sparkles, Terminal, Users,
} from 'lucide-react';
import type { Project } from '../../types/blueprint';
import { getProductPlan } from '../../project/productPlan';
import {
  approveDecision, buildRecommendation, currentMilestone, milestoneList, milestoneStatus, openDecisions, projectLink, promptFor,
  readJourney, recordOutcome, refreshPrompt, withJourney, type Milestone, type PendingDecision, type SavedPrompt,
} from '../../project/projectJourney';
import { session } from '../../utils/browserStorage';
import { copyTextSafely } from '../../utils/copyText';
import { userFacingError } from '../../utils/userFacingError';
import { useAuth } from '../../firebase/authContext';
import { readRepositoryReport } from '../../utils/repositoryStorage';
import { BuildToolPicker } from './BuildToolPicker';
import '../../styles/client-journey.css';

interface Props {
  page: 'overview' | 'blueprint' | 'roadmap' | 'prompt';
  project: Project;
  onSave: (project: Project) => Promise<void>;
  children?: ReactNode;
}

const links = [
  ['overview', 'project_overview', 'Overview', LayoutDashboard],
  ['blueprint', 'architecture_spec', 'Blueprint', Layers],
  ['build', 'build_guide', 'Implementation Guide', ListChecks],
  ['prompt', 'prompt_generator', 'Build prompt', Terminal],
  ['roadmap', 'roadmap', 'Roadmap', RoadmapIcon],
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
  const [choosingTool, setChoosingTool] = useState(false);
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
    const screen = links.find(([id]) => id === page)![1];
    const url = new URL(projectLink(project, screen, featureFromLink || undefined), location.href);
    setNotice(await copyTextSafely(url.href) ? 'Project link copied. Only authorized users can open it.' : 'Clipboard unavailable. Copy the address from your browser.');
  }

  const stale = (milestone?: Milestone) => {
    const saved = state.prompts[milestone?.id || 'project'];
    return !!saved && saved.source !== promptFor(project, milestone).source;
  };
  const staleMilestones = milestones.filter(stale);
  const completed = milestones.filter((item) => ['verified', 'previously completed'].includes(milestoneStatus(state, item))).length;
  const progress = milestones.length ? Math.round(completed * 100 / milestones.length) : 0;
  const milestoneProgress = <div className="journey-progress">
    <div><Flag size={16} aria-hidden="true" /> Milestones <strong>{progress}%</strong></div>
    <div className="journey-track" aria-hidden="true"><div style={{ width: `${progress}%` }}/></div>
    <span>{milestones.length ? `${completed} of ${milestones.length} completed` : 'No milestones yet'}</span>
  </div>;

  return <section className="client-journey">
    <nav aria-label="Project navigation" className="journey-nav">
      {links.map(([id, screen, label, Icon]) => <a key={id} aria-current={page === id ? 'page' : undefined} href={projectLink(project, screen)}><Icon size={16} aria-hidden="true" />{label}</a>)}
      <a href={projectLink(project, 'create_project')}><MessageCircle size={16} aria-hidden="true" />Project chat</a>
      <button type="button" onClick={() => void share()}><Link2 size={16} aria-hidden="true" />Copy project link</button>
    </nav>
    {notice && <p role="status" className="journey-status">{notice}</p>}
    {error && <p role="alert" className="journey-error">{error}</p>}
    {(stale() || staleMilestones.length > 0) && <section className="journey-card journey-updates" aria-label="Outputs to update">
      <h2>Outputs to update</h2>
      <ul>{stale() && <li><a href={projectLink(project, 'prompt_generator')}>Master build prompt</a></li>}
        {staleMilestones.map((item) => <li key={item.id}><a href={projectLink(project, 'roadmap', item.id)}>{item.title} prompt</a></li>)}
      </ul>
    </section>}
    {page === 'overview' && <>
      <header className="journey-card journey-hero">
        <div className="journey-heading">
          <div>
            <span className="journey-kicker"><LayoutDashboard size={16} aria-hidden="true" /> Project overview</span>
            <h1>{project.title}</h1><p>{primaryGoal || project.appIdea}</p>
          </div>
          {milestoneProgress}
        </div>
        <div className="journey-next">
          <div>
            <h2>{current ? 'Current milestone' : 'Project roadmap'}</h2>
            <p>{current?.title || (milestones.length ? 'All milestones completed' : 'Plan your first release')}</p>
          </div>
          <div className="journey-actions">
            <a href={`${projectLink(project, 'build_guide')}&build=run`}>Run a blueprint task <ArrowRight size={16} aria-hidden="true" /></a>
            {current ? <a className="journey-primary" href={projectLink(project, 'roadmap', current.id)}>Continue building</a>
              : <a href={projectLink(project, 'roadmap')}>Review milestones</a>}
            {open[0] && <a href={projectLink(project, 'architecture_spec', open[0].id)}>Review an open decision</a>}
          </div>
        </div>
        {state.checkpoint?.issue && <p className="journey-error">Last issue: {state.checkpoint.issue}</p>}
      </header>
      <nav aria-label="Project stages" className="sequence">
        {([['architecture_spec','Blueprint'],['build_guide','Build'],['testing','Verify'],['deployment','Launch']] as const).map(([screen, label]) =>
          <a key={screen} href={projectLink(project, screen)}>{label}</a>)}
      </nav>
      <ProjectPulse project={project} view="overview"/>
      <section className="journey-card"><MasterPrompt project={project} /></section>
      <div className="journey-shortcuts">
        <a className="journey-card" href={projectLink(project, 'architecture_spec')}>
          <Layers size={21} aria-hidden="true" /><ArrowUpRight size={17} aria-hidden="true" />
          <h2>First release</h2>
          <p>{mustHaveFeatures.length} {mustHaveFeatures.length === 1 ? 'feature' : 'features'} · {open.length} open {open.length === 1 ? 'decision' : 'decisions'}</p>
        </a>
        <a className="journey-card" href={projectLink(project, 'ai_copilot')}>
          <Sparkles size={21} aria-hidden="true" /><ArrowUpRight size={17} aria-hidden="true" />
          <h2>Ask Tavo AI</h2>
          <p>Get help with this project</p>
        </a>
      </div>
    </>}
    {page === 'blueprint' && <>
      <header className="journey-card journey-hero">
        <div className="journey-heading">
          <div>
            <span className="journey-kicker"><Layers size={16} aria-hidden="true" /> {project.title}</span>
            <h1>Blueprint</h1><p>{primaryGoal || project.appIdea}</p>
          </div>
          {targetUsers.length > 0 && <div className="journey-audience">
            <strong><Users size={16} aria-hidden="true" /> Intended users</strong><p>{targetUsers.join(', ')}</p>
          </div>}
        </div>
        <div className="journey-actions">
          {capacity ? <button type="button" className="journey-primary" onClick={() => review(capacity.id, capacity.text)}>Answer the booking question</button>
            : <a className="journey-primary" href={`${projectLink(project, 'build_guide')}&build=run`}>Open Implementation Guide <ArrowRight size={16} aria-hidden="true" /></a>}
        </div>
        <MasterPrompt project={project} />
      </header>
      {open.length > 0 && <section className="journey-card">
        <h2><CircleHelp size={18} aria-hidden="true" /> Open questions and pending decisions</h2>
        <ul className="journey-list">{open.map((item) => <li id={item.id} key={item.id}>
          <p>{item.text}</p><div className="journey-actions">
            <span>{item.suggested ? 'Proposed change' : 'Open decision'}</span>
            <button type="button" onClick={() => review(item.id, item.text, item.suggested ? item.text : '')}>{item.suggested ? 'Review change' : 'Answer question'}</button>
          </div>
        </li>)}</ul>
      </section>}
      <section className="journey-card">
        <h2><FileStack size={19} aria-hidden="true" /> First release</h2>
        {!mustHaveFeatures.length && <p>Confirm a feature before implementation.</p>}
        <ul className="journey-list">{mustHaveFeatures.map((feature) => {
          const related = milestones.filter((milestone) => milestone.featureId === feature.id);
          return <li id={feature.id} key={feature.id}>
            <h3>{feature.name}</h3>{feature.outcome !== feature.name && <p>{feature.outcome}</p>}
            <div className="journey-actions"><span>{feature.origin === 'imported' ? 'From saved blueprint' : 'Confirmed requirement'}</span>
              {related.length ? related.map((milestone) => <a key={milestone.id} href={projectLink(project, 'roadmap', milestone.id)}>{milestone.title === feature.name ? 'View milestone' : milestone.title}</a>) : <span>Not scheduled yet</span>}
              <button type="button" onClick={() => review(feature.id, feature.name)}><Pencil size={14} aria-hidden="true" />Request a change</button>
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
    {page === 'prompt' && <section className="journey-card journey-hero">
      <div className="journey-heading">
        <div>
          <span className="journey-kicker"><Terminal size={16} aria-hidden="true" /> {project.title}</span>
          <h1>Master build prompt</h1>
          <p>{state.buildTool ? <>Build tool: <strong>{state.buildTool.name}</strong></> : 'Ready for Codex. Choose another tool to adapt the instructions.'}</p>
        </div>
        {!choosingTool && <div className="journey-actions"><button type="button" className="journey-primary" onClick={() => setChoosingTool(true)}>{state.buildTool ? 'Change AI tool' : 'Choose an AI tool'} <ChevronRight size={15} aria-hidden="true" /></button></div>}
      </div>
      {choosingTool && <BuildToolPicker goal={primaryGoal || project.appIdea} initialName={state.buildTool?.name}
        experience={plan.requirements.userSkillLevel} context={state.buildTool?.context || 'unknown'} busy={waiting}
        onCancel={() => setChoosingTool(false)}
        onConfirm={(buildTool) => { void persist(withJourney(project, { ...state, buildTool }), 'Build tool updated.').then((success) => { if (success) setChoosingTool(false); }); }} />}
      <PromptEditor project={project} busy={waiting} save={persist} />
    </section>}
    {page === 'roadmap' && <>
      <header className="journey-card journey-hero">
        <div className="journey-heading">
          <div>
            <span className="journey-kicker"><RoadmapIcon size={16} aria-hidden="true" /> {project.title}</span>
            <h1>Roadmap</h1><p>{primaryGoal || project.appIdea}</p>
          </div>
          {milestoneProgress}
        </div>
        {current && <p className="journey-current"><strong>Current milestone</strong> {current.title}</p>}
        {state.checkpoint?.lastCompleted && <p>Last verified: {state.checkpoint.lastCompleted}</p>}
      </header>
      {open.length > 0 && <section className="journey-card"><a href={projectLink(project, 'architecture_spec', open[0].id)}>Review open decisions</a></section>}
      {milestones.map((milestone, index) => {
        const status = milestoneStatus(state, milestone);
        const dependency = milestones.find((item) => item.id === milestone.dependsOn);
        const waitingOn = dependency && !['verified', 'previously completed'].includes(milestoneStatus(state, dependency));
        const recommendation = buildRecommendation(project, milestone);
        const choice = recommendation && state.recommendations?.[recommendation.id];
        const updateRecommendation = (status?: 'accepted' | 'dismissed') => {
          if (!recommendation) return;
          const next = { ...state.recommendations };
          if (status) next[recommendation.id] = status;
          else delete next[recommendation.id];
          void persist(withJourney(project, { ...state, recommendations: next }), status ? 'Recommendation choice saved.' : 'Recommendation reopened.');
        };
        return <section className="journey-card journey-milestone" data-complete={['verified', 'previously completed'].includes(status)} data-current={milestone.id === current?.id} id={milestone.id} key={milestone.id}>
          <button type="button" className="journey-summary" aria-expanded={active === milestone.id} onClick={() => setActive(active === milestone.id ? '' : milestone.id)}>
            <span aria-hidden="true" className="journey-number">{['verified', 'previously completed'].includes(status) ? <Check size={17} /> : String(index + 1).padStart(2, '0')}</span>
            <span>{milestone.title}</span><span className="journey-badge">{milestone.id === current?.id ? 'Current · ' : ''}{status}</span>
            <ChevronDown size={17} aria-hidden="true" />
          </button>
          {active === milestone.id && <>
            <p>{milestone.result}</p><p><strong>Next step owner</strong> You or your developer</p>
            {waitingOn && <p>First verify <a href={projectLink(project, 'roadmap', dependency.id)}>{dependency.title}</a>.</p>}
            <div className="journey-actions"><a href={projectLink(project, 'architecture_spec', milestone.featureId)}>Blueprint feature</a>
              {capacity?.id === `capacity-${milestone.featureId}`
                ? <a href={projectLink(project, 'architecture_spec', capacity.id)}>Answer the booking question</a>
                : <button type="button" className="journey-primary" onClick={() => setPrompt({ milestone })}><Sparkles size={15} aria-hidden="true" />Generate build prompt</button>}
              <a href={projectLink(project, 'ai_copilot', milestone.id)}>Open Tavo AI chat</a>
            </div>
            {recommendation && <aside className="journey-tip">
              <h3><Sparkles size={16} aria-hidden="true" /> Tavo recommends</h3>
              {choice === 'dismissed' ? <p>Dismissed</p> : <>
                <p>{recommendation.note}</p><p><strong>From your brief</strong> {recommendation.evidence}</p>
                {choice === 'accepted' && <p>Accepted as a verification activity.</p>}
              </>}
              <div className="journey-actions">
                {choice ? <button type="button" disabled={waiting} onClick={() => updateRecommendation()}>Revisit recommendation</button> : <>
                  <button type="button" disabled={waiting} onClick={() => updateRecommendation('accepted')}>Accept recommendation</button>
                  <button type="button" disabled={waiting} onClick={() => updateRecommendation('dismissed')}>Dismiss recommendation</button>
                </>}
              </div>
            </aside>}
            {prompt?.milestone?.id === milestone.id && <PromptEditor project={project} milestone={milestone} busy={waiting} save={persist} close={() => setPrompt(null)} />}
            <MilestoneMentor project={project} milestone={milestone} busy={waiting} blocked={Boolean(waitingOn)} save={persist} />
          </>}
        </section>;
      })}
      {!milestones.length && <p className="journey-card">Confirm the first release features in the Blueprint to plan your milestones.</p>}
    </>}
    {page === 'prompt' ? <details className="journey-technical" open={project.blueprint.promptGenerator?.some(item => item.id.startsWith('lab_'))}>
      <summary>Custom tasks and saved prompts</summary>{children}
    </details> : children && <details className="journey-technical"><summary>{page === 'blueprint' ? 'Technical architecture' : page === 'roadmap' ? 'Engineering tasks' : 'Project details'}</summary>{children}</details>}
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

function PromptEditor({ project, milestone, busy, save, close }: { project: Project; milestone?: Milestone; busy: boolean; save: Persist; close?: () => void }) {
  const key = milestone?.id || 'project';
  const state = readJourney(project);
  const expected = promptFor(project, milestone);
  const stored = state.prompts[key];
  const draftKey = `heytavo_prompt_draft:${project.ownerId}:${project.id}:${key}`;
  const [draft, setDraft] = useState<SavedPrompt | null>(() => readPromptDraft(draftKey));
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState('');
  const current = draft || stored || { ...expected, base: expected.text };
  const { text, source } = current;
  const stale = source !== expected.source;

  function changeText(value: string) {
    const edits = { ...current, text: value };
    setDraft(edits);
    session.setItem(draftKey, JSON.stringify(edits));
  }

  async function persist(next: SavedPrompt) {
    const saved = await save(withJourney(project, { ...state, prompts: { ...state.prompts, [key]: next } }), 'Prompt saved.');
    if (saved) {
      setDraft(null);
      session.removeItem(draftKey);
    }
    return saved;
  }

  async function refresh() {
    const updated = refreshPrompt(text, current.base, expected.text);
    const previousEdits = [current.previousEdits, updated.previousEdits].filter(Boolean).join('\n\n---\n\n');
    await persist({
      source: expected.source, base: expected.text, text: updated.text,
      ...(previousEdits && { previousEdits }),
    });
  }

  async function copy() {
    const success = await copyTextSafely(text);
    setMessage(success ? milestone ? 'Prompt copied. Milestone status did not change.' : 'Master prompt copied.' : 'Clipboard unavailable. Select the prompt to copy it.');
    if (success && (text !== stored?.text || source !== stored.source)) await persist(current);
  }

  return <div className="journey-prompt">
    <h3>{milestone ? `Milestone prompt for ${state.buildTool?.name || 'Codex'}` : `Your build prompt for ${state.buildTool?.name || 'Codex'}`}</h3>
    {!milestone && <p className="text-sm text-ui-muted">For a more precise result, edit the prompt to name the user, their action, and what should happen if it fails. For example, “If two people request the last slot, confirm one booking and show the other person the next available time.”</p>}
    {stale && <p className="journey-error">Out of date. Refresh to include the latest plan, tool or test result. Your edits are kept for review.</p>}
    <label><span className="journey-text-label">Prompt text<span>{text.length.toLocaleString()} characters</span></span><textarea aria-label="Prompt text" rows={10} value={text} readOnly={!editing} maxLength={30000} onChange={(event) => changeText(event.target.value)} /></label>
    {current.previousEdits && <details><summary>Previous edited version</summary>
      <label>Previous prompt<textarea rows={6} value={current.previousEdits} readOnly /></label>
    </details>}
    <div className="journey-actions">
      <button type="button" disabled={busy || !text.trim() || (!milestone && stale)} className="journey-primary" onClick={() => void copy()}><Copy size={15} aria-hidden="true" />Copy {milestone ? 'build prompt' : 'master prompt'}</button>
      {editing ? <button type="button" disabled={busy || !text.trim()} onClick={() => { void persist(current).then((saved) => { if (saved) setEditing(false); }); }}>Save edited prompt</button>
        : <button type="button" disabled={busy} onClick={() => setEditing(true)}><Pencil size={15} aria-hidden="true" />Edit prompt</button>}
      {stale && <button type="button" disabled={busy} onClick={() => void refresh()}>Refresh from blueprint</button>}
      {close && <button type="button" onClick={close}>Close</button>}
    </div>
    <p role="status">{message}</p>
    {message.startsWith('Prompt copied') && milestone && <p>Try it in {state.buildTool?.name || 'Codex'}, then record what happened below. {milestone.checks[0]}</p>}
    <PromptRefiner draft={text} disabled={busy} onApply={value => { changeText(value); setEditing(true); setMessage("Review the edited prompt before saving."); }} />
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
  const [untested, setUntested] = useState(false);
  const [copied, setCopied] = useState('');
  const repair = last && last.status !== 'verified' ? promptFor(project, milestone).text : '';
  const [message, setMessage] = useState('');

  async function report(event: FormEvent) {
    event.preventDefault();
    if (!outcome.trim() || (verified && blocked)) return;
    if (await save(recordOutcome(project, milestone, outcome, untested ? 'untested' : verified), verified ? 'Verification recorded.' : 'Attempt saved.')) {
      setOutcome(''); setVerified(false); setUntested(false); setCopied('');
      setMessage(verified ? 'Verified by you.' : 'Saved. Your next prompt now includes this observation.');
    }
  }

  return <section className="journey-mentor">
    <h3>Continue building</h3>
    <h4>Done when</h4>
    <ul className="journey-checks">{milestone.checks.map((check) => <li key={check}>{check}</li>)}</ul>
    {last && <p><strong>{last.status === 'verified' ? 'Last verified result' : 'Last attempt'}</strong> {last.outcome}</p>}
    {last && repair && <div className="journey-tip">
      <h3><Wrench size={16}/>{last.status === 'untested' ? 'Prepare the missing check' : 'Repair and retest'}</h3>
      <p>{last.status === 'untested' ? 'Get the setup steps before trying this check again.' : 'Use the latest observation to reproduce the problem. After the fix, repeat the checks above.'}</p>
      <details><summary>Review updated prompt</summary><textarea readOnly aria-label="Updated attempt prompt" rows={8} value={repair}/></details>
      <div className="journey-actions"><button type="button" className="journey-primary" onClick={async () =>
        setCopied(await copyTextSafely(repair) ? 'Copied. Paste into your coding tool and report the rerun below.' : 'Select the text in Review updated prompt to copy.')}>
        <Copy size={15}/>{last.status === 'untested' ? 'Copy setup prompt' : 'Copy repair prompt'}</button></div>
      <p role="status">{copied}</p>
    </div>}
    {state.attempts[milestone.id]?.length > 1 && <details><summary>Attempt history · reported by you</summary>
      {[...state.attempts[milestone.id]].reverse().map((a,i) => <p key={i}><strong>{a.status}</strong> · {new Date(a.checkedAt).toLocaleString()} — {a.outcome}</p>)}
    </details>}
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
      <div className="journey-actions" role="group" aria-label="Check outcome">
        <button type="button" aria-pressed={!untested && !verified} onClick={() => { setVerified(false); setUntested(false); }}>It failed</button>
        <button type="button" aria-pressed={untested} onClick={() => { setVerified(false); setUntested(true); }}>I couldn’t test it</button>
        <button type="button" disabled={blocked} aria-pressed={verified} onClick={() => { setUntested(false); setVerified(true); }}>It worked</button>
      </div>
      <label>What happened?<textarea rows={2} maxLength={800} value={outcome} onChange={(event) => setOutcome(event.target.value)} placeholder={untested ? 'What stopped you from running the check?' : 'What did you expect and what did you see?'} /></label>
      <small>Remove private details. Saved observations inform future prompts and Tavo AI.</small>
      <label className="journey-confirm"><input type="checkbox" checked={verified} disabled={blocked} onChange={(event) => { setUntested(false); setVerified(event.target.checked); }} />I ran the checks above and observed the expected result</label>
      <button type="submit" className="journey-primary" disabled={busy || !outcome.trim()}>{verified ? 'Verify result' : untested ? 'Save blocker' : 'Save attempt'}</button>
      <p role="status">{message}</p>
    </form>
  </section>;
}
