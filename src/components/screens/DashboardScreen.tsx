import {LearningContinuation} from '../learning/LearningContinuation';
import { ProductDashboard } from '../playbook/ProductDashboard';
import React, { useEffect, useMemo, useState } from 'react';
import { Activity, AlertTriangle, ArrowRight, BellRing, BookOpen, CheckCircle2, Clock3, Code2, FolderKanban, ListChecks, ShieldCheck, Sparkles } from 'lucide-react';
import type { Project, ScreenId } from '../../types/blueprint';
import { DevMentorLogoIcon } from '../brand/DevMentorLogo';
import { useDeveloperActivity } from '../../hooks/useDeveloperActivity';
import { readActivities, type DevMentorActivity } from '../../utils/activityStore';
import { deriveNextAction, deriveNotifications } from '../../utils/projectIntelligence';

interface DashboardScreenProps {
  project: Project;
  onNavigate: (screen: ScreenId) => void;
}

const activityIcon = (type: DevMentorActivity['type']) => type === 'qa' ? ListChecks : type === 'repository' || type === 'security' ? ShieldCheck : type === 'learning' ? BookOpen : type === 'practice' ? Code2 : type === 'ai' ? DevMentorLogoIcon : Activity;

const ActivityDashboard: React.FC<DashboardScreenProps> = ({ project, onNavigate }) => {
  const developer = useDeveloperActivity([project]);
  const [activityVersion, setActivityVersion] = useState(0);

  useEffect(() => {
    const refresh = () => setActivityVersion((value) => value + 1);
    window.addEventListener('devmentor-activity-changed', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('devmentor-activity-changed', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const activities = useMemo(() => readActivities(developer.user?.uid, project.id, 20), [developer.user?.uid, project.id, activityVersion]);
  const nextAction = useMemo(() => deriveNextAction({
    project,
    userId: developer.user?.uid,
    repositoryReport: developer.repositoryReport,
    courseProgress: developer.courseProgress,
    practiceProgress: developer.practiceProgress,
  }), [project, developer.user?.uid, developer.repositoryReport, developer.courseProgress, developer.practiceProgress, activityVersion]);
  const notifications = useMemo(() => deriveNotifications({ project, userId: developer.user?.uid, repositoryReport: developer.repositoryReport }), [project, developer.user?.uid, developer.repositoryReport, activityVersion]);

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  }, []);
  const firstName = developer.user?.displayName?.split(' ')[0] || 'developer';
  const today = new Date().toDateString();
  const todayActivities = activities.filter((item) => new Date(item.createdAt).toDateString() === today);
  const roadmapTasks = project.blueprint.roadmap.flatMap((phase) => phase.tasks);
  const roadmapDone = roadmapTasks.filter((task) => task.completed).length;
  const recent = activities[0];

  return (
    <div className="max-w-7xl mx-auto pb-14 space-y-5">
      <header className="rounded-[30px] border border-cyan-400/12 bg-[radial-gradient(circle_at_12%_15%,rgba(34,211,238,.12),transparent_32%),linear-gradient(135deg,rgba(2,6,23,.96),rgba(15,23,42,.88))] p-6 sm:p-8">
        <div className="grid lg:grid-cols-[1fr_auto] gap-6 items-end">
          <div><div className="text-[10px] uppercase tracking-[.25em] text-cyan-300">TODAY · DYNAMIC COMMAND CENTER</div><h1 className="text-3xl sm:text-4xl font-bold text-white mt-2">{greeting}, {firstName}.</h1><p className="text-xs text-slate-400 mt-3 max-w-2xl leading-6">This dashboard reacts to recorded learning, practice, roadmap, QA, repository and project activity. Detailed architecture and execution data stay in their specialist workspaces.</p></div>
          <div className="rounded-2xl border border-white/6 bg-black/20 px-5 py-4 min-w-[220px]"><div className="text-[9px] uppercase text-slate-600">Active project</div><div className="text-sm font-bold text-white mt-2 truncate max-w-[240px]">{project.title}</div><button onClick={() => onNavigate('projects')} className="text-[10px] text-cyan-300 mt-2 flex items-center gap-1">Switch project <ArrowRight className="w-3 h-3"/></button></div>
        </div>
      </header>

      <section className="rounded-[28px] border border-violet-400/18 bg-[radial-gradient(circle_at_90%_10%,rgba(124,58,237,.14),transparent_32%),rgba(8,10,24,.82)] p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
          <div className="max-w-3xl"><div className="flex items-center gap-2 text-[10px] uppercase tracking-[.2em] text-violet-300"><Sparkles className="w-4 h-4"/> What should I do now?</div><h2 className="text-2xl font-bold text-white mt-3">{nextAction.title}</h2><p className="text-xs text-slate-400 mt-3 leading-6">{nextAction.why}</p><div className="flex flex-wrap gap-2 mt-4 text-[9px]"><span className="px-2.5 py-1 rounded-lg border border-violet-400/15 text-violet-200">{nextAction.source}</span><span className="px-2.5 py-1 rounded-lg border border-white/6 text-slate-400">{nextAction.difficulty}</span><span className="px-2.5 py-1 rounded-lg border border-white/6 text-slate-400">{nextAction.effort}</span></div></div>
          <button onClick={() => onNavigate(nextAction.screen)} className="shrink-0 px-4 py-3 rounded-xl bg-violet-600 text-xs font-semibold text-white flex items-center gap-2">Start this task <ArrowRight className="w-4 h-4"/></button>
        </div>
        <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-3 mt-5"><Info label="Where" value={nextAction.where}/><Info label="Prerequisite" value={nextAction.prerequisites[0] || 'None required'}/><Info label="Definition of done" value={nextAction.definitionOfDone}/><Info label="How to verify" value={nextAction.verify}/></div>
      </section>

      <div className="grid xl:grid-cols-[.8fr_1.2fr] gap-4">
        <section className="rounded-3xl border border-white/6 bg-black/15 p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-white"><Clock3 className="w-4 h-4 text-cyan-300"/> Continue where you left off</div>
          {recent ? <div className="mt-4 rounded-2xl border border-white/6 bg-slate-950/60 p-4"><div className="flex items-start gap-3">{React.createElement(activityIcon(recent.type), { className:'w-4 h-4 text-cyan-300 mt-0.5' })}<div><div className="text-xs font-semibold text-white">{recent.title}</div>{recent.detail&&<p className="text-[10px] text-slate-500 mt-2 leading-5">{recent.detail}</p>}<div className="text-[9px] text-slate-700 mt-2">{new Date(recent.createdAt).toLocaleString()}</div>{recent.screen&&<button onClick={() => onNavigate(recent.screen!)} className="text-[10px] text-cyan-300 mt-3">Continue →</button>}</div></div></div> : <Empty text="No meaningful project activity has been recorded yet. Complete a roadmap task, run QA, scan a repository or use Mentor AI to start the timeline."/>}
        </section>

        <section className="rounded-3xl border border-white/6 bg-black/15 p-5">
          <div className="flex items-center justify-between gap-3"><div className="flex items-center gap-2 text-sm font-bold text-white"><Activity className="w-4 h-4 text-emerald-300"/> Today</div><span className="text-[9px] text-slate-600">real recorded evidence</span></div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">{[[developer.stats.completedLessons,'Lessons'],[developer.stats.attemptedProblems,'Practice'],[roadmapDone,'Roadmap done'],[todayActivities.length,'Events today']].map(([value,label])=><div key={String(label)} className="rounded-2xl border border-white/5 bg-slate-950/60 p-4"><div className="text-2xl font-bold text-white">{developer.loading?'—':String(value)}</div><div className="text-[9px] text-slate-600 mt-1">{label}</div></div>)}</div>
          <div className="grid sm:grid-cols-3 gap-2 mt-4"><button onClick={() => onNavigate('learn')} className="px-3 py-2.5 rounded-xl border border-cyan-400/12 text-[10px] text-cyan-100">Learn</button><button onClick={() => onNavigate('practice')} className="px-3 py-2.5 rounded-xl border border-amber-400/12 text-[10px] text-amber-100">Practice</button><button onClick={() => onNavigate('roadmap')} className="px-3 py-2.5 rounded-xl border border-violet-400/12 text-[10px] text-violet-100">Roadmap</button></div>
        </section>
      </div>

      <div className="grid lg:grid-cols-[1fr_.8fr] gap-4">
        <section className="rounded-3xl border border-white/6 bg-black/15 p-5"><div className="flex items-center gap-2 text-sm font-bold text-white"><BellRing className="w-4 h-4 text-amber-300"/> Smart alerts</div><div className="space-y-2 mt-4">{notifications.length ? notifications.map((item)=><button key={item.id} onClick={() => onNavigate(item.screen)} className="w-full rounded-xl border border-white/5 bg-slate-950/60 p-3 text-left flex items-start gap-3"><span className={`mt-1 w-2 h-2 rounded-full shrink-0 ${item.severity==='critical'?'bg-rose-400':item.severity==='warning'?'bg-amber-400':item.severity==='success'?'bg-emerald-400':'bg-cyan-400'}`}/><div><div className="text-[10px] font-semibold text-white">{item.title}</div><div className="text-[10px] text-slate-600 mt-1 leading-5">{item.description}</div></div></button>) : <div className="rounded-xl border border-emerald-400/10 bg-emerald-500/[.025] p-4 flex gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-300"/><span className="text-[10px] text-slate-400">No evidence-backed alerts need attention right now.</span></div>}</div></section>

        <section className="rounded-3xl border border-white/6 bg-black/15 p-5"><div className="flex items-center gap-2 text-sm font-bold text-white"><FolderKanban className="w-4 h-4 text-violet-300"/> Compact project status</div><div className="space-y-3 mt-4"><Status label="Roadmap" value={roadmapTasks.length ? `${roadmapDone}/${roadmapTasks.length} complete` : 'No tasks'}/><Status label="Repository" value={developer.repositoryReport ? `${developer.repositoryReport.findings?.length || 0} findings · ${developer.repositoryReport.scores?.overall ?? '—'}/100` : 'Not scanned'}/><Status label="QA" value={`${project.blueprint.testing.length} documented scenarios`}/><Status label="Architecture" value={`${project.blueprint.pages.length} routes · ${project.blueprint.database.tables.length} data entities`}/></div><button onClick={() => onNavigate('ai_copilot')} className="mt-4 w-full px-3 py-2.5 rounded-xl border border-fuchsia-400/15 bg-fuchsia-500/5 text-[10px] text-fuchsia-100 flex items-center justify-center gap-2"><DevMentorLogoIcon className="w-4 h-4"/> Ask Mentor AI about this status</button></section>
      </div>

      <section className="rounded-3xl border border-violet-400/12 bg-violet-500/[.025] p-5"><div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4"><div className="flex items-start gap-3"><AlertTriangle className="w-4 h-4 text-violet-300 mt-0.5"/><div><div className="text-xs font-semibold text-white">Beginner workflow</div><p className="text-[10px] text-slate-500 mt-1 leading-5">Change one thing → run it → verify the exact result → check errors → save a working checkpoint. DevMentor recommendations should help you choose the next action, not replace verification.</p></div></div><button onClick={() => onNavigate('build_guide')} className="shrink-0 px-3 py-2.5 rounded-xl bg-violet-600 text-[10px] font-semibold text-white">Open Build With DevMentor →</button></div></section>
    </div>
  );
};

const Info=({label,value}:{label:string;value:string})=><div className="rounded-2xl border border-white/5 bg-black/20 p-4"><div className="text-[9px] uppercase text-slate-600">{label}</div><p className="text-[10px] text-slate-300 mt-2 leading-5">{value}</p></div>;
const Status=({label,value}:{label:string;value:string})=><div className="flex items-center justify-between gap-3 rounded-xl border border-white/5 bg-slate-950/60 p-3"><span className="text-[10px] text-slate-500">{label}</span><span className="text-[10px] text-slate-300 text-right">{value}</span></div>;
const Empty=({text}:{text:string})=><div className="mt-4 rounded-2xl border border-dashed border-white/8 p-5 text-[10px] text-slate-600 leading-5">{text}</div>;

export const DashboardScreen: React.FC<DashboardScreenProps> = (props) => { const [view,setView]=useState<'product'|'activity'>('product'); return <><LearningContinuation onNavigate={props.onNavigate}/><div className="product-workspace product-mode-tabs"><button type="button" aria-pressed={view==='product'} onClick={()=>setView('product')}>Project workflow</button><button type="button" aria-pressed={view==='activity'} onClick={()=>setView('activity')}>Developer activity</button></div>{view==='product'?<ProductDashboard {...props}/>:<ActivityDashboard {...props}/>}</>; };
