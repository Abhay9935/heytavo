import React, { useEffect, useState } from 'react';
import { TerminalSquare } from 'lucide-react';
import type { ScreenId } from '../../types/blueprint';
import { Reveal, SectionShell } from './LandingPrimitives';

const lines=['> analyzing product idea...','✓ user requirements identified','✓ architecture generated','✓ routes documented','✓ database modeled','✓ authentication strategy created','✓ AI workflow configured','✓ security requirements checked','✓ testing strategy generated','✓ deployment plan ready','> developer workspace ready'];
export const SystemTerminal:React.FC<{onNavigate:(screen:ScreenId)=>void}>=({onNavigate})=>{
 const [visible,setVisible]=useState(1);
 useEffect(()=>{if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){setVisible(lines.length);return;} const id=window.setInterval(()=>setVisible(v=>v>=lines.length?v:v+1),420);return()=>window.clearInterval(id);},[]);
 return <SectionShell id="terminal" eyebrow="LIVE DEVMENTOR TERMINAL" title="Watch the operating system assemble a development path" description="A progressive visualization of the existing planning pipeline—not a fake terminal connected to your machine.">
  <Reveal><div className="landing-terminal"><div className="landing-terminal-bar"><span/><span/><span/><strong><TerminalSquare className="w-3.5 h-3.5"/> devmentor://system</strong></div><div className="landing-terminal-body"><div className="text-[10px] tracking-[.22em] text-violet-300 mb-5">DEVMENTOR SYSTEM</div>{lines.map((line,index)=><div key={line} className={`landing-terminal-line ${index<visible?'is-visible':''} ${line.startsWith('✓')?'is-success':''}`}>{line}</div>)}<span className="landing-terminal-cursor"/></div><div className="landing-terminal-footer"><span>Blueprint visualization complete</span><button onClick={()=>onNavigate('dashboard')}>Launch Workspace →</button></div></div></Reveal>
 </SectionShell>;
};
