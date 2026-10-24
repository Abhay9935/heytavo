import React, { useState } from 'react';
import { Bot, Cloud, Database, KeyRound, MonitorSmartphone, Server } from 'lucide-react';
import type { ScreenId } from '../../types/blueprint';
import { SectionShell } from './LandingPrimitives';

const arch=[
 {id:'react',label:'React Client',icon:MonitorSmartphone,detail:'User interface and developer workspace.',screen:'frontend_planner' as ScreenId,pos:'client'},
 {id:'api',label:'API Layer',icon:Server,detail:'Validated server boundary for trusted application actions.',screen:'backend_planner' as ScreenId,pos:'api'},
 {id:'auth',label:'Firebase Auth',icon:KeyRound,detail:'Authentication and identity for signed-in users.',screen:'auth_planner' as ScreenId,pos:'auth'},
 {id:'cloud',label:'Cloud Run',icon:Cloud,detail:'Secure backend/API execution for privileged operations.',screen:'deployment' as ScreenId,pos:'cloud'},
 {id:'ai',label:'Mentor AI',icon:Bot,detail:'Project-aware AI reasoning and generation through trusted server workflows.',screen:'ai_copilot' as ScreenId,pos:'ai'},
 {id:'db',label:'Firestore',icon:Database,detail:'Projects, progress and developer data with owner-scoped rules.',screen:'database_planner' as ScreenId,pos:'db'},
];
export const ArchitecturePreview:React.FC<{onNavigate:(screen:ScreenId)=>void}>=({onNavigate})=>{
 const [selected,setSelected]=useState(arch[0]);
 return <SectionShell id="architecture-preview" eyebrow="INTERACTIVE ARCHITECTURE PREVIEW" title="See the system before you build the system" description="This preview mirrors the kind of architecture DevMentor documents: client, identity, API execution, AI, deployment and persistence boundaries.">
  <div className="landing-architecture-wrap">
   <div className="landing-architecture-map">
    <svg viewBox="0 0 1000 520" className="landing-architecture-lines" aria-hidden="true"><path d="M110 260 H350 M520 260 H730 M430 185 V90 M430 335 V430 M820 185 V90 M820 335 V430 M520 430 H730"/><circle cx="110" cy="260" r="4"/><circle cx="350" cy="260" r="4"/><circle cx="730" cy="260" r="4"/></svg>
    <div className="landing-arch-user">USER</div>
    {arch.map(node=>{const Icon=node.icon;return <button key={node.id} className={`landing-arch-node landing-arch-${node.pos} ${selected.id===node.id?'is-active':''}`} onMouseEnter={()=>setSelected(node)} onFocus={()=>setSelected(node)} onClick={()=>onNavigate(node.screen)}><Icon className="w-5 h-5"/><strong>{node.label}</strong></button>})}
   </div>
   <aside className="landing-architecture-detail"><div className="landing-panel-label">ARCHITECTURE NODE</div><h3>{selected.label}</h3><p>{selected.detail}</p><button onClick={()=>onNavigate(selected.screen)} className="landing-text-link">Inspect in DevMentor →</button></aside>
  </div>
 </SectionShell>;
};
