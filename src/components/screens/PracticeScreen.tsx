import {chooseEditorLanguage,editorLanguageKey,nativeStarters,languageLabel as prettyLanguage} from '../../utils/nativeEditor';
import {PracticeCodingWorkspace} from '../practice/PracticeCodingWorkspace';
import {LessonPlayground} from '../practice/LessonPlayground';
import {readPracticeHandoff} from '../../utils/learningHandoff';
import { storage } from '../../utils/browserStorage';
import React, { useEffect, useMemo, useState, useRef } from 'react';
import { ArrowLeft, ArrowRight, Bookmark, CheckCircle2, CircleAlert, Code2, Dice5, Flame, Lightbulb, Play, Search, Send, Sparkles, Target, Trophy } from 'lucide-react';
import type { ScreenId } from '../../types/blueprint';
import { DevMentorLogoIcon } from '../brand/DevMentorLogo';
import { practiceLanguages, practiceProblems, practiceTopics } from '../../data/academy/practiceCatalog';
import type { PracticeDifficulty, PracticeLanguage, PracticeProblem } from '../../data/academy/types';
import { getPracticeProgress, recordNativePracticeResult, recordPracticeSubmission, savePracticeProgress, type PracticeProgressRecord } from '../../firebase/academyService';
import { useAuth } from '../../firebase/authContext';
import { runJavaScriptSampleTests, type BrowserJudgeResult } from '../../utils/browserJudge';

const PAGE_SIZE = 12;


export const PracticeScreen: React.FC<{ onNavigate:(screen:ScreenId)=>void }> = ({ onNavigate }) => {
  const { user } = useAuth();
  const accountScope=useRef(user?.uid);accountScope.current=user?.uid;
  const draftKey = (problemId: string, lang: PracticeLanguage) => `devmentor_draft_${user?.uid || 'anonymous'}_${problemId}_${lang}`;
  const initialParams = new URLSearchParams(window.location.search);
  const [query,setQuery] = useState(initialParams.get('q') || '');
  const [difficulty,setDifficulty] = useState(initialParams.get('difficulty') || 'All');
  const [topic,setTopic] = useState(initialParams.get('topic') || 'All');
  const [language,setLanguage] = useState(initialParams.get('language') || 'All');
  const [status,setStatus] = useState(initialParams.get('status') || 'All');
  const [page,setPage] = useState(()=>{
    const parsed = Number(initialParams.get('page') || 1);
    return Number.isFinite(parsed) && parsed >= 1 ? Math.floor(parsed) : 1;
  });
  const [selected,setSelected] = useState<PracticeProblem | null>(()=>{
    const stored=storage.getItem('devmentor_practice_target');
    if(stored)storage.removeItem('devmentor_practice_target');
    return practiceProblems.find((p)=>p.slug===(stored || initialParams.get('problem'))) || null;
  });
  const [progress,setProgress] = useState<Record<string,PracticeProgressRecord>>({});
  const [loadingProgress,setLoadingProgress] = useState(true);
  const [code,setCode] = useState('');
  const [selectedLanguage,setSelectedLanguage] = useState<PracticeLanguage>('javascript');
  const [runResult,setRunResult] = useState<BrowserJudgeResult | null>(null);
  const [runError,setRunError] = useState('');
  const [running,setRunning] = useState(false);
  const [hintLevel,setHintLevel] = useState(0);
  const [showSolution,setShowSolution] = useState(false);
  const [notice,setNotice] = useState('');
  const [playground,setPlayground] = useState(()=>readPracticeHandoff(user?.uid));
  useEffect(()=>{if(playground?.mode==='filter'){setLanguage(playground.language);setTopic(playground.topic||'All');setSelected(null);setPage(1);setPlayground(null);}},[playground]);

  useEffect(()=>{
    const onTarget=(event:Event)=>{
      if((event as CustomEvent).detail?.screen!=='practice')return;
      const handoff=readPracticeHandoff(user?.uid);if(handoff){setPlayground(handoff);return;}
      const slug=storage.getItem('devmentor_practice_target');
      const problem=practiceProblems.find((item)=>item.slug===slug);
      if(problem){storage.removeItem('devmentor_practice_target');setSelected(problem);setPage(1);}
    };
    window.addEventListener('devmentor-content-target',onTarget);
    return()=>window.removeEventListener('devmentor-content-target',onTarget);
  },[user?.uid]);

  useEffect(()=>{ setProgress({});setLoadingProgress(true);let active=true;(async()=>{if(!user?.uid){setLoadingProgress(false);return;}try{const data=await getPracticeProgress(user.uid);if(active)setProgress(data);}catch{if(active)setNotice('Could not load practice progress.');}finally{if(active)setLoadingProgress(false);}})();return()=>{active=false;};},[user?.uid]);

  useEffect(()=>{
    const params=new URLSearchParams();
    params.set('screen','practice');
    if(query)params.set('q',query); if(difficulty!=='All')params.set('difficulty',difficulty); if(topic!=='All')params.set('topic',topic); if(language!=='All')params.set('language',language); if(status!=='All')params.set('status',status); if(page>1)params.set('page',String(page)); if(selected)params.set('problem',selected.slug); if(playground?.mode==='playground')params.set('playground','1');
    const next=`${window.location.pathname}${params.toString()?`?${params}`:''}`; window.history.replaceState(window.history.state,'',next);
  },[query,difficulty,topic,language,status,page,selected,playground]);

  useEffect(()=>{
    if(!selected)return;
    const runnable = chooseEditorLanguage(selected.supportedLanguages,language,storage.getItem(editorLanguageKey(user?.uid)));
    setSelectedLanguage(runnable);
    const initialDraftKey=draftKey(selected.id,runnable);
    setCode(storage.getItem(initialDraftKey) ?? selected.starterCode[runnable] ?? `// ${prettyLanguage(runnable)} starter code is not yet available.`);
    setRunResult(null);setRunError('');setHintLevel(0);setShowSolution(false);
  },[selected?.id,user?.uid]);

  useEffect(()=>{
    if(!selected || selected.executionMode==='stdio' || loadingProgress || !user?.uid)return;
    const current=progress[selected.id] || {problemId:selected.id,status:'unseen' as const,bookmarked:false,attempts:0};
    if(current.status!=='unseen')return;
    const runnable = chooseEditorLanguage(selected.supportedLanguages,language,storage.getItem(editorLanguageKey(user?.uid)));
    const next={...current,status:'attempted' as const,attempts:current.attempts+1,language:runnable};
    setProgress((p)=>({...p,[selected.id]:next}));
    savePracticeProgress(user.uid,next).catch(()=>setNotice('Opened problem, but progress sync failed.'));
  },[selected?.id, loadingProgress, user?.uid, progress[selected?.id || '']?.status]);

  useEffect(()=>{if(!selected)return;const timer=setTimeout(()=>storage.setItem(draftKey(selected.id,selectedLanguage),code),500);return()=>clearTimeout(timer);},[selected?.id,selectedLanguage,user?.uid,code]);

  const filtered = useMemo(()=>practiceProblems.filter((p)=>{
    const text=`${p.id} ${p.title} ${p.description} ${p.topics.join(' ')} ${p.supportedLanguages.map(prettyLanguage).join(' ')}`.toLowerCase();
    const prog=progress[p.id];
    return (!query || text.includes(query.toLowerCase())) && (difficulty==='All'||p.difficulty===difficulty) && (topic==='All'||p.topics.some(t=>t.toLowerCase()===topic.toLowerCase())) && (language==='All'||p.supportedLanguages.includes(language as PracticeLanguage)) && (status==='All'||(status==='Bookmarked'&&prog?.bookmarked)||(status==='Attempted'&&prog?.status==='attempted')||(status==='Solved'&&prog?.status==='solved')||(status==='Unsolved'&&prog?.status!=='solved'));
  }),[query,difficulty,topic,language,status,progress]);
  const pageCount=Math.max(1,Math.ceil(filtered.length/PAGE_SIZE));
  const visible=filtered.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE);
  useEffect(()=>{if(page>pageCount)setPage(1);},[pageCount]);

  const solvedCount=Object.values(progress).filter((p)=>p.status==='solved').length;
  const attemptedCount=Object.values(progress).filter((p)=>p.status==='attempted').length;
  const bookmarkCount=Object.values(progress).filter((p)=>p.bookmarked).length;
  const daily=practiceProblems[Math.floor(new Date().getTime()/86400000)%practiceProblems.length];

  const openProblem=(problem:PracticeProblem)=>{setSelected(problem);setPage(1);};
  const changeLanguage=(lang:PracticeLanguage)=>{
    if(!selected)return;
    storage.setItem(draftKey(selected.id,selectedLanguage),code);
    const existing=storage.getItem(draftKey(selected.id,lang));
    setSelectedLanguage(lang);setCode(existing ?? selected.starterCode[lang] ?? `// ${prettyLanguage(lang)} starter template is not published for this problem yet.`);setRunResult(null);setRunError('');
  };
  const saveDraft=()=>{if(!selected)return;const saved=storage.setItem(draftKey(selected.id,selectedLanguage),code);setNotice(saved?'Draft saved for your account on this device.':'Browser storage is unavailable. Copy your draft before closing this session.');};

  const toggleBookmark=async(problem:PracticeProblem)=>{
    if(!user?.uid)return; const old=progress[problem.id] || {problemId:problem.id,status:'unseen' as const,bookmarked:false,attempts:0}; const next={...old,bookmarked:!old.bookmarked};setProgress((p)=>({...p,[problem.id]:next}));
    try{await savePracticeProgress(user.uid,next);}catch{setProgress((p)=>({...p,[problem.id]:old}));setNotice('Bookmark could not sync, so the change was rolled back.');}
  };

  const runSamples=async()=>{
    if(!selected)return; setRunResult(null);setRunError('');
    if(selectedLanguage!=='javascript' || !selected.runnableLanguages.includes('javascript')){setRunError(`${prettyLanguage(selectedLanguage)} execution is not enabled. Only JavaScript sample execution is currently available in the isolated browser worker.`);return;}
    setRunning(true); const started=performance.now();
    try{const result=await runJavaScriptSampleTests(code,selected.entryFunction,selected.publicTests);setRunResult(result); const current=progress[selected.id] || {problemId:selected.id,status:'attempted' as const,bookmarked:false,attempts:0}; const next={...current,status:'attempted' as const,attempts:Math.max(1,current.attempts),language:selectedLanguage};setProgress((p)=>({...p,[selected.id]:next}));if(user?.uid){await Promise.all([savePracticeProgress(user.uid,next),recordPracticeSubmission(user.uid,{problemId:selected.id,language:selectedLanguage,sourceCode:code,status:result.passed===result.total?'Sample Passed':'Sample Failed',testsPassed:result.passed,testsTotal:result.total,runtimeMs:Math.round(performance.now()-started)})]);}}catch(error:any){setRunError(error.message || 'Execution failed.');if(user?.uid)recordPracticeSubmission(user.uid,{problemId:selected.id,language:selectedLanguage,sourceCode:code,status:'Sample Failed',testsPassed:0,testsTotal:selected.publicTests.length,runtimeMs:Math.round(performance.now()-started)}).catch(()=>{});}finally{setRunning(false);}
  };



  if(playground?.mode==='playground')return <LessonPlayground key={`${user?.uid || 'guest'}:${playground.lessonTitle}`} handoff={playground} onBack={()=>setPlayground(null)}/>;

  if (selected) {
    const prog = progress[selected.id];
    return (
      <div className="practice-screen-detail max-w-[1440px] mx-auto pb-16 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={() => setSelected(null)}
            className="px-3 py-2 rounded-xl glass-panel text-xs text-slate-300 flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Practice
          </button>
          <div className="text-[10px] text-slate-600">
            Home › Practice › {selected.topics[0]} › {selected.title}
          </div>
        </div>
        <header className="glass-panel rounded-3xl p-6">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-violet-300">
                Problem {selected.id}
              </div>
              <h1 className="text-3xl font-bold text-white mt-2">
                {selected.title}
              </h1>
              <div className="flex flex-wrap gap-2 mt-3">
                <span
                  className={`px-2 py-1 rounded-lg text-[9px] border ${selected.difficulty === "Easy" ? "text-emerald-200 border-emerald-400/15" : selected.difficulty === "Medium" ? "text-amber-200 border-amber-400/15" : "text-rose-200 border-rose-400/15"}`}
                >
                  {selected.difficulty}
                </span>
                {selected.topics.map((t) => (
                  <span
                    key={t}
                    className="px-2 py-1 rounded-lg text-[9px] border border-white/5 text-slate-400"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>
            <button
              onClick={() => toggleBookmark(selected)}
              className={`px-3 py-2 rounded-xl border text-xs flex items-center gap-2 ${prog?.bookmarked ? "bg-violet-500/10 border-violet-400/20 text-violet-100" : "border-white/5 text-slate-500"}`}
            >
              <Bookmark
                className="w-4 h-4"
                fill={prog?.bookmarked ? "currentColor" : "none"}
              />
              {prog?.bookmarked ? "Bookmarked" : "Bookmark"}
            </button>
          </div>
        </header>
        {notice && (
          <div className="p-3 rounded-xl bg-cyan-500/6 border border-cyan-400/15 text-xs text-cyan-100 flex justify-between">
            <span>{notice}</span>
            <button onClick={() => setNotice("")}>×</button>
          </div>
        )}
        <PracticeCodingWorkspace
          problemDescription={
            <section className="glass-panel rounded-2xl p-5">
              <h2 className="text-sm font-bold text-white">
                Problem Description
              </h2>
              <p className="text-sm text-slate-300 leading-7 mt-3">
                {selected.description}
              </p>
              <p className="text-xs text-slate-500 mt-3">
                {selected.explanation}
              </p>
              <h3 className="text-xs font-bold text-white mt-5">Input</h3>
              <p className="text-xs text-slate-400 mt-2">
                {selected.inputFormat}
              </p>
              <h3 className="text-xs font-bold text-white mt-4">Output</h3>
              <p className="text-xs text-slate-400 mt-2">
                {selected.outputFormat}
              </p>
              <h3 className="text-xs font-bold text-white mt-4">Constraints</h3>
              <ul className="mt-2 space-y-1">
                {selected.constraints.map((x) => (
                  <li key={x} className="text-xs font-mono text-slate-500">
                    • {x}
                  </li>
                ))}
              </ul>
            </section>
          }
          problemExamples={
            <section className="glass-panel rounded-2xl p-5">
              <h2 className="text-sm font-bold text-white">Examples</h2>
              {selected.examples.map((ex, i) => (
                <div
                  key={i}
                  className="mt-3 p-3 rounded-xl bg-black/20 border border-white/5"
                >
                  <div className="grid sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <div className="text-[9px] uppercase text-slate-600">
                        Input
                      </div>
                      <pre className="mt-1 text-cyan-100 whitespace-pre-wrap">
                        {ex.input}
                      </pre>
                    </div>
                    <div>
                      <div className="text-[9px] uppercase text-slate-600">
                        Output
                      </div>
                      <pre className="mt-1 text-emerald-100 whitespace-pre-wrap">
                        {ex.output}
                      </pre>
                    </div>
                  </div>
                  <p className="text-[10px] text-slate-500 mt-2">
                    {ex.explanation}
                  </p>
                </div>
              ))}
            </section>
          }
          problemHints={
            <section className="glass-panel rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-white">Hint Ladder</h2>
                <span className="text-[9px] text-slate-600">
                  solution only when requested
                </span>
              </div>
              <div className="space-y-2 mt-3">
                {selected.hints.map((hint, i) => (
                  <div key={hint}>
                    <button
                      onClick={() => setHintLevel(Math.max(hintLevel, i + 1))}
                      className="text-xs text-amber-200 flex items-center gap-2"
                    >
                      <Lightbulb className="w-3.5 h-3.5" /> Hint {i + 1}
                    </button>
                    {hintLevel >= i + 1 && (
                      <p className="text-xs text-slate-500 mt-2 pl-5">{hint}</p>
                    )}
                  </div>
                ))}
              </div>
              <button
                onClick={() => setShowSolution((v) => !v)}
                className="mt-4 text-xs text-violet-200"
              >
                {showSolution ? "Hide" : "Show"} solution explanation
              </button>
              {showSolution && (
                <div className="mt-3 p-3 rounded-xl bg-violet-500/5 border border-violet-400/10 text-xs text-slate-400 leading-6">
                  <p>{selected.solutionExplanation}</p>
                  <div className="grid grid-cols-2 gap-3 mt-3">
                    <div>
                      <span className="text-slate-600">Time</span>
                      <div className="text-white font-mono mt-1">
                        {selected.timeComplexity}
                      </div>
                    </div>
                    <div>
                      <span className="text-slate-600">Space</span>
                      <div className="text-white font-mono mt-1">
                        {selected.spaceComplexity}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </section>
          }
          relatedContent={
            <section className="glass-panel rounded-2xl p-5">
              <h2 className="text-sm font-bold text-white">Next Recommended</h2>
              <div className="grid sm:grid-cols-2 gap-2 mt-3">
                {selected.relatedProblems.map((id) => {
                  const p = practiceProblems.find((x) => x.id === id);
                  return p ? (
                    <button
                      key={id}
                      onClick={() => openProblem(p)}
                      className="spatial-card rounded-xl p-3 text-left"
                    >
                      <div className="text-[9px] text-violet-300">
                        {p.id} · {p.difficulty}
                      </div>
                      <div className="text-xs font-semibold text-white mt-1">
                        {p.title}
                      </div>
                    </button>
                  ) : null;
                })}
              </div>
            </section>
          }
          problem={selected}
          code={code}
          onCode={setCode}
          language={selectedLanguage}
          onLanguage={changeLanguage}
          onSave={saveDraft}
          onRunSamples={() => void runSamples()}
          sampleResult={runResult}
          sampleError={runError}
          sampleRunning={running}
          onExecuted={async (result) => {
            if (!user || !["c", "cpp"].includes(selectedLanguage)) return;
            const uid = user.uid;
            const next = await recordNativePracticeResult(
              uid,
              selected.id,
              selectedLanguage as "c" | "cpp",
              result.mode === "submit" && result.verdict === "Accepted",
            );
            if (accountScope.current === uid)
              setProgress((p) => ({ ...p, [selected.id]: next }));
          }}
        />
      </div>
    );
  }

  return <div className="max-w-7xl mx-auto pb-16 space-y-5">
    <header className="glass-panel rounded-3xl p-6 relative overflow-hidden"><div className="absolute -right-24 -top-24 w-72 h-72 rounded-full bg-violet-600/10 blur-3xl"/><div className="relative z-10"><div className="holo-label rounded-full px-3 py-1.5 text-[10px] font-semibold w-fit"><Code2 className="w-3.5 h-3.5"/> CODING PRACTICE</div><div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mt-4"><div><h1 className="text-3xl font-bold text-white">2,000+ original practice problems. Real progress.</h1><p className="text-xs text-slate-400 mt-2 max-w-2xl leading-6">The published bank contains {practiceProblems.length.toLocaleString()} problems across programming basics, strings, arrays, hashing, sliding windows, binary search, stacks, graphs, dynamic programming, math, SQL, APIs and debugging. Search and filters run locally; progress and bookmarks sync to Firestore.</p></div><div className="grid grid-cols-3 gap-2 min-w-[300px]">{[[solvedCount,'Solved'],[attemptedCount,'Attempted'],[bookmarkCount,'Bookmarks']].map(([v,l])=><div key={String(l)} className="spatial-card rounded-xl p-3 text-center"><div className="text-xl font-bold text-white">{loadingProgress?'—':v}</div><div className="text-[9px] text-slate-600 mt-1">{l}</div></div>)}</div></div></div></header>
    {notice && <div className="p-3 rounded-xl bg-cyan-500/6 border border-cyan-400/15 text-xs text-cyan-100 flex justify-between"><span>{notice}</span><button onClick={()=>setNotice('')}>×</button></div>}
    <section className="grid lg:grid-cols-[1fr_320px] gap-4"><div className="glass-panel rounded-2xl p-4"><div className="flex items-center gap-2"><Search className="w-4 h-4 text-slate-500"/><input value={query} onChange={(e)=>{setQuery(e.target.value);setPage(1);}} placeholder="Search binary search, palindrome, SQL, debugging…" className="flex-1 bg-transparent! border-0! shadow-none! text-sm text-white placeholder-slate-600"/></div><div className="grid sm:grid-cols-4 gap-2 mt-3"><select value={difficulty} onChange={(e)=>{setDifficulty(e.target.value);setPage(1);}} className="text-xs bg-slate-950 border border-white/8 rounded-lg px-2 py-2 text-slate-300"><option>All</option>{(['Easy','Medium','Hard'] as PracticeDifficulty[]).map((x)=><option key={x}>{x}</option>)}</select><select value={topic} onChange={(e)=>{setTopic(e.target.value);setPage(1);}} className="text-xs bg-slate-950 border border-white/8 rounded-lg px-2 py-2 text-slate-300"><option>All</option>{practiceTopics.map((x)=><option key={x}>{x}</option>)}</select><select value={language} onChange={(e)=>{setLanguage(e.target.value);setPage(1);}} className="text-xs bg-slate-950 border border-white/8 rounded-lg px-2 py-2 text-slate-300"><option>All</option>{practiceLanguages.map((x)=><option key={x} value={x}>{prettyLanguage(x)}</option>)}</select><select value={status} onChange={(e)=>{setStatus(e.target.value);setPage(1);}} className="text-xs bg-slate-950 border border-white/8 rounded-lg px-2 py-2 text-slate-300">{['All','Unsolved','Attempted','Solved','Bookmarked'].map((x)=><option key={x}>{x}</option>)}</select></div></div><div className="glass-panel rounded-2xl p-4"><div className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-amber-300"><Flame className="w-4 h-4"/> Problem of the Day</div><button onClick={()=>openProblem(daily)} className="text-left mt-3"><div className="text-sm font-bold text-white">{daily.title}</div><div className="text-[10px] text-slate-500 mt-1">{daily.difficulty} · {daily.topics.slice(0,2).join(' · ')}</div></button><button onClick={()=>openProblem(practiceProblems[Math.floor(Math.random()*practiceProblems.length)])} className="mt-3 text-[10px] text-violet-200 flex items-center gap-1.5"><Dice5 className="w-3.5 h-3.5"/> Random Problem</button></div></section>
    <div className="flex items-center justify-between text-[10px] text-slate-600"><span>{filtered.length} matching published problems · showing up to {PAGE_SIZE} per page</span><button onClick={()=>{setQuery('');setDifficulty('All');setTopic('All');setLanguage('All');setStatus('All');setPage(1);}} className="hover:text-white">Clear filters</button></div>
    <section className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">{visible.map((problem)=>{const p=progress[problem.id];return <article key={problem.id} className="spatial-card rounded-2xl p-5"><div className="flex items-start justify-between gap-3"><div><div className="text-[9px] text-violet-300 font-mono">{problem.id}</div><button onClick={()=>openProblem(problem)} className="text-left"><h2 className="text-sm font-bold text-white mt-2 hover:text-cyan-100">{problem.title}</h2></button></div><button onClick={()=>toggleBookmark(problem)} aria-label={`Bookmark ${problem.title}`} className={p?.bookmarked?'text-violet-300':'text-slate-700'}><Bookmark className="w-4 h-4" fill={p?.bookmarked?'currentColor':'none'}/></button></div><p className="text-[11px] text-slate-500 mt-2 line-clamp-2 min-h-[34px]">{problem.description}</p><div className="flex flex-wrap gap-1.5 mt-3">{problem.topics.slice(0,3).map((t)=><span key={t} className="px-2 py-1 rounded text-[9px] border border-white/5 text-slate-500">{t}</span>)}</div><div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between"><div className="flex items-center gap-2"><span className={`text-[9px] ${problem.difficulty==='Easy'?'text-emerald-300':problem.difficulty==='Medium'?'text-amber-300':'text-rose-300'}`}>{problem.difficulty}</span>{p?.status==='attempted'&&<span className="text-[9px] text-cyan-300">Attempted</span>}{p?.status==='solved'&&<CheckCircle2 className="w-3.5 h-3.5 text-emerald-300"/>}</div><button onClick={()=>openProblem(problem)} className="text-[10px] text-violet-200 flex items-center gap-1">Solve <ArrowRight className="w-3 h-3"/></button></div></article>})}</section>
    {visible.length===0 && <div className="glass-panel rounded-2xl p-10 text-center"><Target className="w-7 h-7 text-violet-300 mx-auto"/><div className="text-sm font-bold text-white mt-3">No problems match these filters</div><p className="text-xs text-slate-500 mt-1">Clear a filter or ask Copilot for a recommended practice path.</p></div>}
    <footer className="flex items-center justify-between"><button disabled={page<=1} onClick={()=>setPage((p)=>p-1)} className="px-3 py-2 rounded-xl border border-white/5 text-xs text-slate-400 disabled:opacity-30">← Previous</button><span className="text-[10px] text-slate-600">Page {page} / {pageCount}</span><button disabled={page>=pageCount} onClick={()=>setPage((p)=>p+1)} className="px-3 py-2 rounded-xl border border-white/5 text-xs text-slate-400 disabled:opacity-30">Next →</button></footer>
    <section className="learning-studio studio-panel"><h2>Write a program</h2><p>Open a C or C++ playground with separate saved drafts, program input, compiler output and Mentor AI.</p><button type="button" onClick={()=>{const saved=storage.getItem(editorLanguageKey(user?.uid));const next=saved==='cpp'?'cpp':'c';setPlayground({mode:'playground',language:next,lessonTitle:'Native code playground',code:nativeStarters[next]});}}>Open code playground</button></section>
    <section className="glass-panel rounded-2xl p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4"><div><div className="text-xs font-bold text-white flex items-center gap-2"><Trophy className="w-4 h-4 text-amber-300"/> Published practice bank: {practiceProblems.length.toLocaleString()} problems</div><p className="text-[10px] text-slate-500 mt-1 max-w-3xl">Problems are organized into reusable learning patterns with unique parameterized variants, visible samples, progressive hints, complexity notes, drafts, bookmarks and progress tracking. JavaScript samples run in the browser worker. C/C++ compilation and judged submissions use the configured secure runner; drafts remain available while it is offline.</p></div><button onClick={()=>{storage.setItem(`devmentor_copilot_prefill:${user?.uid || 'anonymous'}`,'Recommend my next coding practice problem based on my current project and what I have attempted.');onNavigate('ai_copilot');}} className="px-3 py-2 rounded-xl bg-violet-500/10 border border-violet-400/20 text-xs text-violet-100 flex items-center gap-2"><Sparkles className="w-4 h-4"/> Smart Recommendation</button></section>
  </div>;
};
