import { useEffect, useMemo, useState } from 'react';
import { Award, BookOpen, CheckCircle2, Code2, FolderKanban, Lock, ShieldCheck, Sparkles, Trophy } from 'lucide-react';
import type { Project } from '../../types/blueprint';
import { useDeveloperActivity } from '../../hooks/useDeveloperActivity';
import { readActivities } from '../../utils/activityStore';

type Category = 'All' | 'Learning' | 'Practice' | 'Projects' | 'Quality';

type Achievement = {
  id:string;
  title:string;
  description:string;
  category:Exclude<Category,'All'>;
  value:number;
  target:number;
  unit:string;
  icon:React.ComponentType<{className?:string}>;
};

export const AchievementsScreen: React.FC<{ projects:Project[] }> = ({ projects }) => {
  const { user, loading, stats, repositoryReport, submissions } = useDeveloperActivity(projects);
  const [category, setCategory] = useState<Category>('All');
  const [activityTick,setActivityTick]=useState(0);
  useEffect(()=>{const refresh=()=>setActivityTick((value)=>value+1);window.addEventListener('devmentor-activity-changed',refresh);return()=>window.removeEventListener('devmentor-activity-changed',refresh);},[]);
  const activities=useMemo(()=>readActivities(user?.uid,undefined,500),[user?.uid,activityTick]);
  const qaPassed=activities.filter((event)=>event.type==='qa'&&event.title==='QA passed').length;
  const errorsResolved=activities.filter((event)=>event.type==='error'&&event.title==='Recorded error resolved').length;
  const acceptedFeatures=activities.filter((event)=>event.title==='Feature added to roadmap').length;
  const launchReady=activities.some((event)=>event.title==='Launch checklist completed')?1:0;

  const achievements = useMemo<Achievement[]>(()=>[
    {id:'first-lesson',title:'First Lesson',description:'Complete your first DevMentor lesson.',category:'Learning',value:stats.completedLessons,target:1,unit:'lesson',icon:BookOpen},
    {id:'lesson-10',title:'Learning Momentum',description:'Complete 10 lessons across the Academy.',category:'Learning',value:stats.completedLessons,target:10,unit:'lessons',icon:BookOpen},
    {id:'lesson-50',title:'Deep Learner',description:'Complete 50 lessons with real persisted progress.',category:'Learning',value:stats.completedLessons,target:50,unit:'lessons',icon:Award},
    {id:'first-practice',title:'First Practice Attempt',description:'Attempt your first published coding problem.',category:'Practice',value:stats.attemptedProblems,target:1,unit:'problem',icon:Code2},
    {id:'practice-10',title:'Problem Explorer',description:'Attempt 10 different coding problems.',category:'Practice',value:stats.attemptedProblems,target:10,unit:'problems',icon:Code2},
    {id:'sample-10',title:'Sample Test Runner',description:'Pass all public samples in 10 submissions.',category:'Practice',value:stats.samplePassed,target:10,unit:'sample-passed submissions',icon:CheckCircle2},
    {id:'first-project',title:'Project Builder',description:'Create your first real Firestore project.',category:'Projects',value:projects.length,target:1,unit:'project',icon:FolderKanban},
    {id:'multi-project',title:'Multi-Project Builder',description:'Create three different projects.',category:'Projects',value:projects.length,target:3,unit:'projects',icon:FolderKanban},
    {id:'roadmap-10',title:'Execution Started',description:'Finish 10 roadmap tasks across your projects.',category:'Projects',value:stats.completedRoadmapTasks,target:10,unit:'tasks',icon:Sparkles},
    {id:'roadmap-all',title:'Roadmap Finisher',description:'Complete every currently tracked roadmap task.',category:'Projects',value:stats.totalRoadmapTasks>0?stats.completedRoadmapTasks:0,target:Math.max(1,stats.totalRoadmapTasks),unit:'tasks',icon:Trophy},
    {id:'repo-scan',title:'Repository Guardian',description:'Run a real Repository Health scan.',category:'Quality',value:repositoryReport?1:0,target:1,unit:'scan',icon:ShieldCheck},
    {id:'repo-clean',title:'High-Confidence Repository',description:'Reach a repository health score of at least 85 after a scan.',category:'Quality',value:Number(repositoryReport?.scores?.overall || 0),target:85,unit:'health score',icon:ShieldCheck},
    {id:'qa-starter',title:'QA Starter',description:'Record 10 QA scenarios as passed after actually verifying the expected result.',category:'Quality',value:qaPassed,target:10,unit:'passed QA scenarios',icon:CheckCircle2},
    {id:'bug-hunter',title:'Bug Hunter',description:'Resolve five errors recorded in the DevMentor Error Center.',category:'Quality',value:errorsResolved,target:5,unit:'resolved errors',icon:ShieldCheck},
    {id:'feature-planner',title:'Feature Planner',description:'Accept your first Mentor AI feature plan into the roadmap.',category:'Projects',value:acceptedFeatures,target:1,unit:'accepted feature',icon:Sparkles},
    {id:'launch-ready',title:'Launch Checklist Ready',description:'Verify every documented pre-launch gate for a project. This records readiness, not proof of deployment.',category:'Quality',value:launchReady,target:1,unit:'completed checklist',icon:Trophy},
    {id:'submission-25',title:'Persistent Debugger',description:'Record 25 coding sample submissions.',category:'Practice',value:submissions.length,target:25,unit:'submissions',icon:Award},
  ],[acceptedFeatures,errorsResolved,launchReady,projects.length,qaPassed,repositoryReport,stats,submissions.length]);

  const visible = category==='All'?achievements:achievements.filter((item)=>item.category===category);
  const unlocked = achievements.filter((item)=>item.value>=item.target).length;
  const next = achievements.filter((item)=>item.value<item.target).sort((a,b)=>(b.value/b.target)-(a.value/a.target))[0];

  return <div className="max-w-7xl mx-auto pb-16 space-y-6">
    <header className="rounded-[30px] p-6 sm:p-8 border border-amber-400/15 bg-[radial-gradient(circle_at_88%_20%,rgba(251,191,36,.16),transparent_30%),linear-gradient(135deg,rgba(69,26,3,.35),rgba(2,6,23,.96))]">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6"><div><div className="text-[10px] uppercase tracking-[.25em] text-amber-300">ACHIEVEMENT VAULT</div><h1 className="text-3xl font-bold text-white mt-2">Milestones unlocked by real activity.</h1><p className="text-xs text-slate-400 mt-2 max-w-2xl leading-6">No manual badge toggles. Every achievement below is computed from persisted lessons, practice, projects, roadmap execution, submissions, or repository scans.</p></div><div className="rounded-3xl bg-amber-500/8 border border-amber-400/15 p-5 min-w-[170px]"><Trophy className="w-7 h-7 text-amber-300"/><div className="text-3xl font-bold text-white mt-2">{loading?'—':`${unlocked}/${achievements.length}`}</div><div className="text-[10px] text-slate-600 mt-1">Achievements unlocked</div></div></div>
    </header>

    {next && <section className="glass-panel rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"><div><div className="text-[9px] uppercase tracking-wider text-violet-300">Closest locked milestone</div><div className="text-sm font-bold text-white mt-1">{next.title}</div><div className="text-[10px] text-slate-500 mt-1">{next.description}</div></div><div className="min-w-[220px]"><div className="flex justify-between text-[10px] text-slate-500"><span>{Math.min(next.value,next.target)} / {next.target} {next.unit}</span><span>{Math.min(100,Math.round((next.value/next.target)*100))}%</span></div><div className="h-2 rounded-full bg-black/30 mt-2 overflow-hidden"><div className="h-full bg-gradient-to-r from-amber-500 to-violet-500" style={{width:`${Math.min(100,(next.value/next.target)*100)}%`}}/></div></div></section>}

    <nav className="flex flex-wrap gap-2">{(['All','Learning','Practice','Projects','Quality'] as Category[]).map((item)=><button key={item} onClick={()=>setCategory(item)} className={`px-3 py-2 rounded-xl text-[10px] border ${category===item?'bg-amber-500/10 border-amber-400/20 text-amber-100':'bg-black/10 border-white/5 text-slate-500'}`}>{item}</button>)}</nav>

    <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">{visible.map((item)=>{const unlocked=item.value>=item.target;const progress=Math.min(100,Math.round((item.value/item.target)*100));const Icon=item.icon;return <article key={item.id} className={`rounded-3xl p-5 border min-h-[220px] ${unlocked?'spatial-card border-amber-400/16':'bg-black/15 border-white/5'}`}><div className="flex items-start justify-between"><div className={`w-11 h-11 rounded-2xl grid place-items-center border ${unlocked?'bg-amber-500/10 border-amber-400/20':'bg-slate-900 border-white/5'}`}><Icon className={`w-5 h-5 ${unlocked?'text-amber-300':'text-slate-700'}`}/></div>{unlocked?<CheckCircle2 className="w-5 h-5 text-emerald-300"/>:<Lock className="w-4 h-4 text-slate-700"/>}</div><div className="text-[9px] uppercase tracking-wider text-slate-600 mt-4">{item.category}</div><h2 className="text-sm font-bold text-white mt-1">{item.title}</h2><p className="text-[10px] text-slate-500 mt-2 leading-5">{item.description}</p><div className="mt-4"><div className="flex justify-between text-[9px] text-slate-600"><span>{Math.min(item.value,item.target)} / {item.target} {item.unit}</span><span>{progress}%</span></div><div className="h-1.5 rounded-full bg-black/30 mt-2 overflow-hidden"><div className={`h-full ${unlocked?'bg-gradient-to-r from-amber-500 to-emerald-400':'bg-gradient-to-r from-slate-700 to-violet-600'}`} style={{width:`${progress}%`}}/></div></div></article>})}</div>
  </div>;
};
