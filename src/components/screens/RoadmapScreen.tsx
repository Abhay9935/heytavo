import { userFacingError } from '../../utils/userFacingError';
import React, { useMemo, useState } from 'react';
import {
  MapPin,
  CheckCircle2,
  Circle,
  Clock,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Sparkles,
} from 'lucide-react';
import { Project, RoadmapPhase, RoadmapTask } from '../../types/blueprint';
import { useAuth } from '../../firebase/authContext';
import { recordActivity } from '../../utils/activityStore';
import { readRepositoryReport } from '../../utils/repositoryStorage';
import { qaStatusKey, readStatusMap } from '../../utils/projectIntelligence';

interface RoadmapScreenProps {
  project: Project;
  onUpdateProject: (updated: Project) => void | Promise<void>;
}

export const RoadmapScreen: React.FC<RoadmapScreenProps> = ({ project, onUpdateProject }) => {
  const { user } = useAuth();
  const [collapsedPhases, setCollapsedPhases] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const repositoryReport = readRepositoryReport(user?.uid,project.id);
  const qaState = user?.uid ? readStatusMap<'todo' | 'passed' | 'failed'>(qaStatusKey(user.uid, project.id)) : {};
  const existingTaskIds = useMemo(() => new Set(project.blueprint.roadmap.flatMap((phase) => phase.tasks.map((task) => task.id))), [project.blueprint.roadmap]);
  const adaptiveSuggestions = useMemo(() => {
    const suggestions: RoadmapTask[] = [];
    const findings = Array.isArray(repositoryReport?.findings) ? repositoryReport.findings : [];
    findings.filter((finding: any) => finding?.severity === 'Critical' || finding?.severity === 'High').slice(0, 3).forEach((finding: any, index: number) => {
      const id = `adaptive_repo_${String(finding.id || index).replace(/[^a-zA-Z0-9_-]/g, '_')}`;
      if (existingTaskIds.has(id)) return;
      suggestions.push({ id, title:`Fix ${finding.severity} repository issue: ${finding.title || 'finding'}`, description:finding.problem || finding.impact || 'Resolve the high-priority issue found by Repository Scanner.', estimatedHours:String(finding.effort || '').toLowerCase().includes('high')?4:2, completed:false, criticalBeginnerPitfall:'Fix the smallest verified cause first, then re-scan before doing unrelated refactors.', deliverable:finding.recommendation || 'The repository finding no longer appears in a fresh scan.', reason:finding.impact || 'High-priority repository evidence should be addressed before release.', difficulty:String(finding.effort || '').toLowerCase().includes('high')?'Hard':'Medium', dependencies:[], definitionOfDone:finding.recommendation || 'Fresh scan no longer reports the finding.', verificationMethod:'Run Repository Scanner again and confirm the finding is removed or severity is reduced.', relatedScreen:'repository_health', source:'Repository Scanner' });
    });
    Object.entries(qaState).filter(([,status])=>status==='failed').slice(0,3).forEach(([testId])=>{
      const test=project.blueprint.testing.find((item)=>item.id===testId); if(!test)return;
      const id=`adaptive_qa_${testId}`; if(existingTaskIds.has(id))return;
      suggestions.push({id,title:`Fix failed QA: ${test.title}`,description:`A recorded QA scenario is failing: ${test.title}.`,estimatedHours:2,completed:false,criticalBeginnerPitfall:'Do not mark this complete until you reproduce the original failure and observe the expected result.',deliverable:test.expectedResult,reason:'Recorded QA failure blocks reliable release.',difficulty:'Medium',dependencies:[],definitionOfDone:test.expectedResult,verificationMethod:'Re-run this QA scenario and record it as passed only after observing the expected result.',relatedScreen:'testing',source:'QA Failure'});
    });
    return suggestions;
  }, [repositoryReport, qaState, project.blueprint.testing, existingTaskIds]);

  const addAdaptiveTask = async (task: RoadmapTask) => {
    if (saving) return;
    setSaving(true); setSaveError('');
    try {
    const phaseId = 'adaptive_work';
    const current = project.blueprint.roadmap.find((phase) => phase.id === phaseId);
    const roadmap = current
      ? project.blueprint.roadmap.map((phase) => phase.id === phaseId ? { ...phase, estimatedHoursTotal: phase.estimatedHoursTotal + task.estimatedHours, tasks:[...phase.tasks,task] } : phase)
      : [...project.blueprint.roadmap, { id:phaseId, phaseNumber:Math.max(0,...project.blueprint.roadmap.map((phase)=>phase.phaseNumber))+1, phaseName:'Adaptive Project Work', summary:'Evidence-backed tasks explicitly accepted from repository or QA signals.', estimatedHoursTotal:task.estimatedHours, tasks:[task] }];
    await onUpdateProject({ ...project, blueprint:{...project.blueprint, roadmap} });
    if(user?.uid)recordActivity(user.uid,{type:'roadmap',title:'Adaptive task accepted',detail:`${task.source}: ${task.title}`,projectId:project.id,screen:'roadmap',severity:'warning'});
    } catch (error) { setSaveError(userFacingError(error, 'Could not save the roadmap. Please retry.')); }
    finally { setSaving(false); }
  };

  const togglePhase = (phaseId: string) => {
    setCollapsedPhases((prev) => ({ ...prev, [phaseId]: !prev[phaseId] }));
  };

  const handleToggleTask = async (phaseId: string, taskId: string) => {
    if (saving) return;
    setSaving(true); setSaveError('');
    try {
    const changedTask = project.blueprint.roadmap.find((phase) => phase.id === phaseId)?.tasks.find((task) => task.id === taskId);
    const nextCompleted = !changedTask?.completed;
    const updatedPhases = project.blueprint.roadmap.map((phase) => {
      if (phase.id !== phaseId) return phase;
      return {
        ...phase,
        tasks: phase.tasks.map((task) => {
          if (task.id !== taskId) return task;
          return { ...task, completed: !task.completed };
        }),
      };
    });

    const updatedProject: Project = {
      ...project,
      blueprint: {
        ...project.blueprint,
        roadmap: updatedPhases,
      },
    };

    await onUpdateProject(updatedProject);
    if (changedTask && user?.uid) {
      recordActivity(user.uid, {
        type:'roadmap',
        title: nextCompleted ? 'Roadmap task completed' : 'Roadmap task reopened',
        detail: changedTask.title,
        projectId: project.id,
        screen:'roadmap',
        severity: nextCompleted ? 'success' : 'info',
      });
    }
    } catch (error) { setSaveError(userFacingError(error, 'Could not save the roadmap. Please retry.')); }
    finally { setSaving(false); }
  };

  const allTasks = project.blueprint.roadmap.flatMap((p) => p.tasks);
  const totalTasks = allTasks.length;
  const completedCount = allTasks.filter((t) => t.completed).length;
  const progressPercent = totalTasks > 0 ? Math.round((completedCount / totalTasks) * 100) : 0;
  const totalHours = project.blueprint.roadmap.reduce((acc, p) => acc + p.estimatedHoursTotal, 0);
  const currentPhaseIndex = Math.max(0, project.blueprint.roadmap.findIndex((phase) => phase.tasks.some((task) => !task.completed)));

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {saveError && <p role="alert" className="rounded-xl border border-rose-400/20 p-3 text-xs text-rose-200">{saveError}</p>}
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-indigo-400">
            <MapPin className="w-4 h-4" />
            <span>Screen 11 of 14</span>
          </div>
          <h1 className="text-xl font-bold text-white tracking-tight mt-1">
            Development Milestone Roadmap
          </h1>
          <p className="text-xs text-slate-400">
            Step-by-step phased engineering tasks with deliverables, time estimates, and beginner pitfall traps.
          </p>
        </div>

        {/* Global Progress Metric Box */}
        <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg flex items-center gap-4 text-xs font-mono shrink-0">
          <div>
            <div className="text-[10px] text-slate-400">Total Progress</div>
            <div className="text-white font-bold">{completedCount}/{totalTasks} ({progressPercent}%)</div>
          </div>
          <div className="h-6 w-px bg-slate-800" />
          <div>
            <div className="text-[10px] text-slate-400">Est. Hours</div>
            <div className="text-indigo-400 font-bold">~{totalHours} hrs</div>
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-2 bg-slate-900 border border-slate-800 rounded-full overflow-hidden">
        <div
          className="h-full bg-indigo-500 rounded-full transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {adaptiveSuggestions.length > 0 && (
        <section className="rounded-3xl border border-amber-400/15 bg-amber-500/[.025] p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4"><div><div className="text-[10px] uppercase tracking-[.2em] text-amber-300">ADAPTIVE ROADMAP RECOMMENDATIONS</div><h2 className="text-sm font-bold text-white mt-1">New evidence suggests {adaptiveSuggestions.length} task{adaptiveSuggestions.length===1?'':'s'}</h2><p className="text-[10px] text-slate-500 mt-2 leading-5">These come from repository findings or recorded QA failures. Review them first; DevMentor will never insert them silently.</p></div><Sparkles className="w-5 h-5 text-amber-300"/></div>
          <div className="grid lg:grid-cols-2 gap-3 mt-4">{adaptiveSuggestions.map((task)=><article key={task.id} className="rounded-2xl border border-white/6 bg-black/20 p-4"><div className="flex items-center justify-between gap-2"><span className="text-[9px] uppercase text-amber-300">{task.source}</span><span className="text-[9px] text-slate-600">{task.difficulty} · ~{task.estimatedHours}h</span></div><h3 className="text-xs font-bold text-white mt-2">{task.title}</h3><p className="text-[10px] text-slate-500 mt-2 leading-5">{task.reason || task.description}</p><div className="text-[9px] text-slate-600 mt-3">Verify: {task.verificationMethod}</div><button disabled={saving} onClick={()=>addAdaptiveTask(task)} className="mt-3 px-3 py-2 rounded-xl border border-amber-400/15 bg-amber-500/7 text-[10px] text-amber-100">Add to Roadmap</button></article>)}</div>
        </section>
      )}

      <section className="glass-panel rounded-3xl p-5 sm:p-6 overflow-hidden relative">
        <div className="absolute -left-16 top-1/2 -translate-y-1/2 w-52 h-52 rounded-full bg-violet-600/10 blur-3xl" />
        <div className="relative z-10">
          <div className="flex items-center justify-between gap-3 mb-5">
            <div>
              <div className="text-[10px] uppercase tracking-[.22em] text-violet-300/70 font-mono">Spatial roadmap</div>
              <h2 className="text-sm font-bold text-white mt-1">Navigate the build path in depth</h2>
            </div>
            <span className="text-[10px] text-slate-600">Bright = done · Violet = current · Dim = upcoming</span>
          </div>
          <div className="relative grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div className="hidden lg:block absolute left-[8%] right-[8%] top-1/2 h-px bg-gradient-to-r from-emerald-400/20 via-violet-400/35 to-slate-700/20" />
            {project.blueprint.roadmap.map((phase, index) => {
              const done = phase.tasks.length > 0 && phase.tasks.every((task) => task.completed);
              const current = index === currentPhaseIndex && !done;
              const percent = phase.tasks.length ? Math.round((phase.tasks.filter((task) => task.completed).length / phase.tasks.length) * 100) : 0;
              return (
                <button key={phase.id} onClick={() => togglePhase(phase.id)} className={`relative z-10 rounded-2xl p-3 text-left border min-h-[108px] ${done ? 'bg-emerald-500/7 border-emerald-400/20 shadow-[0_0_24px_rgba(52,211,153,.06)]' : current ? 'bg-violet-500/12 border-violet-400/35 shadow-[0_0_32px_rgba(124,58,237,.12)]' : 'bg-black/10 border-white/5 opacity-70'}`}>
                  <div className="flex items-center justify-between">
                    <span className={`w-7 h-7 rounded-lg grid place-items-center font-mono text-[10px] font-bold border ${done ? 'text-emerald-200 border-emerald-400/25 bg-emerald-500/10' : current ? 'text-violet-100 border-violet-400/30 bg-violet-500/15' : 'text-slate-500 border-white/5 bg-white/[.02]'}`}>P{phase.phaseNumber}</span>
                    <span className="text-[9px] font-mono text-slate-600">{percent}%</span>
                  </div>
                  <div className={`mt-3 text-[11px] font-semibold leading-snug ${done ? 'text-emerald-100' : current ? 'text-violet-100' : 'text-slate-400'}`}>{phase.phaseName}</div>
                  {current && <div className="mt-2 text-[9px] uppercase tracking-wider text-violet-300 animate-pulse">Current phase</div>}
                  {done && <div className="mt-2 text-[9px] uppercase tracking-wider text-emerald-300">Completed</div>}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Phases Accordions */}
      <div className="space-y-4">
        {project.blueprint.roadmap.map((phase) => {
          const isCollapsed = !!collapsedPhases[phase.id];
          const phaseCompleted = phase.tasks.filter((t) => t.completed).length;
          const phasePercent = phase.tasks.length > 0 ? Math.round((phaseCompleted / phase.tasks.length) * 100) : 0;

          return (
            <div
              key={phase.id}
              className="spatial-card rounded-2xl overflow-hidden transition-all"
            >
              {/* Phase Header */}
              <div
                onClick={() => togglePhase(phase.id)}
                className="p-4 sm:p-5 bg-slate-950/60 border-b border-slate-800/80 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-950 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-7 h-7 rounded-md bg-indigo-950 border border-indigo-800/80 flex items-center justify-center text-indigo-400 font-mono text-xs font-bold shrink-0">
                    P{phase.phaseNumber}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-bold text-white truncate">
                        {phase.phaseName}
                      </h2>
                      <span className="text-[11px] font-mono text-slate-400">
                        (~{phase.estimatedHoursTotal} hrs)
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 truncate mt-0.5">
                      {phase.summary}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="hidden sm:flex items-center gap-2 text-xs font-mono text-slate-400">
                    <span>{phaseCompleted}/{phase.tasks.length} tasks</span>
                    <span className="text-slate-300 font-semibold">{phasePercent}%</span>
                  </div>
                  {isCollapsed ? (
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  ) : (
                    <ChevronUp className="w-4 h-4 text-slate-400" />
                  )}
                </div>
              </div>

              {/* Tasks List */}
              {!isCollapsed && (
                <div className="p-4 sm:p-5 space-y-3 bg-slate-900/40">
                  {phase.tasks.map((task) => (
                    <div
                      key={task.id}
                      className={`p-3.5 rounded-lg border transition-all ${
                        task.completed
                          ? 'bg-slate-950/40 border-slate-800/50 opacity-80'
                          : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          disabled={saving} onClick={() => handleToggleTask(phase.id, task.id)}
                          className="mt-0.5 text-indigo-400 hover:text-indigo-300 transition-colors shrink-0"
                          aria-label={`Mark ${task.title} as ${task.completed ? 'incomplete' : 'completed'}`}
                        >
                          {task.completed ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 fill-emerald-950" />
                          ) : (
                            <Circle className="w-4 h-4 text-slate-500 hover:text-slate-300" />
                          )}
                        </button>

                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                            <span
                              className={`text-xs font-bold ${
                                task.completed
                                  ? 'text-slate-400 line-through'
                                  : 'text-white'
                              }`}
                            >
                              {task.title}
                            </span>
                            <span className="text-[11px] font-mono text-slate-500 shrink-0">
                              {task.estimatedHours}h estimated
                            </span>
                          </div>

                          <p className="text-xs text-slate-400 leading-relaxed">
                            {task.description}
                          </p>

                          <div className="pt-1 flex flex-col sm:flex-row sm:items-center gap-2 text-[11px]">
                            <div className="text-slate-300 font-mono">
                              <strong className="text-slate-400">Deliverable:</strong> {task.deliverable}
                            </div>
                          </div>

                          {/* Critical Beginner Pitfall Alert */}
                          {task.criticalBeginnerPitfall && (
                            <div className="mt-2 p-2 bg-amber-950/20 border border-amber-900/40 rounded flex items-start gap-2 text-[11px] text-amber-300">
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                              <span>
                                <strong>Beginner Trap:</strong> {task.criticalBeginnerPitfall}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
