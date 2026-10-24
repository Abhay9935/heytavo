import { storage } from '../../utils/browserStorage';
import { useMemo, useState } from 'react';
import { BookOpen, BrainCircuit, Code2, Orbit, Sparkles, Target, TrendingDown, TrendingUp } from 'lucide-react';
import type { Project, ScreenId } from '../../types/blueprint';
import { useDeveloperActivity } from '../../hooks/useDeveloperActivity';
import { buildSkillInsights } from '../../utils/developerInsights';

export const SkillGalaxyScreen: React.FC<{ projects:Project[]; activeProject:Project; onNavigate:(screen:ScreenId)=>void }> = ({ projects, activeProject, onNavigate }) => {
  const { user, loading, practiceProgress, courseProgress } = useDeveloperActivity(projects);
  const insights = useMemo(()=>buildSkillInsights(courseProgress, practiceProgress),[courseProgress,practiceProgress]);
  const projectText=`${activeProject.appIdea} ${activeProject.blueprint.overview.recommendedStack.frontend} ${activeProject.blueprint.overview.recommendedStack.backend} ${activeProject.blueprint.overview.recommendedStack.database}`.toLowerCase();
  const projectSkills=useMemo(()=>new Set([
    ...(projectText.includes('react')?['React','JavaScript','Frontend']:[]),
    ...(projectText.includes('node')||projectText.includes('api')?['Node.js','Backend']:[]),
    ...(projectText.includes('sql')||projectText.includes('postgres')?['SQL','Backend']:[]),
    ...(projectText.includes('firebase')||projectText.includes('cloud')?['Cloud','Backend']:[]),
    ...(activeProject.needsLogin?['Security']:[]), ...(activeProject.needsAI?['AI']:[]), 'Testing'
  ]),[activeProject,projectText]);
  const defaultSkill=insights.find((item)=>projectSkills.has(item.name))?.name || 'React';
  const [selected, setSelected] = useState(defaultSkill);
  const active = insights.find((item)=>item.name===selected) || insights[0];
  const strongest = [...insights].sort((a,b)=>b.score-a.score).slice(0,3);
  const weakest = [...insights].filter((item)=>item.evidenceDone>0).sort((a,b)=>a.score-b.score).slice(0,3);
  const projectGrowth=[...insights].filter((item)=>projectSkills.has(item.name)).sort((a,b)=>{const ae=a.evidenceDone>0?a.score:-1;const be=b.evidenceDone>0?b.score:-1;return ae-be;}).slice(0,3);

  const openLesson = () => {
    if (!active?.nextLesson) return;
    storage.setItem('devmentor_academy_target', `${active.nextLesson.courseId}:${active.nextLesson.lessonId}`);
    onNavigate('learn');
  };
  const openProblem = () => {
    if (!active?.nextProblem) return;
    storage.setItem('devmentor_practice_target', active.nextProblem.slug);
    onNavigate('practice');
  };
  const askAI = () => {
    if (user?.uid) storage.setItem(`devmentor_copilot_prefill:${user.uid}`, `Create a focused improvement plan for my ${active.name} skill. My DevMentor evidence is ${active.evidenceDone>0?`${active.score}%`:'not enough evidence yet'}, with ${active.completedLessons}/${active.totalLessons} relevant lessons completed and ${active.attemptedProblems}/${active.totalProblems} relevant problems attempted. Use my current project context and recommend the next 3 actions.`);
    onNavigate('ai_copilot');
  };

  return <div className="max-w-7xl mx-auto pb-16 space-y-6">
    <header className="rounded-[30px] p-6 sm:p-8 border border-cyan-400/15 bg-[radial-gradient(circle_at_15%_50%,rgba(34,211,238,.15),transparent_32%),linear-gradient(135deg,rgba(8,47,73,.42),rgba(2,6,23,.96))]">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6"><div><div className="text-[10px] uppercase tracking-[.25em] text-cyan-300">SKILL INTELLIGENCE</div><h1 className="text-3xl font-bold text-white mt-2">Your skill graph changes with what you actually do.</h1><p className="text-xs text-slate-400 mt-2 max-w-2xl leading-6">Scores combine relevant completed lessons and coding-practice attempts. They are learning guidance—not certificates or invented proficiency ratings.</p></div><div className="rounded-3xl border border-cyan-400/15 bg-cyan-500/5 p-5 min-w-[180px]"><Orbit className="w-6 h-6 text-cyan-300"/><div className="text-[9px] uppercase text-slate-600 mt-3">Focused skill</div><div className="text-2xl font-bold text-white mt-1">{active?.name}</div><div className="text-lg font-mono text-cyan-200 mt-1">{loading?'—':active?.evidenceDone?`${active.score}% evidence`:'Not enough evidence'}</div><div className="text-[9px] text-slate-600 mt-1">{active&&projectSkills.has(active.name)?`Useful for ${activeProject.title}`:'General growth evidence'}</div></div></div>
    </header>

    <div className="grid xl:grid-cols-[1.25fr_.75fr] gap-5">
      <section className="glass-panel rounded-3xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3"><div><h2 className="text-sm font-bold text-white">Skill Galaxy</h2><p className="text-[10px] text-slate-500 mt-1">Select a skill to inspect its real evidence and next actions.</p></div><BrainCircuit className="w-5 h-5 text-violet-300"/></div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-5">{insights.map((skill)=><button key={skill.name} onClick={()=>setSelected(skill.name)} className={`rounded-2xl p-4 border text-left transition ${selected===skill.name?'bg-cyan-500/10 border-cyan-400/25':'bg-black/15 border-white/5 hover:border-white/10'}`}><div className="flex items-center justify-between"><span className="text-xs font-semibold text-white">{skill.name}</span><span className="text-[10px] font-mono text-cyan-200">{loading?'—':skill.evidenceDone?`${skill.score}%`:'No evidence'}</span></div><div className="h-1.5 rounded-full bg-black/30 mt-3 overflow-hidden"><div className="h-full bg-gradient-to-r from-cyan-500 to-violet-500" style={{width:`${skill.evidenceDone?skill.score:0}%`}}/></div><div className="grid grid-cols-2 gap-2 mt-3 text-[9px] text-slate-600"><span>{skill.completedLessons}/{skill.totalLessons} lessons</span><span>{skill.attemptedProblems}/{skill.totalProblems} practice</span></div></button>)}</div>
      </section>

      <section className="glass-panel rounded-3xl p-5 sm:p-6">
        <div className="text-[10px] uppercase tracking-wider text-cyan-300">Next best action</div><h2 className="text-2xl font-bold text-white mt-2">{active?.name}</h2>
        <div className="grid grid-cols-2 gap-3 mt-5"><div className="spatial-card rounded-2xl p-4"><BookOpen className="w-4 h-4 text-violet-300"/><div className="text-xl font-bold text-white mt-3">{active?.completedLessons || 0}<span className="text-xs text-slate-600">/{active?.totalLessons || 0}</span></div><div className="text-[10px] text-slate-600 mt-1">Lessons completed</div></div><div className="spatial-card rounded-2xl p-4"><Code2 className="w-4 h-4 text-cyan-300"/><div className="text-xl font-bold text-white mt-3">{active?.attemptedProblems || 0}<span className="text-xs text-slate-600">/{active?.totalProblems || 0}</span></div><div className="text-[10px] text-slate-600 mt-1">Problems attempted</div></div></div>
        <div className="space-y-3 mt-5">{active?.nextLesson?<button onClick={openLesson} className="w-full rounded-2xl p-4 border border-violet-400/15 bg-violet-500/6 text-left"><div className="text-[9px] uppercase text-violet-300">Recommended lesson</div><div className="text-xs font-semibold text-white mt-1">{active.nextLesson.lessonTitle}</div><div className="text-[10px] text-slate-500 mt-1">{active.nextLesson.courseTitle}</div></button>:<div className="rounded-2xl p-4 border border-emerald-400/12 bg-emerald-500/5 text-xs text-emerald-200">All currently mapped lessons are complete.</div>}{active?.nextProblem?<button onClick={openProblem} className="w-full rounded-2xl p-4 border border-cyan-400/15 bg-cyan-500/6 text-left"><div className="text-[9px] uppercase text-cyan-300">Recommended practice</div><div className="text-xs font-semibold text-white mt-1">{active.nextProblem.id} · {active.nextProblem.title}</div><div className="text-[10px] text-slate-500 mt-1">{active.nextProblem.difficulty} · {active.nextProblem.topics.slice(0,3).join(' · ')}</div></button>:<div className="rounded-2xl p-4 border border-emerald-400/12 bg-emerald-500/5 text-xs text-emerald-200">No unseen mapped problem remains in this skill.</div>}</div>
        <button onClick={askAI} className="w-full mt-4 px-4 py-3 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-xs font-semibold text-white flex items-center justify-center gap-2"><Sparkles className="w-4 h-4"/> Ask Mentor AI for skill plan</button>
      </section>
    </div>

    <section className="glass-panel rounded-3xl p-5"><div className="flex items-center gap-2 text-xs font-bold text-white"><Target className="w-4 h-4 text-violet-300"/> Most useful skills for {activeProject.title}</div><p className="text-[10px] text-slate-500 mt-1">Derived from the active project's stack and requirements, then ranked using your real learning/practice evidence.</p><div className="grid md:grid-cols-3 gap-3 mt-4">{projectGrowth.map((skill)=><button key={skill.name} onClick={()=>setSelected(skill.name)} className="rounded-2xl border border-violet-400/10 bg-violet-500/[.025] p-4 text-left"><div className="text-xs font-semibold text-white">{skill.name}</div><div className="text-[10px] text-slate-500 mt-2">{skill.evidenceDone>0?`${skill.score}% evidence from ${skill.completedLessons} lessons and ${skill.attemptedProblems} practice attempts`:'Not enough evidence yet — start with the recommended lesson or practice.'}</div></button>)}</div></section>

    <div className="grid lg:grid-cols-2 gap-5">
      <section className="glass-panel rounded-3xl p-5"><div className="flex items-center gap-2 text-xs font-bold text-white"><TrendingUp className="w-4 h-4 text-emerald-300"/> Strongest evidence</div><div className="space-y-3 mt-4">{strongest.map((skill,index)=><button key={skill.name} onClick={()=>setSelected(skill.name)} className="w-full flex items-center gap-3 text-left spatial-card rounded-xl p-3"><span className="w-7 h-7 rounded-lg bg-emerald-500/8 grid place-items-center text-[10px] text-emerald-300">#{index+1}</span><div className="flex-1"><div className="text-xs font-semibold text-white">{skill.name}</div><div className="text-[9px] text-slate-600 mt-1">{skill.completedLessons} lessons · {skill.attemptedProblems} practice attempts</div></div><span className="text-sm font-mono text-emerald-200">{skill.score}%</span></button>)}</div></section>
      <section className="glass-panel rounded-3xl p-5"><div className="flex items-center gap-2 text-xs font-bold text-white"><TrendingDown className="w-4 h-4 text-amber-300"/> Best growth opportunities</div><div className="space-y-3 mt-4">{weakest.map((skill)=><button key={skill.name} onClick={()=>setSelected(skill.name)} className="w-full flex items-center gap-3 text-left spatial-card rounded-xl p-3"><Target className="w-4 h-4 text-amber-300"/><div className="flex-1"><div className="text-xs font-semibold text-white">{skill.name}</div><div className="text-[9px] text-slate-600 mt-1">Next: {skill.nextLesson?.lessonTitle || skill.nextProblem?.title || 'Review completed evidence'}</div></div><span className="text-sm font-mono text-amber-200">{skill.score}%</span></button>)}</div></section>
    </div>
  </div>;
};
