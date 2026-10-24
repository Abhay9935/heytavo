import React, { useEffect, useState } from 'react';
import { Check, Sparkles } from 'lucide-react';
import type { ScreenId } from '../../types/blueprint';
import { GlowCard, Reveal, SectionShell } from './LandingPrimitives';

const outputs=['Product requirements','Application pages','Frontend architecture','Backend APIs','Database schema','Authentication','AI integration','Security','Testing strategy','Deployment plan'];
const example='Build an AI platform where students report campus problems and AI groups duplicate reports and assigns priority.';

export const IdeaDemo:React.FC<{onNavigate:(screen:ScreenId)=>void}>=({onNavigate})=>{
  const [idea,setIdea]=useState(example); const [count,setCount]=useState(0); const [running,setRunning]=useState(false);
  useEffect(()=>{if(!running)return; if(count>=outputs.length){setRunning(false);return;} const timer=window.setTimeout(()=>setCount(c=>c+1),220);return()=>window.clearTimeout(timer);},[running,count]);
  const analyze=()=>{setCount(0);setRunning(true);};
  return <SectionShell id="idea-demo" eyebrow="INTERACTIVE BLUEPRINT DEMO" title="From one idea to a complete development blueprint" description="This landing demo is deterministic and does not call Mentor AI or create Firestore data. It shows the real categories DevMentor already plans for a project.">
    <div className="grid lg:grid-cols-[.92fr_1.08fr] gap-5 items-stretch">
      <Reveal><GlowCard className="p-5 sm:p-6 h-full"><div className="landing-panel-label"><Sparkles className="w-4 h-4"/> INPUT / PRODUCT IDEA</div><textarea aria-label="Example product idea" value={idea} onChange={e=>setIdea(e.target.value)} className="landing-idea-input"/><div className="flex flex-wrap items-center gap-3 mt-4"><button onClick={analyze} disabled={running||!idea.trim()} className="landing-analyze-button"><Sparkles className={`w-4 h-4 ${running?'animate-spin':''}`}/>{running?'Analyzing blueprint…':'Analyze with DevMentor'}</button><span className="text-[10px] text-slate-600">No API request · visual demo only</span></div></GlowCard></Reveal>
      <Reveal delay={90}><GlowCard className="p-5 sm:p-6 min-h-[430px]"><div className="flex items-center justify-between gap-3"><div className="landing-panel-label">BLUEPRINT OUTPUT</div><div className="text-[10px] font-mono text-cyan-300">{count}/{outputs.length} systems mapped</div></div><div className="landing-blueprint-output mt-5">{outputs.map((item,index)=><div key={item} className={`landing-output-row ${index<count?'is-ready':''}`}><span className="landing-output-icon">{index<count?<Check className="w-3.5 h-3.5"/>:<i/>}</span><div><strong>{item}</strong><small>{index<count?'Mapped into the project blueprint':'Waiting for analysis'}</small></div><span>{String(index+1).padStart(2,'0')}</span></div>)}</div><button onClick={()=>onNavigate('architecture_spec')} className="landing-text-link mt-5" disabled={count===0}>Open Architecture →</button></GlowCard></Reveal>
    </div>
  </SectionShell>;
};
