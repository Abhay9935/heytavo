import { aiToolLabel } from '../../project/aiToolLabel';
import { useEffect, useMemo, useState } from 'react';
import { TerminalSquare, Copy, Check, Save, Sparkles } from 'lucide-react';
import type { Project } from '../../types/blueprint';
import { useAuth } from '../../firebase/authContext';
import { getGeneratedPrompts, recordGeneratedPrompt, type SavedPromptContract } from '../../firebase/firestoreService';
import { copyTextSafely } from '../../utils/copyText';
import { userFacingError } from '../../utils/userFacingError';
import { getProductPlan } from '../../project/productPlan';
import { guidedPrompt, projectPrompt, type PromptArea } from '../../project/promptBrief';
import { PromptRefiner } from '../ai/TavoTools';

const tasks = {
  coding: 'Code / refactor', frontend: 'Frontend / components', backend: 'Backend / API',
  database: 'Database / schema', uiux: 'UI / prototype', architecture: 'Architecture / planning',
  authentication: 'Authentication', integrations: 'APIs / integrations', ai: 'AI architecture',
  debug: 'Debug / fix', security: 'Security review', testing: 'Tests / QA', deployment: 'Deployment / release',
} satisfies Partial<Record<PromptArea, string>>;
type Task = keyof typeof tasks;
const tools = ['Codex', 'Cursor', 'Claude Code', 'GitHub Copilot', 'Windsurf', 'ChatGPT', 'Tavo AI', 'Claude', 'Lovable', 'v0'];
type Draft = Omit<SavedPromptContract, 'id'>;
const field = 'mt-1.5 w-full rounded-xl bg-ui-inset border border-ui-line px-3 py-2.5 text-sm text-ui-ink';
const button = 'rounded-lg border border-ui-line px-3 py-2 text-xs font-semibold text-ui-body inline-flex items-center gap-2 hover:bg-ui-hover disabled:opacity-50';

export function PromptGeneratorScreen({ project }: { project: Project }) {
  const { user } = useAuth();
  const plan = useMemo(() => getProductPlan(project), [project]);
  const [task, setTask] = useState<Task>('coding');
  const [tool, setTool] = useState('Codex');
  const [goal, setGoal] = useState('');
  const [constraints, setConstraints] = useState('');
  const [format, setFormat] = useState('Changes by file, an example and verification steps');
  const [draft, setDraft] = useState<Draft>();
  const [original, setOriginal] = useState<Draft>();
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState<SavedPromptContract[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [loadAttempt, setLoadAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    if (!user?.uid) { setHistoryLoading(false); return; }
    setHistoryLoading(true);
    getGeneratedPrompts(user.uid, project.id)
      .then(rows => { if (active) setHistory(rows); })
      .catch(error => { if (active) setError(userFacingError(error, 'Saved prompts could not be loaded. Retry to reconnect.')); })
      .finally(() => { if (active) setHistoryLoading(false); });
    return () => { active = false; };
  }, [user?.uid, project.id, loadAttempt]);

  const selectedTask = plan.tasks.find(t => !t.completed && t.phase === task && t.id !== 'product_design');
  const feature = plan.requirements.mustHaveFeatures[0]?.name || project.title;
  const suggestion = selectedTask?.title || ({
    coding: `Implement “${feature}” from the first user action to a verifiable result.`,
    debug: `Find the first failing step in “${feature}” and write a regression test.`,
    uiux: `Design ${plan.pages[0]?.name || 'the primary screen'} for ${plan.requirements.targetUsers.join(', ')}.`,
    architecture: `Choose the smallest architecture for ${plan.requirements.primaryGoal}.`,
  } as Partial<Record<Task, string>>)[task] || `Review the ${tasks[task]} requirements for ${project.title}.`;

  function show(next?: Draft) {
    setDraft(next);
    setOriginal(undefined);
    setCopied(false);
    setSaved(false);
  }

  function generate() {
    const outcome = goal.trim() || suggestion;
    show({
      category: task, targetTool: tool, title: `${tasks[task]}: ${outcome.slice(0, 90)}`,
      prompt: projectPrompt(project, plan, task, { goal: outcome, tool, constraints: constraints.trim(), format }),
    });
  }

  async function copy() {
    if (!draft) return;
    if (!await copyTextSafely(draft.prompt)) {
      setError('Copy is unavailable. Select the prompt text to copy it manually.');
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  }

  async function save() {
    if (!draft || !user?.uid || saving) return;
    setSaving(true);
    setError('');
    try {
      await recordGeneratedPrompt(user.uid, project.id, draft.prompt, draft.category, draft.targetTool, draft.title);
      setSaved(true);
      setLoadAttempt(value => value + 1);
    } catch (error) {
      setError(userFacingError(error, 'This prompt could not be saved. Please retry.'));
    } finally {
      setSaving(false);
    }
  }

  return <div className="min-w-0 w-full max-w-7xl mx-auto pt-4 pb-14 space-y-5">
    <header>
      <h2 className="flex items-center gap-2 text-xl font-bold tracking-tight text-ui-ink"><TerminalSquare className="size-5 text-ui-accent" /> Prompt Studio</h2>
      <p className="mt-1 text-sm text-ui-muted">Build a prompt from your blueprint instantly. You can refine the draft with Tavo AI before saving.</p>
    </header>
    {error && <div role="alert" className="rounded-xl border border-ui-warning/25 p-3 text-xs text-ui-warning">{error}{' '}
      <button className="underline" onClick={() => { setError(''); setLoadAttempt(value => value + 1); }}>Retry loading prompts</button>
    </div>}
    <div className="grid xl:grid-cols-[minmax(0,340px)_minmax(0,1fr)] gap-4">
      <fieldset disabled={saving} className="min-w-0 rounded-2xl border border-ui-line bg-ui-panel p-5 space-y-4 text-sm text-ui-body">
        <label className="block">Task type
          <select className={field} value={task} onChange={e => { setTask(e.target.value as Task); show(); }}>
            {Object.entries(tasks).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <label className="block">Target AI tool
          <select className={field} value={tool} onChange={e => { setTool(e.target.value); show(); }}>
            {tools.map(name => <option key={name}>{name}</option>)}
          </select>
        </label>
        <label className="block">Exact goal
          <textarea rows={3} className={field} value={goal} placeholder={suggestion} onChange={e => { setGoal(e.target.value); show(); }} />
        </label>
        <label className="block">Constraints
          <textarea rows={2} className={field} value={constraints} placeholder="Additional limits, files to preserve or edge cases" onChange={e => { setConstraints(e.target.value); show(); }} />
        </label>
        <label className="block">Required output format
          <input className={field} value={format} onChange={e => { setFormat(e.target.value); show(); }} />
        </label>
        <button onClick={generate} className="w-full px-4 py-3 rounded-xl bg-ui-solid text-sm font-semibold text-ui-on-solid flex justify-center items-center gap-2">
          <Sparkles size={16} /> Generate Prompt Contract
        </button>
        <details className="text-sm text-ui-muted">
          <summary>How to write and check a prompt</summary>
          <p className="mt-2">Name a user action, the expected result and one failure to handle. Check the planned routes and stack against your code, remove private values and ask for a reproducible test.</p>
        </details>
      </fieldset>
      <section className="min-w-0 rounded-2xl border border-ui-line bg-ui-panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-ui-ink [overflow-wrap:anywhere]">{draft?.title || 'Generated prompt'}</h3>
          {draft && <div className="flex flex-wrap gap-2">
            {original && <button className={button} disabled={saving} onClick={() => show(original)}>Restore original</button>}
            <button onClick={copy} className={button}>{copied ? <Check size={15} /> : <Copy size={15} />}{copied ? 'Copied' : 'Copy'}</button>
            <button onClick={save} disabled={!user || saving || saved} className={button}><Save size={15} />{saving ? 'Saving…' : saved ? 'Saved' : 'Save'}</button>
          </div>}
        </div>
        {draft ? <>
          <PromptRefiner draft={draft.prompt} disabled={saving} onApply={text => {
            setOriginal(original || draft);
            setDraft({ ...draft, prompt: text });
            setSaved(false);
            setCopied(false);
          }} />
          <pre className="mt-4 whitespace-pre-wrap [overflow-wrap:anywhere] text-sm leading-6 text-ui-body">{draft.prompt}</pre>
        </> : <div className="mt-5 space-y-4 text-sm text-ui-muted">
          <p className="text-ui-ink">{goal.trim() || suggestion}</p>
          <p>Your prompt will include the selected stack, user roles and acceptance checks for {project.title}.</p>
          <div className="flex gap-2 flex-wrap">{plan.decisions.filter(d => ['frontend', 'backend', 'database', 'authentication'].includes(d.category))
            .map(d => <span key={d.category} className="rounded-lg px-3 py-2 bg-ui-inset">{d.selected.name}</span>)}</div>
        </div>}
      </section>
    </div>
    <section className="rounded-2xl border border-ui-line bg-ui-panel p-5">
      <h2 className="text-sm font-bold text-ui-ink">Saved prompt contracts</h2>
      {historyLoading ? <p role="status" className="mt-3 text-sm text-ui-muted">Loading saved prompts…</p> :
        history.length ? <div className="grid md:grid-cols-2 gap-3 mt-4">{history.map(row =>
          <button key={row.id} disabled={saving} className={button + ' flex-col items-start text-left'} onClick={() => show(row)}>
            <strong className="[overflow-wrap:anywhere]">{row.title}</strong><span>{aiToolLabel(row.targetTool)} · {row.category}</span>
          </button>)}</div> : <p className="mt-3 text-sm text-ui-muted">Generate a prompt and choose Save to keep it here.</p>}
    </section>
    {!!project.blueprint.promptGenerator?.length && <section className="rounded-2xl border border-ui-line bg-ui-panel p-5">
      <h2 className="text-sm font-bold text-ui-ink">Blueprint prompt library</h2>
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3 mt-4">
        {project.blueprint.promptGenerator.map(item => {
          const linked = plan.tasks.find(t => 'prompt_' + t.id === item.id);
          return <button key={item.id} disabled={saving} className={button + ' flex-col items-start text-left'} onClick={() => show({
            title: item.title, category: item.category, targetTool: item.targetTool,
            prompt: linked ? guidedPrompt(project, plan, linked) : item.promptContent,
          })}>
            <strong>{linked?.title || (/^(Gemini|Ta[bv]o AI) Integration Prompt$/.test(item.title) ? aiToolLabel(item.title) : item.title)}</strong><span>{item.category} · {aiToolLabel(item.targetTool)}</span>
          </button>;
        })}
      </div>
    </section>}
  </div>;
}
