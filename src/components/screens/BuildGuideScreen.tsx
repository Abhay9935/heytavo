import { aiToolLabel } from '../../project/aiToolLabel';
import { ProjectPlaybook, type UpdateProject } from '../playbook/ProjectPlaybook';
import { storage } from '../../utils/browserStorage';
import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Code2,
  Copy,
  Database,
  KeyRound,
  Layers3,
  ListChecks,
  MapPin,
  Network,
  Rocket,
  ShieldCheck,
  Sparkles,
  TerminalSquare,
  Wrench,
} from 'lucide-react';
import type { BuildGuidancePhaseId, BuildGuidanceStep, BuildGuidanceStatus, Project, ScreenId } from '../../types/blueprint';
import { generateBuildGuidance, phaseScreen } from '../../utils/buildGuidance';
import { copyTextSafely } from '../../utils/copyText';

interface Props {
  project: Project;
  onNavigate: (screen: ScreenId) => void;
  onUpdateProject?: UpdateProject;
}

const phaseIcons: Partial<Record<BuildGuidancePhaseId, React.ComponentType<{ className?: string }>>> = {
  overview: Sparkles,
  setup: TerminalSquare,
  frontend: Layers3,
  backend: Network,
  database: Database,
  authentication: KeyRound,
  integration: Code2,
  ai: Sparkles,
  testing: ClipboardCheck,
  security: ShieldCheck,
  deployment: Rocket,
  debugging: Wrench,
};

const statusLabel: Record<BuildGuidanceStatus, string> = {
  not_started: 'NOT STARTED',
  ready: 'READY',
  in_progress: 'IN PROGRESS',
  implemented: 'IMPLEMENTED',
  needs_verification: 'NEEDS VERIFICATION',
  verified: 'VERIFIED',
  blocked: 'BLOCKED',
};

const statusClass: Record<BuildGuidanceStatus, string> = {
  not_started: 'border-ui-line bg-white/[.02] text-ui-muted',
  ready: 'border-ui-accent/25 bg-ui-accent-tint text-ui-accent-secondary',
  in_progress: 'border-ui-accent/25 bg-ui-accent-tint text-ui-accent',
  implemented: 'border-ui-accent/25 bg-ui-accent-tint text-ui-accent',
  needs_verification: 'border-ui-warning/25 bg-ui-warning-tint text-ui-warning',
  verified: 'border-ui-success/25 bg-ui-success-tint text-ui-success',
  blocked: 'border-ui-danger/25 bg-ui-danger-tint text-ui-danger',
};

const LegacyBuildGuide: React.FC<Props> = ({ project, onNavigate }) => {
  const guidance = useMemo(() => project.blueprint.buildGuidance || generateBuildGuidance(project), [project]);
  const visiblePhases = useMemo(() => guidance.phases.filter((phase) => phase.steps.length > 0), [guidance.phases]);
  const [activePhase, setActivePhase] = useState<BuildGuidancePhaseId>(visiblePhases[0]?.id || 'overview');
  const [openPrompts, setOpenPrompts] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState('');
  const [copyFailedId, setCopyFailedId] = useState('');
  const phase = visiblePhases.find((item) => item.id === activePhase) || visiblePhases[0];
  const roadmapMap = useMemo(() => new Map(project.blueprint.roadmap.flatMap((roadmapPhase) => roadmapPhase.tasks.map((task) => [task.id, task] as const))), [project.blueprint.roadmap]);
  const allSteps = visiblePhases.flatMap((item) => item.steps);
  const linkedSteps = allSteps.filter((step) => step.roadmapTaskId).length;
  const userMarkedComplete = allSteps.filter((step) => step.roadmapTaskId && roadmapMap.get(step.roadmapTaskId)?.completed).length;

  const effectiveStatus = (step: BuildGuidanceStep): BuildGuidanceStatus => {
    if (step.roadmapTaskId && roadmapMap.get(step.roadmapTaskId)?.completed) return 'needs_verification';
    return step.status;
  };

  const copyPrompt = async (step: BuildGuidanceStep) => {
    setCopyFailedId('');
    const copied = await copyTextSafely(step.prompt);
    if (!copied) {
      const promptNode = document.getElementById(`build-prompt-${step.id}`);
      if (promptNode) {
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(promptNode);
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
      setCopyFailedId(step.id);
      return;
    }
    setCopiedId(step.id);
    window.setTimeout(() => setCopiedId(''), 1400);
  };

  const sendToMentor = (step: BuildGuidanceStep) => {
    const prompt = `Guide me through this Build With HeyTavo step for ${project.title}: ${step.title}. Explain WHAT, WHY, WHERE and HOW one step at a time. My expected result is: ${step.expectedResult.join(' | ')}. Do not claim it is complete until I verify it.`;
    try {
      storage.setItem(`devmentor_copilot_prefill:${project.ownerId || 'anonymous'}:${project.id}`, prompt);
    } catch {}
    onNavigate('ai_copilot');
  };

  return (
    <div className="max-w-7xl mx-auto pb-16 space-y-5 min-w-0">
      <header className="rounded-[32px] border border-ui-accent/25 ui-page-banner p-6 sm:p-8 overflow-hidden">
        <div className="grid lg:grid-cols-[1fr_auto] gap-6 items-end">
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-[.24em] text-ui-accent-secondary">BUILD WITH HeyTavo · PROJECT EXECUTION SYSTEM</div>
            <h2 className="text-3xl sm:text-4xl font-bold text-ui-ink mt-2 break-words">From blueprint to a working {project.title}.</h2>
            <p className="text-xs sm:text-sm text-ui-muted mt-3 leading-6 max-w-3xl">Every step tells you what to build, why it matters, where to work, how to do it, which AI/tool helps, what prompt to use, what result to expect, how to verify it, and what to do when it fails.</p>
          </div>
          <div className="grid grid-cols-3 gap-2 min-w-0 lg:min-w-[330px]">
            <Metric value={allSteps.length} label="guided steps" />
            <Metric value={linkedSteps} label="roadmap links" />
            <Metric value={userMarkedComplete} label="need verify" />
          </div>
        </div>
        <div className="mt-5 flex flex-wrap gap-2 text-[9px] text-ui-muted">
          <span className="px-2.5 py-1 rounded-lg border border-ui-accent/25 bg-ui-accent-tint">Generated from this project's blueprint</span>
          <span className="px-2.5 py-1 rounded-lg border border-ui-warning/25 bg-ui-warning-tint">Roadmap complete ≠ verified</span>
          <span className="px-2.5 py-1 rounded-lg border border-ui-line">Suggested files are labeled</span>
        </div>
      </header>

      {project.blueprint.geminiData?.discovery?.generation === 'local-fallback' && <div role="status" className="rounded-2xl border border-ui-warning/25 bg-ui-warning-tint p-4 text-xs text-ui-warning flex items-start gap-3"><AlertTriangle className="w-4 h-4 shrink-0 mt-0.5"/><div><strong>Blueprint created from your discovery using local generation</strong><p className="mt-1 text-ui-warning leading-6">Live AI enrichment was unavailable. Your requirements, proposed data model, tool decisions and build prompts are saved. Review the proposed contracts before implementation; this does not claim the application is already built or production-ready.</p></div></div>}
      <section className="grid xl:grid-cols-[1.15fr_.85fr] gap-4">
        <article className="rounded-3xl border border-ui-accent/25 bg-cyan-500/[.025] p-5 sm:p-6 min-w-0">
          <div className="flex items-center gap-2 text-[10px] uppercase tracking-[.2em] text-ui-accent-secondary"><Sparkles className="w-4 h-4" /> BUILD THIS FIRST</div>
          <h2 className="text-xl sm:text-2xl font-bold text-ui-ink mt-3">{guidance.firstVerticalSlice.title}</h2>
          <p className="text-xs text-ui-muted mt-2 leading-6">{guidance.firstVerticalSlice.why}</p>
          <div className="mt-5 flex flex-col md:flex-row md:items-center gap-2 min-w-0">
            {guidance.firstVerticalSlice.flow.map((item, index) => <React.Fragment key={`${item}-${index}`}><div className="flex-1 min-w-0 rounded-2xl border border-ui-accent/25 bg-ui-inset px-3 py-3 text-[10px] text-ui-accent-secondary break-words">{item}</div>{index < guidance.firstVerticalSlice.flow.length - 1 && <ArrowRight className="w-3.5 h-3.5 text-ui-muted shrink-0 rotate-90 md:rotate-0" />}</React.Fragment>)}
          </div>
          <div className="mt-5 grid sm:grid-cols-2 gap-2">{guidance.firstVerticalSlice.verification.map((item) => <div key={item} className="rounded-xl border border-ui-line bg-ui-inset p-3 text-[10px] text-ui-muted flex gap-2"><Check className="w-3.5 h-3.5 text-ui-success shrink-0" />{item}</div>)}</div>
        </article>

        <article className="rounded-3xl border border-ui-accent/25 bg-violet-500/[.025] p-5 sm:p-6 min-w-0">
          <div className="text-[10px] uppercase tracking-[.2em] text-ui-accent">RECOMMENDED BUILD ORDER</div>
          <div className="mt-4 space-y-2">{guidance.buildOrder.map((item, index) => <div key={item} className="flex items-center gap-3 rounded-xl border border-ui-line bg-ui-inset p-3"><span className="w-7 h-7 rounded-lg bg-ui-accent-tint border border-ui-accent/25 grid place-items-center text-[9px] font-mono text-ui-accent shrink-0">{String(index + 1).padStart(2, '0')}</span><span className="text-[10px] text-ui-body">{item}</span></div>)}</div>
        </article>
      </section>

      <section className="rounded-3xl border border-ui-line bg-ui-inset p-5 sm:p-6 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div><div className="text-[10px] uppercase tracking-[.2em] text-ui-muted">ENVIRONMENT VARIABLES</div><h2 className="text-sm font-bold text-ui-ink mt-1">Names only. Secret values never belong in generated prompts.</h2></div>
          <button onClick={() => onNavigate('security')} className="text-[10px] text-ui-accent border border-ui-accent/25 rounded-xl px-3 py-2">Open Security Controls</button>
        </div>
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3 mt-4">{guidance.environmentVariables.map((item) => <div key={item.name} className={`rounded-2xl border p-4 min-w-0 ${item.scope === 'server_secret' ? 'border-ui-danger/25 bg-rose-500/[.025]' : 'border-ui-accent/25 bg-cyan-500/[.02]'}`}><div className={`text-[9px] uppercase ${item.scope === 'server_secret' ? 'text-ui-danger' : 'text-ui-accent-secondary'}`}>{item.scope === 'server_secret' ? 'SERVER SECRET' : 'BROWSER-SAFE CONFIG'}</div><code className="block text-[11px] text-ui-ink mt-2 break-all">{item.name}=</code><p className="text-[9px] text-ui-muted mt-2 leading-5">{item.purpose}</p></div>)}</div>
      </section>

      <section className="px-1">
        <div className="text-[10px] uppercase tracking-[.22em] text-ui-accent">PROJECT PROMPTS</div>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mt-1">
          <h2 className="text-xl font-bold text-ui-ink">Choose a build phase, then copy the exact prompt for this project.</h2>
          <span className="text-[9px] text-ui-muted">Setup · Frontend · Backend · Database · Auth · AI · Testing · Security · Deploy · Debug</span>
        </div>
      </section>

      <nav className="flex gap-2 overflow-x-auto pb-2 snap-x" aria-label="Project prompt and build guidance phases">
        {visiblePhases.map((item) => {
          const Icon = phaseIcons[item.id] || ListChecks;
          return <button key={item.id} onClick={() => setActivePhase(item.id)} className={`snap-start shrink-0 min-w-[150px] rounded-2xl border p-3 text-left ${activePhase === item.id ? 'border-ui-accent/25 bg-ui-accent-tint shadow-[0_0_30px_rgba(124,58,237,.08)]' : 'border-ui-line bg-ui-inset'}`}><div className="flex items-center justify-between gap-3"><Icon className={`w-4 h-4 ${activePhase === item.id ? 'text-ui-accent' : 'text-ui-muted'}`} /><span className="text-[9px] text-ui-muted">{item.steps.length}</span></div><div className="text-[10px] font-semibold text-ui-ink mt-2 whitespace-nowrap">{item.title.replace(/^\d+\s*\/\s*/, '')}</div></button>;
        })}
      </nav>

      {phase && <section className="space-y-4 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 px-1">
          <div><div className="text-[10px] uppercase tracking-[.2em] text-ui-accent">{phase.title}</div><h2 className="text-2xl font-bold text-ui-ink mt-1">{phase.summary}</h2></div>
          <button onClick={() => onNavigate(phaseScreen(phase.id))} className="shrink-0 px-3 py-2.5 rounded-xl border border-ui-line bg-ui-inset text-[10px] text-ui-body">Open related workspace →</button>
        </div>

        {phase.steps.map((step, index) => {
          const status = effectiveStatus(step);
          const promptOpen = Boolean(openPrompts[step.id]);
          const copied = copiedId === step.id;
          return <article key={step.id} className="rounded-[28px] border border-ui-line bg-ui-panel overflow-hidden min-w-0">
            <div className="p-5 sm:p-6 border-b border-ui-line bg-[linear-gradient(135deg,rgba(124,58,237,.045),transparent_42%)]">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="min-w-0"><div className="text-[9px] uppercase tracking-[.18em] text-ui-muted">STEP {String(index + 1).padStart(2, '0')}</div><h3 className="text-lg sm:text-xl font-bold text-ui-ink mt-1 break-words">{step.title}</h3></div>
                <div className="flex flex-wrap gap-2"><span className={`px-2.5 py-1 rounded-lg border text-[9px] font-semibold ${statusClass[status]}`}>{statusLabel[status]}</span>{step.roadmapTaskId && <span className="px-2.5 py-1 rounded-lg border border-ui-accent/25 text-[9px] text-ui-accent">ROADMAP LINKED</span>}</div>
              </div>
              <div className="grid lg:grid-cols-2 gap-3 mt-5"><Info title="WHAT" value={step.what} /><Info title="WHY" value={step.why} /></div>
            </div>

            <div className="p-5 sm:p-6 space-y-5 min-w-0">
              <div className="grid xl:grid-cols-[.8fr_1.2fr] gap-4">
                <section className="rounded-2xl border border-ui-line bg-ui-inset p-4 min-w-0"><Label icon={MapPin} text="WHERE"/><div className="space-y-2 mt-3">{step.where.map((item) => <div key={item} className="text-[10px] text-ui-muted break-words">• {aiToolLabel(item)}</div>)}</div>{step.suggestedPaths && <div className="mt-3 text-[9px] text-ui-warning">Suggested paths are planning guidance until repository evidence confirms them.</div>}</section>
                <section className="rounded-2xl border border-ui-line bg-ui-inset p-4 min-w-0"><Label icon={ListChecks} text="HOW"/><ol className="space-y-2 mt-3">{step.how.map((item, howIndex) => <li key={`${item}-${howIndex}`} className="flex gap-2 text-[10px] text-ui-muted leading-5"><span className="text-ui-accent font-mono shrink-0">{howIndex + 1}.</span><span>{item}</span></li>)}</ol></section>
              </div>

              <section className="rounded-2xl border border-ui-accent/25 bg-cyan-500/[.025] p-4 sm:p-5 min-w-0">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4"><div className="min-w-0"><div className="text-[9px] uppercase tracking-[.18em] text-ui-accent-secondary">RECOMMENDED TOOL</div><div className="flex flex-wrap items-center gap-2 mt-1"><div className="text-sm font-bold text-ui-ink">{aiToolLabel(step.recommendedTool.name)}</div><span className="px-2 py-0.5 rounded-md border border-ui-accent/25 bg-ui-accent-tint text-[8px] uppercase text-ui-accent-secondary">{step.recommendedTool.difficulty}</span></div><div className="text-[10px] text-ui-accent-secondary mt-1">Best for: {step.recommendedTool.bestFor}</div></div><button onClick={() => onNavigate('ai_tools')} className="shrink-0 px-3 py-2 rounded-xl border border-ui-accent/25 text-[10px] text-ui-accent-secondary">Open Tool</button></div>
                <p className="text-[10px] text-ui-muted leading-5 mt-3">{step.recommendedTool.reason}</p>
                <div className="grid md:grid-cols-3 gap-2 mt-4"><Small title="WHERE TO USE" items={[step.recommendedTool.whereToUse]} /><Small title="INPUT REQUIRED" items={step.recommendedTool.inputRequired} /><Small title="EXPECTED OUTPUT" items={step.recommendedTool.expectedOutput} /></div>
                {step.recommendedTool.alternative && <div className="text-[9px] text-ui-muted mt-3">Alternative: {aiToolLabel(step.recommendedTool.alternative)}</div>}
                {step.recommendedTool.pricingNote && <div className="text-[9px] text-ui-muted mt-1">{step.recommendedTool.pricingNote}</div>}
              </section>

              <section className="rounded-2xl border border-ui-accent/25 bg-ui-inset overflow-hidden min-w-0">
                <button onClick={() => setOpenPrompts((prev) => ({ ...prev, [step.id]: !prev[step.id] }))} className="w-full p-4 flex items-center justify-between gap-3 text-left"><div><div className="text-[9px] uppercase tracking-[.18em] text-ui-accent">PROJECT-AWARE PROMPT</div><div className="text-xs font-semibold text-ui-ink mt-1">Copy this into the recommended AI tool</div></div>{promptOpen ? <ChevronUp className="w-4 h-4 text-ui-muted" /> : <ChevronDown className="w-4 h-4 text-ui-muted" />}</button>
                {promptOpen && <div className="border-t border-ui-line p-4 min-w-0"><pre id={`build-prompt-${step.id}`} className="whitespace-pre-wrap break-words text-[10px] sm:text-xs leading-6 text-ui-body max-h-[480px] overflow-auto font-mono select-text">{step.prompt}</pre><div className="flex flex-wrap gap-2 mt-4"><button onClick={() => copyPrompt(step)} className="px-3 py-2 rounded-xl bg-ui-solid text-[10px] font-semibold text-ui-on-solid flex items-center gap-2">{copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}{copied ? 'Copied' : 'Copy Prompt'}</button><button onClick={() => sendToMentor(step)} className="px-3 py-2 rounded-xl border border-ui-accent/25 text-[10px] text-ui-accent flex items-center gap-2"><Sparkles className="w-3.5 h-3.5" /> Ask Tabo AI</button>{step.relatedScreen && <button onClick={() => onNavigate(step.relatedScreen!)} className="px-3 py-2 rounded-xl border border-ui-line text-[10px] text-ui-body">Open workspace</button>}{step.roadmapTaskId && <button onClick={() => onNavigate('roadmap')} className="px-3 py-2 rounded-xl border border-ui-accent/25 text-[10px] text-ui-accent">Open linked Roadmap task</button>}</div>{copyFailedId===step.id&&<div role="status" className="mt-3 rounded-xl border border-ui-warning/25 bg-amber-500/[.04] px-3 py-2 text-[9px] leading-5 text-ui-warning">Automatic clipboard access is blocked on this HTTP/LAN browser. HeyTavo selected the complete prompt for you—press ⌘C (Mac) or Ctrl+C (Windows/Linux) now.</div>}</div>}
              </section>

              <div className="grid lg:grid-cols-3 gap-3">
                <Checklist title="EXPECTED RESULT" items={step.expectedResult} accent="emerald" />
                <Checklist title="AFTER AI GENERATES IT" items={step.afterAiGeneratesIt} accent="cyan" />
                <Checklist title="VERIFY" items={step.verification} accent="violet" />
              </div>

              <section className="rounded-2xl border border-ui-warning/25 bg-amber-500/[.02] p-4"><div className="flex items-center gap-2 text-[10px] font-bold text-ui-ink"><AlertTriangle className="w-4 h-4 text-ui-warning"/> IF THIS FAILS</div><div className="grid md:grid-cols-2 gap-2 mt-3">{step.troubleshooting.map((item) => <div key={`${item.problem}-${item.fix}`} className="rounded-xl border border-ui-line bg-ui-inset p-3"><div className="text-[10px] font-semibold text-ui-warning">{item.problem}</div><div className="text-[10px] text-ui-muted mt-1 leading-5">{item.fix}</div></div>)}</div></section>
            </div>
          </article>;
        })}
        <section className="rounded-3xl border border-ui-success/25 bg-emerald-500/[.025] p-5 sm:p-6">
          <div className="text-[9px] uppercase tracking-[.18em] text-ui-success">PHASE CHECKPOINT</div>
          <div className="text-sm font-bold text-ui-ink mt-1">Do not continue only because code was generated.</div>
          <div className="grid sm:grid-cols-3 gap-2 mt-4">
            {['Run every VERIFY item for this phase.', 'Resolve BLOCKED or failed evidence before expanding scope.', 'PASS → continue. FAIL → use IF THIS FAILS or ask Tabo AI with the exact error.'].map((item) => <div key={item} className="rounded-xl border border-ui-line bg-ui-inset p-3 text-[9px] leading-5 text-ui-muted flex gap-2"><Check className="w-3 h-3 text-ui-success mt-1 shrink-0" />{item}</div>)}
          </div>
        </section>
      </section>}
    </div>
  );
};

const Metric = ({ value, label }: { value: string | number; label: string }) => <div className="rounded-2xl border border-ui-line bg-ui-inset p-3 text-center min-w-0"><div className="text-xl font-bold text-ui-ink">{value}</div><div className="text-[8px] uppercase text-ui-muted mt-1">{label}</div></div>;
const Info = ({ title, value }: { title: string; value: string }) => <div className="rounded-2xl border border-ui-line bg-ui-inset p-4 min-w-0"><div className="text-[9px] uppercase text-ui-accent">{title}</div><p className="text-[10px] text-ui-muted mt-2 leading-5 break-words">{value}</p></div>;
const Label = ({ icon: Icon, text }: { icon: React.ComponentType<{ className?: string }>; text: string }) => <div className="flex items-center gap-2 text-[9px] uppercase tracking-[.16em] text-ui-muted"><Icon className="w-3.5 h-3.5 text-ui-accent-secondary" />{text}</div>;
const Small = ({ title, items }: { title: string; items: string[] }) => <div className="rounded-xl border border-ui-line bg-ui-inset p-3 min-w-0"><div className="text-[8px] uppercase text-ui-muted">{title}</div><div className="mt-2 space-y-1">{items.slice(0, 5).map((item) => <div key={item} className="text-[9px] text-ui-muted break-words">• {item}</div>)}</div></div>;
const Checklist = ({ title, items, accent }: { title: string; items: string[]; accent: 'emerald' | 'cyan' | 'violet' }) => {
  const color = accent === 'emerald' ? 'text-ui-success border-ui-success/25 bg-emerald-500/[.02]' : accent === 'cyan' ? 'text-ui-accent-secondary border-ui-accent/25 bg-cyan-500/[.02]' : 'text-ui-accent border-ui-accent/25 bg-violet-500/[.02]';
  return <section className={`rounded-2xl border p-4 ${color}`}><div className="text-[9px] font-semibold">{title}</div><div className="space-y-2 mt-3">{items.map((item) => <div key={item} className="flex gap-2 text-[9px] text-ui-muted leading-5"><Check className="w-3 h-3 mt-1 shrink-0"/><span>{item}</span></div>)}</div></section>;
};

export const BuildGuideScreen: React.FC<Props> = (props) => props.project.blueprint.productPlan ? <ProjectPlaybook {...props}/> : <><ProjectPlaybook {...props}/><details className="mt-6"><summary className="cursor-pointer text-sm text-ui-body">Original saved build guidance</summary><LegacyBuildGuide {...props}/></details></>;
