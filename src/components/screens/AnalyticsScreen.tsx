import { useEffect, useMemo, useState } from 'react';
import { BarChart3, BookOpen, Code2, FolderKanban, Gauge, LineChart, ShieldCheck } from 'lucide-react';
import type { Project } from '../../types/blueprint';
import { timestampToDate, useDeveloperActivity } from '../../hooks/useDeveloperActivity';
import { readActivities } from '../../utils/activityStore';

function dayKey(date: Date) { return date.toISOString().slice(0,10); }

export const AnalyticsScreen: React.FC<{ projects:Project[] }> = ({ projects }) => {
  const { user, loading, stats, submissions, courseProgress, repositoryReport } = useDeveloperActivity(projects);
  const [range, setRange] = useState<7|14|30>(14);
  const [activityTick,setActivityTick]=useState(0);
  useEffect(()=>{const refresh=()=>setActivityTick((value)=>value+1);window.addEventListener('devmentor-activity-changed',refresh);window.addEventListener('storage',refresh);return()=>{window.removeEventListener('devmentor-activity-changed',refresh);window.removeEventListener('storage',refresh);};},[]);
  const activityEvents=useMemo(()=>readActivities(user?.uid,undefined,300),[user?.uid,activityTick]);
  const activityCounts=useMemo(()=>{const counts:Record<string,number>={};activityEvents.forEach((event)=>{counts[event.type]=(counts[event.type]||0)+1;});return Object.entries(counts).sort((a,b)=>b[1]-a[1]);},[activityEvents]);

  const daily = useMemo(()=>{
    const today = new Date();
    const days = Array.from({length:range},(_,index)=>{ const d=new Date(today); d.setDate(today.getDate()-(range-1-index)); return d; });
    const map = Object.fromEntries(days.map((date)=>[dayKey(date),{date,submissions:0,lessons:0}]));
    submissions.forEach((item)=>{ const d=timestampToDate(item.submittedAt); if(d&&map[dayKey(d)]) map[dayKey(d)].submissions += 1; });
    Object.values(courseProgress).forEach((item)=>{ const d=timestampToDate(item.completedAt); if(item.completed&&d&&map[dayKey(d)]) map[dayKey(d)].lessons += 1; });
    return Object.values(map);
  },[courseProgress,range,submissions]);

  const maxDaily = Math.max(1,...daily.map((item)=>item.submissions+item.lessons));
  const languages = useMemo(()=>{
    const counts:Record<string,number>={};
    submissions.forEach((item)=>{counts[item.language]=(counts[item.language]||0)+1;});
    return Object.entries(counts).sort((a,b)=>b[1]-a[1]);
  },[submissions]);
  const totalSubmissionTests = submissions.reduce((sum,item)=>sum+item.testsTotal,0);
  const passedSubmissionTests = submissions.reduce((sum,item)=>sum+item.testsPassed,0);
  const sampleAccuracy = totalSubmissionTests ? Math.round((passedSubmissionTests/totalSubmissionTests)*100) : 0;
  const projectRows = projects.map((project)=>{const tasks=project.blueprint.roadmap.flatMap((phase)=>phase.tasks);const done=tasks.filter((task)=>task.completed).length;return {title:project.title,done,total:tasks.length,percent:tasks.length?Math.round((done/tasks.length)*100):0};}).sort((a,b)=>b.percent-a.percent);

  return <div className="max-w-7xl mx-auto pb-16 space-y-6">
    <header className="rounded-[30px] p-6 sm:p-8 border border-emerald-400/15 bg-[linear-gradient(135deg,rgba(6,78,59,.22),rgba(2,6,23,.97))]">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5"><div><div className="text-[10px] uppercase tracking-[.25em] text-emerald-300">REAL ACTIVITY ANALYTICS</div><h1 className="text-3xl font-bold text-white mt-2">See behavior over time, not duplicated dashboard cards.</h1><p className="text-xs text-slate-400 mt-2 max-w-2xl leading-6">Charts are generated only from persisted lesson completion timestamps, coding submissions, project roadmap state, and repository scans.</p></div><div className="flex gap-1 rounded-xl bg-black/20 border border-white/5 p-1">{([7,14,30] as const).map((days)=><button key={days} onClick={()=>setRange(days)} className={`px-3 py-2 rounded-lg text-[10px] ${range===days?'bg-emerald-500/12 text-emerald-100':'text-slate-500'}`}>{days} days</button>)}</div></div>
    </header>

    <section className="grid sm:grid-cols-2 xl:grid-cols-6 gap-3">{[
      [BookOpen,'Lessons completed',stats.completedLessons],[Code2,'Problems attempted',stats.attemptedProblems],[Gauge,'Sample-test accuracy',`${sampleAccuracy}%`],[FolderKanban,'Roadmap tasks',stats.completedRoadmapTasks],[BarChart3,'Submissions',submissions.length],[ShieldCheck,'Repository findings',repositoryReport?repositoryReport.findings?.length||0:'Not scanned'],
    ].map(([Icon,label,value]:any)=><div key={label} className="spatial-card rounded-2xl p-4"><Icon className="w-4 h-4 text-emerald-300"/><div className="text-xl font-bold text-white mt-3">{loading?'—':String(value)}</div><div className="text-[9px] text-slate-600 mt-1">{label}</div></div>)}</section>

    <div className="grid xl:grid-cols-[1.4fr_.6fr] gap-5">
      <section className="glass-panel rounded-3xl p-5 sm:p-6"><div className="flex items-center justify-between"><div><h2 className="text-sm font-bold text-white">Daily learning + coding activity</h2><p className="text-[10px] text-slate-500 mt-1">Each bar is a real lesson completion or coding submission recorded that day.</p></div><LineChart className="w-5 h-5 text-emerald-300"/></div><div className="h-[250px] flex items-end gap-1 mt-6 border-b border-white/5 pb-1">{daily.map((item)=><div key={dayKey(item.date)} className="flex-1 min-w-0 flex flex-col items-center justify-end gap-1 group" title={`${item.date.toLocaleDateString()}: ${item.lessons} lessons, ${item.submissions} submissions`}><div className="w-full max-w-8 rounded-t-md bg-gradient-to-t from-emerald-600 to-cyan-400 min-h-[2px]" style={{height:`${Math.max(2,((item.lessons+item.submissions)/maxDaily)*210)}px`}}/><div className="text-[7px] text-slate-700 rotate-[-45deg] origin-center mt-2 whitespace-nowrap">{item.date.toLocaleDateString(undefined,{month:'short',day:'numeric'})}</div></div>)}</div><div className="flex gap-4 mt-5 text-[9px] text-slate-600"><span>Range: last {range} days</span><span>Total events: {daily.reduce((sum,item)=>sum+item.lessons+item.submissions,0)}</span></div></section>

      <section className="glass-panel rounded-3xl p-5"><h2 className="text-sm font-bold text-white">Submission languages</h2><p className="text-[10px] text-slate-500 mt-1">Based on saved coding submissions.</p><div className="space-y-3 mt-5">{languages.length?languages.slice(0,8).map(([language,count])=>{const pct=submissions.length?Math.round((count/submissions.length)*100):0;return <div key={language}><div className="flex justify-between text-[10px]"><span className="text-slate-300 capitalize">{language}</span><span className="text-slate-600">{count} · {pct}%</span></div><div className="h-1.5 rounded-full bg-black/30 mt-1.5 overflow-hidden"><div className="h-full bg-gradient-to-r from-violet-500 to-cyan-400" style={{width:`${pct}%`}}/></div></div>}):<div className="rounded-xl p-4 bg-black/15 border border-white/5 text-[10px] text-slate-600">No coding submissions recorded yet.</div>}</div></section>
    </div>

    <section className="glass-panel rounded-3xl p-5 sm:p-6"><div className="flex items-center justify-between"><div><h2 className="text-sm font-bold text-white">Project execution comparison</h2><p className="text-[10px] text-slate-500 mt-1">Roadmap completion for each real project.</p></div><FolderKanban className="w-5 h-5 text-violet-300"/></div><div className="space-y-4 mt-5">{projectRows.map((row)=><div key={row.title}><div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[10px]"><span className="font-semibold text-slate-300">{row.title}</span><span className="text-slate-600">{row.done}/{row.total} tasks · {row.percent}%</span></div><div className="h-2 rounded-full bg-black/30 mt-2 overflow-hidden"><div className="h-full bg-gradient-to-r from-violet-600 to-cyan-400" style={{width:`${row.percent}%`}}/></div></div>)}</div></section>

    <section className="grid xl:grid-cols-[.7fr_1.3fr] gap-5"><div className="glass-panel rounded-3xl p-5"><h2 className="text-sm font-bold text-white">Recorded event mix</h2><p className="text-[10px] text-slate-500 mt-1">Project events created by real actions inside DevMentor.</p><div className="space-y-2 mt-4">{activityCounts.length?activityCounts.map(([type,count])=><div key={type} className="flex items-center justify-between rounded-xl border border-white/5 bg-black/15 p-3"><span className="text-[10px] text-slate-400 capitalize">{type}</span><span className="text-[10px] font-mono text-cyan-300">{count}</span></div>):<div className="text-[10px] text-slate-600">No project activity events have been recorded yet.</div>}</div></div><div className="glass-panel rounded-3xl p-5"><h2 className="text-sm font-bold text-white">Recent activity timeline</h2><p className="text-[10px] text-slate-500 mt-1">Newest verified interactions across project, QA, roadmap, AI, repository, learning and deployment workflows.</p><div className="space-y-2 mt-4">{activityEvents.slice(0,10).map((event)=><div key={event.id} className="rounded-xl border border-white/5 bg-black/15 p-3 flex items-start justify-between gap-4"><div><div className="text-[10px] font-semibold text-slate-200">{event.title}</div>{event.detail&&<div className="text-[9px] text-slate-600 mt-1 line-clamp-2">{event.detail}</div>}</div><div className="text-[8px] text-slate-700 whitespace-nowrap">{new Date(event.createdAt).toLocaleString()}</div></div>)}{!activityEvents.length&&<div className="text-[10px] text-slate-600">Timeline will appear as you use dynamic DevMentor workflows.</div>}</div></div></section>

    <section className="rounded-2xl border border-amber-400/10 bg-amber-500/5 p-4 text-[10px] text-amber-100/70">Charts and timelines only use timestamped Firestore records or DevMentor events created by real user actions. DevMentor does not fabricate streaks, study minutes, or historical activity for days it never recorded.</section>
  </div>;
};
