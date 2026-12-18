import { PromptRefiner } from "../ai/TavoTools";
import { useEffect, useState } from 'react';
import type { ScreenId } from '../../types/blueprint';
import { storage } from '../../utils/browserStorage';
import { auth } from '../../firebase/config';
import type { BuildTask } from '../../types/projectRequirements';
import type { WorkspaceModelSelection } from '../../services/workspaceModels';
import { WorkspaceApiRouteError, workspaceApiFetch } from '../../services/workspaceTransport';
import { workspaceRunRequest, type RunConfiguration, type WorkspaceRun } from '../../services/workspaceRuns';
import { WorkspaceModelPicker } from '../screens/ModelsWorkspace';
import { MentorPanel } from './WorkspaceMentor';
import { copyTextSafely } from '../../utils/copyText';
import '../../styles/workspace-build.css';

const blank: RunConfiguration = { repository: '', branch: 'main', paths: [], checkCommand: 'npm test' };

export function WorkspaceBuild({ projectId, task, showTaskPrompt = true, onComplete, onNavigate, ownerId }: {
  projectId: string;
  ownerId: string;
  onNavigate: (screen: ScreenId) => void;
  task: BuildTask;
  showTaskPrompt?: boolean;
  onComplete?: () => Promise<void>;
}) {
  const [run, setRun] = useState<WorkspaceRun | null>(null);
  const [config, setConfig] = useState<RunConfiguration | null>(null);
  const [draft, setDraft] = useState(blank);
  const [paths, setPaths] = useState('');
  const [selection, setSelection] = useState<WorkspaceModelSelection | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<Error | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [refreshError, setRefreshError] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const query = '?projectId=' + encodeURIComponent(projectId) + '&taskId=' + encodeURIComponent(task.id);
  function fail(cause: unknown) {
    setError(cause instanceof Error ? cause.message : 'The build workspace is unavailable.');
  }
  async function refresh(signal?: AbortSignal) {
    try {
      const { run: latest } = await workspaceRunRequest<{ run: WorkspaceRun | null }>(query, undefined, signal);
      if (signal?.aborted) return;
      setRun(current => {
        if (current && (!latest || current.version > latest.version)) return current;
        if (current && latest && current.version === latest.version && current.updatedAt > latest.updatedAt) return current;
        return latest;
      });
      setRefreshError('');
    } catch (cause) {
      if (!signal?.aborted) {
        setRefreshError(cause instanceof Error ? cause.message : 'Could not refresh the build run.');
      }
    }
  }
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setLoading(true);
    setLoadError(null);
    setRefreshError('');
    async function loadBuild() {
      try {
        const { configuration } = await workspaceRunRequest<{ configuration: RunConfiguration | null }>('/configuration' + query, undefined, signal);
        if (signal.aborted) return;
        const { run: currentRun } = await workspaceRunRequest<{ run: WorkspaceRun | null }>(query, undefined, signal);
        if (signal.aborted) return;
        setConfig(configuration);
        setDraft(configuration || blank);
        setPaths((configuration?.paths || []).join('\n'));
        setEditing(!configuration);
        setRun(currentRun);
      } catch (cause) {
        if (!signal.aborted) setLoadError(cause instanceof Error ? cause : new Error('The build workspace is unavailable.'));
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    }
    void loadBuild();
    return () => controller.abort();
  }, [query, loadAttempt]);
  const pending = run?.status === 'running' || run?.status === 'applying';
  const ready = !loading && !loadError;
  useEffect(() => {
    if (!ready || !pending) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      timer = setTimeout(async () => {
        await refresh(controller.signal);
        if (!controller.signal.aborted) schedule();
      }, 2000);
    };
    schedule();
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [pending, query, ready]);
  async function action(work: () => Promise<void>) {
    if (busy) return;
    setError('');
    setBusy(true);
    try { await work(); }
    catch (cause) { fail(cause); }
    finally { setBusy(false); }
  }
  async function connectGitHub() {
    const token = await auth?.currentUser?.getIdToken();
    if (!token) throw new Error('Sign in to connect your GitHub account.');
    const response = await workspaceApiFetch('/api/workspace/github/connect', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ returnUrl: window.location.href }),
    });
    const result = await response.json().catch(() => null);
    if (!result || !response.ok) throw new Error(result?.error || 'GitHub could not connect. Check the workspace API setup and try again.');
    const target = new URL(result.url);
    if (target.origin !== 'https://github.com' || target.pathname !== '/login/oauth/authorize')
      throw new Error('GitHub returned an invalid sign-in link.');
    window.location.assign(target);
  }
  function save() {
    void action(async () => {
      const result = await workspaceRunRequest<{ configuration: RunConfiguration }>('/configuration', {
        ...draft, projectId, paths: paths.split('\n').map(path => path.trim()).filter(Boolean),
      });
      setConfig(result.configuration);
      setEditing(false);
    });
  }
  function start() {
    if (!selection) return;
    void action(async () => {
      const result = await workspaceRunRequest<{ run: WorkspaceRun }>('', { projectId, taskId: task.id, selection });
      setRun(result.run);
    });
  }
  function retry(model: WorkspaceModelSelection, advisory?: string) {
    if (!run) return;
    void action(async () => {
      const result = await workspaceRunRequest<{ run: WorkspaceRun }>('/' + run.id + '/retry', { version: run.version, selection: model, advisory });
      setRun(result.run);
      setSelection(result.run.selection);
    });
  }
  function apply() {
    if (!run) return;
    void action(async () => {
      const result = await workspaceRunRequest<{ run: WorkspaceRun }>('/' + run.id + '/apply', { version: run.version });
      setRun(result.run);
    });
  }
  function askAboutTask() {
    const prompt = [
      'Help me complete this task one step at a time. Start with the first change and explain how to verify it.',
      task.title, task.goal, ...task.implementation.slice(0, 4),
      'Acceptance criteria', ...task.definitionOfDone, ...task.tests,
    ].join('\n');
    storage.setItem(`devmentor_copilot_prefill:${ownerId}:${projectId}`, prompt.slice(0, 3800));
    onNavigate('ai_copilot');
  }
  const activeModel = selection || run?.selection || null;

  return (
    <section className="workspace-build product-card" aria-label="Verified build">
      <div className="workspace-build-heading">
        <div><h2>{loadError ? 'Guided build' : 'Verified build'}</h2><p>{run?.task.title || task.title}</p></div>
        {ready && <button type="button" className="product-secondary" onClick={() => void action(connectGitHub)} disabled={busy}>Connect or reconnect GitHub</button>}
      </div>
      {loading && <p role="status">Loading the build workspace…</p>}
      {loadError && <div className="space-y-3">
        <p role="status">{loadError.name === 'GuidedOnly' ? loadError.message : loadError instanceof WorkspaceApiRouteError
          ? 'Automatic checks are offline here. Follow these steps in your editor and verify the result yourself.'
          : 'Automatic checks could not load. You can still work through this task in your editor.'}</p>
        <p>{task.goal}</p>
        <ol className="list-decimal ms-5 space-y-2">
          {task.implementation.map((step, i) => <li key={i}>{step}</li>)}
        </ol>
        <div className="flex flex-wrap gap-2">
        <button type="button" className="product-primary" onClick={askAboutTask}>Ask Mentor about this task</button>
        {showTaskPrompt && <button type="button" className="product-secondary" onClick={async () => {
          const copied = await copyTextSafely(task.prompt);
          setCopyStatus(copied ? 'Build prompt copied.' : 'Open “Build prompt” to copy the text.');
        }}>Copy build prompt</button>}
        </div>
        {copyStatus && <p role="status">{copyStatus}</p>}
        {showTaskPrompt && <details>
          <summary>Build prompt</summary>
          <pre className="workspace-build-evidence">{task.prompt}</pre>
          <PromptRefiner draft={task.prompt} />
        </details>}
        <button type="button" className="product-secondary" onClick={() => setLoadAttempt(count => count + 1)}>Retry automatic checks</button>
      </div>}
      {error && <p role="alert">{error}</p>}
      {refreshError && <p role="status">{refreshError}</p>}
      {ready && editing && !run && (
        <form onSubmit={event => { event.preventDefault(); save(); }} className="workspace-build-form">
          <label>GitHub repository<input value={draft.repository} placeholder="owner/repository" required onChange={event => setDraft({ ...draft, repository: event.target.value })} /></label>
          <label>Working branch<input value={draft.branch} required onChange={event => setDraft({ ...draft, branch: event.target.value })} /></label>
          <label>Source paths (one per line)<textarea rows={3} value={paths} onChange={event => setPaths(event.target.value)} required /></label>
          <label>Check command<input value={draft.checkCommand} onChange={event => setDraft({ ...draft, checkCommand: event.target.value })} required /></label>
          <button className="product-secondary" disabled={busy}>Save repository</button>
        </form>
      )}
      {ready && !run && config && !editing && <p>{config.repository} · {config.branch} <button type="button" className="product-secondary" onClick={() => setEditing(true)}>Edit repository</button></p>}
      <details open>
        <summary>Acceptance criteria</summary>
        <ul>{(run?.task.acceptanceCriteria || [...new Set([...task.definitionOfDone, ...task.tests, ...task.expectedResult])]).map((item, i) => <li key={i}>{item}</li>)}</ul>
      </details>
      {ready && (!run || run.status === 'blocked') && <WorkspaceModelPicker value={activeModel} onChange={setSelection} />}
      {ready && !run && <button type="button" className="product-primary" disabled={busy || !config || !selection || editing} onClick={start}>Run next task</button>}
      {ready && run && (
        <>
          <p role="status">{pending ? run.status === 'running' ? 'Running checks and generating evidence…' : 'Applying to the working branch…'
            : run.status === 'review' ? 'Ready for review' : run.status === 'applied' ? 'Applied to the working branch' : 'Task blocked'}</p>
          <p>{run.configuration.repository} · {run.configuration.branch} · base {run.baseSha.slice(0, 8)}</p>
          <p>Build model {run.selection.modelId}</p>
          {run.blocker && <pre className="workspace-build-evidence" role="alert">{run.blocker}</pre>}
          {run.checks.length > 0 && <div><h3>Check results</h3>{run.checks.map((check, index) => <details key={index} open={check.status !== 'passed'}><summary>{check.name} · {check.status}</summary><pre className="workspace-build-evidence">{check.output}</pre></details>)}</div>}
          {run.diff && <details open={run.status === 'review'}><summary>Proposed diff</summary><pre className="workspace-build-evidence">{run.diff}</pre></details>}
          <p>Reported usage across Build and Mentor · {run.usage.inputTokens.toLocaleString()} input tokens · {run.usage.outputTokens.toLocaleString()} output tokens{run.usage.missing ? ` · ${run.usage.missing} requests without usage data` : ''}. Run budget {run.usage.budget.toLocaleString()} tokens.</p>
          <p>{run.usage.estimatedCostUsd === undefined
            ? 'Estimated cost unavailable. See your model provider for billing.'
            : `Estimated cost · ${run.usage.estimatedCostUsd.toLocaleString(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 6 })}${run.usage.unpriced ? ` · ${run.usage.unpriced} requests excluded` : ''}. See your provider for actual billing.`}</p>
          {run.status === 'blocked' && <button type="button" className="product-primary" disabled={busy || !activeModel || run.attempts.length >= 3} onClick={() => activeModel && retry(activeModel)}>Retry task</button>}
          {run.status === 'blocked' && run.attempts.length >= 3 && <p>The run reached its three-attempt limit.</p>}
          {run.status === 'review' && <button type="button" className="product-primary" disabled={busy} onClick={apply}>Approve and apply</button>}
          {run.appliedSha && <div className="flex flex-wrap gap-3">
            <a href={`https://github.com/${run.configuration.repository}/commit/${run.appliedSha}`} target="_blank" rel="noreferrer">View approved commit</a>
            <a href={`?screen=deployment&project=${encodeURIComponent(projectId)}`}>Review deployment</a>
          </div>}
          {run.status === 'applied' && onComplete && !task.completed && <button type="button" className="product-secondary" disabled={busy} onClick={() => void action(onComplete)}>Mark task complete</button>}
          {!pending && <MentorPanel run={run} onRetry={retry} onRunChanged={() => { void refresh(); }} />}
        </>
      )}
    </section>
  );
}
