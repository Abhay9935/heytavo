import { userFacingError } from '../../utils/userFacingError';
import { storage } from '../../utils/browserStorage';
import React, { useMemo, useState } from 'react';
import { Code2, Copy, FileCode2, Monitor, Play, Send, Smartphone, Sparkles, Tablet, TestTube2, WandSparkles } from 'lucide-react';
import type { Project } from '../../types/blueprint';
import { DevMentorLogoIcon } from '../brand/DevMentorLogo';
import { useAuth } from '../../firebase/authContext';
import { recordActivity } from '../../utils/activityStore';

type DraftFile={name:string;language:string;content:string};
type Device='desktop'|'tablet'|'mobile';

const escapeHtml=(value:string)=>value.replace(/[&<>"']/g,(char)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));

const starterFiles=(project:Project):DraftFile[]=>[
  {name:'index.html',language:'html',content:`<main class="app-shell">\n  <section class="hero">\n    <p class="eyebrow">LOCAL VIBE WORKSPACE</p>\n    <h1>${escapeHtml(project.title)}</h1>\n    <p>${escapeHtml(project.appIdea)}</p>\n    <button id="primary-action">Try primary action</button>\n    <p id="status" class="status">Ready.</p>\n  </section>\n</main>`},
  {name:'styles.css',language:'css',content:`* { box-sizing: border-box; }\nbody { margin: 0; min-height: 100vh; font-family: Inter, system-ui, sans-serif; background: #070b16; color: #e5e7eb; }\n.app-shell { min-height: 100vh; display: grid; place-items: center; padding: 32px; }\n.hero { width: min(720px, 100%); padding: 32px; border: 1px solid rgba(255,255,255,.1); border-radius: 24px; background: rgba(15,23,42,.78); }\n.eyebrow { font-size: 11px; letter-spacing: .18em; color: #67e8f9; }\nh1 { margin: 10px 0; font-size: clamp(32px, 8vw, 64px); }\np { color: #94a3b8; line-height: 1.65; }\nbutton { border: 0; border-radius: 12px; padding: 12px 16px; background: #7c3aed; color: white; font-weight: 700; cursor: pointer; }\n.status { margin-top: 14px; font-size: 12px; }`},
  {name:'script.js',language:'javascript',content:`const button = document.querySelector('#primary-action');\nconst status = document.querySelector('#status');\nbutton?.addEventListener('click', () => {\n  status.textContent = 'Interaction works in this local preview.';\n});`},
];

const extractCode=(text:string)=>text.match(/```(?:html|css|javascript|js|tsx|jsx|ts)?\s*\n([\s\S]*?)```/i)?.[1]?.trim()||'';

export const VibeWorkspaceScreen:React.FC<{project:Project}>=({project})=>{
  const {user}=useAuth();
  const storageKey=`devmentor_vibe_workspace:${user?.uid||'anonymous'}:${project.id}`;
  const [files,setFiles]=useState<DraftFile[]>(()=>{try{const saved=JSON.parse(storage.getItem(storageKey)||'null');return Array.isArray(saved)&&saved.length&&saved.every((file: unknown)=>file&&typeof file==='object'&&'name' in file&&typeof file.name==='string'&&'content' in file&&typeof file.content==='string'&&'language' in file&&typeof file.language==='string')?saved:starterFiles(project);}catch{return starterFiles(project);}});
  const [activeName,setActiveName]=useState('index.html');
  const [device,setDevice]=useState<Device>('desktop');
  const [assistant,setAssistant]=useState('');
  const [loading,setLoading]=useState(false);
  const [storageError,setStorageError]=useState('');
  const active=files.find((file)=>file.name===activeName)||files[0];
  const html=files.find((file)=>file.name==='index.html')?.content||'';
  const css=files.find((file)=>file.name==='styles.css')?.content||'';
  const js=files.find((file)=>file.name==='script.js')?.content||'';
  const nonce=document.querySelector<HTMLMetaElement>('meta[name="devmentor-csp-nonce"]')?.content||'';
  const srcDoc=useMemo(()=>`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body>${html}<script nonce="${nonce}">${js.replace(/<\/script/gi,'<\\/script')}<\/script></body></html>`,[html,css,js,nonce]);
  const width=device==='desktop'?'100%':device==='tablet'?'768px':'390px';

  const updateFile=(content:string)=>{const next=files.map((file)=>file.name===active.name?{...file,content}:file);setFiles(next);if(!storage.setItem(storageKey,JSON.stringify(next)))setStorageError('Draft updated in memory. Browser storage is unavailable; copy your work before closing this session.');};
  const ask=async(action:string)=>{setLoading(true);setAssistant('');try{const token=user?await user.getIdToken():null;const res=await fetch('/api/project-assistant',{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},body:JSON.stringify({project,copilotMode:'guided',contextPage:'Vibe Workspace · Local Draft',conversation:[],message:`${action} this browser-local draft. This is NOT the real repository, so do not claim to edit repository files or deploy anything.\n\nFile: ${active.name}\nLanguage: ${active.language}\n\n${active.content.slice(0,14000)}\n\nIf you propose replacement code, return one fenced code block for this file and then short verification steps.`})});const data=await res.json();if(!res.ok||!data.success)throw new Error(data.error||'Mentor AI request failed.');setAssistant(data.answer||'No result returned.');if(user?.uid)recordActivity(user.uid,{type:'ai',title:`Vibe Workspace: ${action}`,detail:active.name,projectId:project.id,screen:'vibe_workspace',severity:'info'});}catch(e:any){setAssistant(userFacingError(e, 'Mentor AI request failed.'))}finally{setLoading(false)}};
  const returnedCode=extractCode(assistant);

  return <div className="max-w-[1500px] mx-auto pb-14 space-y-4">
    {storageError&&<p role="alert" className="text-xs text-amber-200">{storageError}</p>}
    <header className="rounded-[30px] border border-cyan-400/15 bg-[radial-gradient(circle_at_88%_10%,rgba(34,211,238,.12),transparent_30%),rgba(2,6,23,.96)] p-6"><div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4"><div><div className="text-[10px] uppercase tracking-[.24em] text-cyan-300">BEGINNER VIBE CODING WORKSPACE</div><h1 className="text-3xl font-bold text-white mt-2">Build, preview, ask, verify.</h1><p className="text-xs text-slate-400 mt-2 max-w-3xl leading-6">These are browser-local experiment files for safe vibe coding and preview. They are <strong className="text-amber-200">not your real repository filesystem</strong>. Changes here do not modify GitHub, Desktop files, Firebase deployment, or production code.</p></div><div className="rounded-2xl border border-amber-400/12 bg-amber-500/[.025] p-4 text-[10px] text-amber-100 max-w-[300px]">Local draft mode · autosaves in this browser · preview is sandboxed · copy reviewed code into the real project only when you choose.</div></div></header>

    <div className="grid xl:grid-cols-[190px_minmax(0,1fr)_360px] gap-4 min-h-[620px]">
      <aside className="rounded-3xl border border-white/6 bg-black/15 p-3"><div className="flex items-center gap-2 text-[10px] uppercase text-slate-600 px-2 py-2"><FileCode2 className="w-4 h-4 text-cyan-300"/> Local files</div><div className="space-y-1 mt-1">{files.map((file)=><button key={file.name} onClick={()=>setActiveName(file.name)} className={`w-full rounded-xl p-3 text-left font-mono text-[10px] border ${active.name===file.name?'border-cyan-400/20 bg-cyan-500/7 text-cyan-100':'border-transparent text-slate-500 hover:bg-white/[.025]'}`}>{file.name}<div className="text-[8px] text-slate-700 mt-1">browser draft</div></button>)}</div></aside>

      <section className="rounded-3xl border border-white/6 bg-[#050814] overflow-hidden flex flex-col"><div className="h-11 border-b border-white/5 px-4 flex items-center justify-between"><code className="text-[10px] text-cyan-200">{active.name}</code><span className="text-[8px] uppercase text-slate-700">{active.language}</span></div><textarea value={active.content} onChange={(e)=>updateFile(e.target.value)} spellCheck={false} className="flex-1 min-h-[560px] resize-none bg-transparent p-4 font-mono text-xs leading-6 text-slate-200 outline-none"/></section>

      <aside className="rounded-3xl border border-white/6 bg-black/15 p-4 flex flex-col"><div className="flex items-center gap-2 text-xs font-bold text-white"><DevMentorLogoIcon className="w-4 h-4"/> Mentor AI for selected draft</div><div className="grid grid-cols-2 gap-2 mt-4">{[['Explain','Explain'],['Debug','Debug'],['Improve','Improve'],['Generate tests','Generate tests for']].map(([label,action])=><button key={label} onClick={()=>ask(action)} disabled={loading} className="min-h-10 rounded-xl border border-white/5 bg-slate-950/60 text-[10px] text-slate-300 disabled:opacity-40"><Sparkles className="w-3.5 h-3.5 inline mr-1.5 text-fuchsia-300"/>{label}</button>)}</div><div className="mt-4 flex-1 min-h-[300px] rounded-2xl border border-white/5 bg-[#050814] p-4 whitespace-pre-wrap text-[10px] leading-5 text-slate-400 overflow-auto">{loading?'Mentor AI is reviewing this local draft…':assistant||'Choose Explain, Debug, Improve, or Generate tests. Mentor AI receives only the selected local draft plus project context.'}</div>{returnedCode&&<button onClick={()=>updateFile(returnedCode)} className="mt-3 px-3 py-2.5 rounded-xl border border-fuchsia-400/15 bg-fuchsia-500/7 text-[10px] text-fuchsia-100"><WandSparkles className="w-3.5 h-3.5 inline mr-1.5"/>Use returned code in local draft</button>}</aside>
    </div>

    <section className="rounded-3xl border border-white/6 bg-black/15 p-5"><div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"><div><div className="flex items-center gap-2 text-sm font-bold text-white"><Play className="w-4 h-4 text-emerald-300"/> Live local preview</div><p className="text-[10px] text-slate-600 mt-1">HTML/CSS/JavaScript only. Other frameworks/languages are not pretending to execute here.</p></div><div className="flex gap-1 rounded-xl border border-white/5 bg-black/20 p-1">{([['desktop',Monitor],['tablet',Tablet],['mobile',Smartphone]] as const).map(([id,Icon])=><button key={id} onClick={()=>setDevice(id)} className={`w-10 h-8 rounded-lg grid place-items-center ${device===id?'bg-emerald-500/10 text-emerald-200':'text-slate-600'}`} aria-label={`${id} preview`}><Icon className="w-4 h-4"/></button>)}</div></div><div className="mt-4 bg-slate-900/70 rounded-2xl border border-white/5 p-3 overflow-auto"><iframe title="Local Vibe Workspace preview" sandbox="allow-scripts" srcDoc={srcDoc} style={{width,maxWidth:'100%',height:'520px',margin:'0 auto',display:'block',border:'0',borderRadius:'16px',background:'white'}}/></div><div className="grid sm:grid-cols-3 gap-2 mt-4"><button onClick={()=>ask('Review the rendered UI structure and code for hierarchy, responsiveness and visible UX risks. You cannot see the live iframe pixels, so base this only on the supplied source and say that clearly.')} className="px-3 py-2.5 rounded-xl border border-cyan-400/12 text-[10px] text-cyan-100">Review UI source</button><button onClick={()=>ask('Check the selected draft for accessibility problems and propose concrete improvements with verification steps.')} className="px-3 py-2.5 rounded-xl border border-violet-400/12 text-[10px] text-violet-100">Check accessibility</button><button onClick={()=>ask('Check this local draft for responsive layout problems at desktop, tablet and mobile widths. Explain what to change and how to verify it in the preview controls.')} className="px-3 py-2.5 rounded-xl border border-emerald-400/12 text-[10px] text-emerald-100">Check responsiveness</button></div></section>
  </div>;
};
