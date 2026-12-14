import { userFacingError } from '../../utils/userFacingError';
import React, { useEffect, useMemo, useState } from 'react';
import { TerminalSquare, Copy, Check, Save, SlidersHorizontal, Braces, FileText, Sparkles, ListChecks, Lightbulb, ShieldCheck } from 'lucide-react';
import type { Project } from '../../types/blueprint';
import { useAuth } from '../../firebase/authContext';
import { getGeneratedPrompts, recordGeneratedPrompt, type SavedPromptContract } from '../../firebase/firestoreService';
import { copyTextSafely } from '../../utils/copyText';

type Task='architecture'|'ui'|'coding'|'backend'|'database'|'debug'|'security'|'testing'|'deployment';
const tasks:Record<Task,{label:string;role:string;tools:string[]}>= {
  architecture:{label:'Architecture / planning',role:'senior software architect',tools:['ChatGPT','HeyTavo','Claude']},
  ui:{label:'UI / prototype',role:'product UI/UX engineer',tools:['v0','Lovable','HeyTavo','ChatGPT']},
  coding:{label:'Code / refactor',role:'repository-aware software engineer',tools:['Cursor','GitHub Copilot','Windsurf','ChatGPT','HeyTavo']},
  backend:{label:'Backend / API',role:'backend engineer',tools:['Cursor','ChatGPT','HeyTavo','Claude']},
  database:{label:'Database / schema',role:'database architect',tools:['ChatGPT','HeyTavo','Claude']},
  debug:{label:'Debug / fix',role:'debugging engineer',tools:['Cursor','ChatGPT','HeyTavo','Claude']},
  security:{label:'Security review',role:'application security reviewer',tools:['ChatGPT','HeyTavo','Claude','GitHub Copilot']},
  testing:{label:'Tests / QA',role:'test automation engineer',tools:['Cursor','GitHub Copilot','ChatGPT','HeyTavo']},
  deployment:{label:'Deployment / release',role:'release engineer',tools:['ChatGPT','HeyTavo','Claude']},
};

export const PromptGeneratorScreen:React.FC<{project:Project}>=({project})=>{
  const {user}=useAuth();
  const [task,setTask]=useState<Task>('coding');
  const [tool,setTool]=useState(tasks.coding.tools[0]);
  const [goal,setGoal]=useState('Improve one feature without breaking existing working behavior.');
  const [constraints,setConstraints]=useState('Keep changes minimal; preserve authentication and security boundaries; run type/build checks.');
  const [format,setFormat]=useState('Implementation + changed files + verification checklist');
  const [prompt,setPrompt]=useState('');
  const [copied,setCopied]=useState(false);
  const [saved,setSaved]=useState(false);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  const [history,setHistory]=useState<SavedPromptContract[]>([]);
  const [historyLoading,setHistoryLoading]=useState(true);
  const [loadAttempt,setLoadAttempt]=useState(0);
  useEffect(()=>{let active=true;setHistoryLoading(true);if(!user?.uid){setHistoryLoading(false);return;}getGeneratedPrompts(user.uid,project.id).then(rows=>{if(active)setHistory(rows);}).catch(error=>{if(active)setError(userFacingError(error,'Saved prompts could not be loaded. Retry to reconnect.'));}).finally(()=>{if(active)setHistoryLoading(false);});return()=>{active=false;};},[user?.uid,project.id,loadAttempt]);
  const curated=project.blueprint.promptGenerator||[];
  const stack=project.blueprint.overview.recommendedStack;
  const available=useMemo(()=>tasks[task].tools,[task]);
  const promptAnatomy=['Role — who the AI should behave like','Context — project, stack, existing behavior and constraints','Task — one concrete outcome','Boundaries — what must not change or be invented','Output contract — exact format/files/checklist expected','Verification — typecheck/build/test/manual proof before completion'];
  const qualityChecks=['Specific goal instead of “make it better”','Relevant project context is included','Security and secret boundaries are explicit','AI is told to inspect existing context before replacement','Expected output format is unambiguous','Verification steps are required','Assumptions must be stated instead of silently invented'];
  const changeTask=(next:Task)=>{setTask(next);setTool(tasks[next].tools[0]);setPrompt('');setSaved(false)};
  const generate=()=>{setSaved(false);setError('');setPrompt(`You are a ${tasks[task].role} working on an EXISTING project.\n\nPROJECT CONTEXT\nName: ${project.title}\nGoal: ${project.appIdea}\nExperience: ${project.experienceLevel}\nFrontend: ${stack.frontend}\nBackend: ${stack.backend}\nDatabase: ${stack.database}\nAuthentication: ${project.needsLogin?stack.auth:'Not required'}\nAI feature: ${project.needsAI?'Required':'Not required'}\n\nTASK\n${goal.trim()}\n\nTARGET TOOL / WORKFLOW\n${tool}\n\nCONSTRAINTS\n${constraints.trim()}\n- Inspect existing code/context before proposing replacements.\n- Do not invent files, APIs, database fields, credentials, or completed work.\n- Keep secrets and privileged authorization outside public client code.\n- Handle loading, empty, validation, and failure states when relevant.\n- Preserve unrelated working features.\n\nOUTPUT CONTRACT\n${format.trim()}\nState assumptions separately. End with exact verification steps.`);};
  const copy=async()=>{if(!prompt)return;const ok=await copyTextSafely(prompt);if(!ok){setError('Copy is unavailable. Select the prompt text to copy it manually.');return;}setCopied(true);setTimeout(()=>setCopied(false),1200)};
  const save=async()=>{if(!prompt||!user?.uid||saving)return;setSaving(true);setError('');try{await recordGeneratedPrompt(user.uid,project.id,prompt,task,tool,`${tasks[task].label}: ${goal.trim().slice(0,90)}`);setSaved(true);setLoadAttempt(value=>value+1);}catch(error){setError(userFacingError(error,'This prompt could not be saved. Please retry.'));}finally{setSaving(false)}};

  return <div className="min-w-0 w-full max-w-7xl mx-auto pt-4 pb-14 space-y-5">
    {error&&<div role="alert" className="rounded-xl border border-ui-warning/25 p-3 text-xs text-ui-warning">{error} <button className="underline" onClick={()=>{setError('');setLoadAttempt(value=>value+1);}}>Retry loading prompts</button></div>}
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h2 className="flex items-center gap-2 text-xl font-bold tracking-tight text-ui-ink"><TerminalSquare className="size-5 text-ui-accent" /> Prompt Studio</h2>
        <p className="mt-1 text-sm text-ui-muted">Create a separate prompt for a single task in this project.</p>
      </div>
    </header>
    <details className="rounded-2xl border border-ui-line bg-ui-panel">
      <summary className="p-4 text-sm font-semibold text-ui-body">How to write and check a prompt</summary>
    <section className="grid md:grid-cols-2 gap-4 px-3 pb-3"><div className="rounded-3xl border border-ui-accent/25 bg-indigo-500/[.025] p-5"><div className="flex items-center gap-2 text-xs font-bold text-ui-ink"><Lightbulb className="w-4 h-4 text-ui-accent"/> Prompt anatomy</div><div className="grid sm:grid-cols-2 gap-2 mt-4">{promptAnatomy.map((x,i)=><div key={x} className="rounded-xl border border-ui-line bg-ui-inset p-3 text-[10px] text-ui-muted"><span className="text-ui-accent mr-2">{i+1}.</span>{x}</div>)}</div></div><div className="rounded-3xl border border-ui-success/25 bg-emerald-500/[.025] p-5"><div className="flex items-center gap-2 text-xs font-bold text-ui-ink"><ListChecks className="w-4 h-4 text-ui-success"/> Quality checklist</div><div className="space-y-2 mt-4">{qualityChecks.map(x=><div key={x} className="text-[10px] text-ui-muted">• {x}</div>)}</div></div></section>
    </details>
    <div className="grid xl:grid-cols-[300px_minmax(0,1fr)] gap-4"><aside className="space-y-4"><section className="rounded-3xl border border-ui-line bg-ui-inset p-5"><div className="flex items-center gap-2 text-xs font-bold text-ui-ink"><SlidersHorizontal className="w-4 h-4 text-ui-accent"/> Prompt controls</div><label className="block mt-4"><span className="text-[9px] uppercase text-ui-muted">Task type</span><select value={task} onChange={e=>changeTask(e.target.value as Task)} className="mt-1.5 w-full rounded-xl bg-ui-panel border border-ui-line p-2.5 text-xs text-ui-body">{Object.entries(tasks).map(([id,x])=><option key={id} value={id}>{x.label}</option>)}</select></label><label className="block mt-3"><span className="text-[9px] uppercase text-ui-muted">Target AI tool</span><select value={tool} onChange={e=>setTool(e.target.value)} className="mt-1.5 w-full rounded-xl bg-ui-panel border border-ui-line p-2.5 text-xs text-ui-body">{available.map(x=><option key={x}>{x}</option>)}</select></label></section><section className="rounded-3xl border border-ui-line bg-ui-inset p-5"><div className="flex items-center gap-2 text-xs font-bold text-ui-ink"><Braces className="w-4 h-4 text-ui-accent-secondary"/> Project context used</div><div className="space-y-2 mt-3 text-[10px] text-ui-muted">{[['Frontend',stack.frontend],['Backend',stack.backend],['Database',stack.database],['Auth',project.needsLogin?stack.auth:'Not required']].map(([a,b])=><div key={a} className="rounded-xl border border-ui-line p-2.5"><span className="text-ui-muted">{a}:</span> {b}</div>)}</div></section></aside>
      <div className="rounded-3xl border border-ui-line bg-ui-panel p-5"><div className="grid md:grid-cols-2 gap-3"><Field label="Exact goal" value={goal} set={setGoal}/><Field label="Constraints" value={constraints} set={setConstraints}/></div><label className="block mt-3"><span className="text-[9px] uppercase text-ui-muted">Required output format</span><input value={format} onChange={e=>setFormat(e.target.value)} className="mt-1.5 w-full rounded-xl bg-ui-inset border border-ui-line px-3 py-2.5 text-xs text-ui-ink"/></label><button onClick={generate} className="mt-4 px-4 py-2.5 rounded-xl bg-ui-solid text-xs font-semibold text-ui-on-solid flex items-center gap-2"><Sparkles className="w-4 h-4"/> Generate Prompt Contract</button><div className="mt-5 min-h-44 rounded-2xl bg-ui-inset border border-ui-line p-5"><div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2 text-[10px] uppercase text-ui-muted"><FileText className="w-4 h-4 text-ui-accent"/> Generated prompt</div>{prompt&&<div className="flex gap-2"><button onClick={copy} className="px-3 py-1.5 rounded-lg border border-ui-line text-[10px] text-ui-body flex items-center gap-1.5">{copied?<Check className="w-3.5 h-3.5 text-ui-success"/>:<Copy className="w-3.5 h-3.5"/>}{copied?'Copied':'Copy'}</button><button onClick={save} disabled={!user||saving||saved} className="px-3 py-1.5 rounded-lg border border-ui-accent/25 text-[10px] text-ui-accent flex items-center gap-1.5 disabled:opacity-40"><Save className="w-3.5 h-3.5"/>{saving?'Saving…':saved?'Saved':'Save'}</button></div>}</div><pre className="mt-4 whitespace-pre-wrap [overflow-wrap:anywhere] text-xs leading-6 text-ui-body">{prompt||'Your generated prompt will appear here.'}</pre></div></div></div>
    <section className="rounded-3xl border border-ui-line bg-ui-inset p-5"><h2 className="text-sm font-bold text-ui-ink">Saved prompt contracts</h2>{historyLoading?<p role="status" className="mt-3 text-xs text-ui-muted">Loading saved prompts…</p>:history.length?<div className="mt-4 grid gap-3 md:grid-cols-2">{history.map(row=><button key={row.id} className="min-w-0 rounded-xl border border-ui-line p-4 text-left" onClick={()=>{setPrompt(row.prompt);setSaved(false);}}><strong className="break-words text-xs text-ui-ink">{row.title}</strong><p className="mt-2 text-xs text-ui-muted">{row.targetTool} · {row.category}</p></button>)}</div>:<p className="mt-3 text-xs text-ui-muted">No saved prompts yet. Generate a contract and choose Save.</p>}</section>
    {curated.length>0&&<section className="rounded-3xl border border-ui-line bg-ui-inset p-5"><div className="text-xs font-bold text-ui-ink">Blueprint prompt library</div><div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3 mt-4">{curated.map(x=><button key={x.id} onClick={()=>{setPrompt(x.promptContent);setSaved(false);}} className="rounded-2xl border border-ui-line bg-ui-panel p-4 text-left"><div className="text-[9px] text-ui-accent uppercase">{x.category}</div><div className="text-xs font-semibold text-ui-ink mt-2">{x.title}</div><div className="text-[9px] text-ui-muted mt-2">{x.targetTool}</div></button>)}</div></section>}
  </div>;
};
const Field=({label,value,set}:{label:string;value:string;set:(v:string)=>void})=><label className="block"><span className="text-[9px] uppercase text-ui-muted">{label}</span><textarea value={value} onChange={e=>set(e.target.value)} className="mt-1.5 w-full min-h-[105px] rounded-xl bg-ui-inset border border-ui-line p-3 text-xs text-ui-ink"/></label>;
