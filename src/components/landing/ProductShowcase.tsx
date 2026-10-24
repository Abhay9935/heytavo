import React, { useState } from 'react';
import { BarChart3, BookOpen, Boxes, Code2, FolderKanban, ShieldCheck } from 'lucide-react';
import type { ScreenId } from '../../types/blueprint';
import { GlowCard, SectionShell } from './LandingPrimitives';

type Tab='Architect'|'Build'|'Learn'|'Practice'|'Secure'|'Grow';
const meta:Record<Tab,{screen:ScreenId;icon:React.ComponentType<{className?:string}>;copy:string}>={
 Architect:{screen:'architecture_spec',icon:Boxes,copy:'Architecture & Spec turns requirements into pages, APIs, data, access and system boundaries.'},
 Build:{screen:'roadmap',icon:FolderKanban,copy:'Projects, adaptive roadmap tasks and Vibe Workspace turn the blueprint into ordered execution.'},
 Learn:{screen:'learn',icon:BookOpen,copy:'Academy connects structured lessons to the technologies and concepts a developer actually needs.'},
 Practice:{screen:'practice',icon:Code2,copy:'Coding Practice records real attempts, public sample results, hints and topic evidence.'},
 Secure:{screen:'repository_health',icon:ShieldCheck,copy:'Repository Health analyzes real repository evidence and separates static findings from policy and QA.'},
 Grow:{screen:'skills',icon:BarChart3,copy:'Skill Galaxy, Analytics and Achievements convert real activity into transparent growth evidence.'},
};
export const ProductShowcase:React.FC<{onNavigate:(screen:ScreenId)=>void}>=({onNavigate})=>{
 const [tab,setTab]=useState<Tab>('Architect'); const current=meta[tab]; const Icon=current.icon;
 return <SectionShell id="product" eyebrow="PRODUCT SHOWCASE" title="One Developer OS. Every stage of software creation." description="Each tab previews a different existing DevMentor system instead of repeating the same dashboard surface.">
  <div className="landing-product-tabs" role="tablist">{(Object.keys(meta) as Tab[]).map(item=><button role="tab" aria-selected={tab===item} key={item} onClick={()=>setTab(item)} className={tab===item?'is-active':''}>{item}</button>)}</div>
  <GlowCard className="landing-product-preview">
   <div className="landing-product-copy"><div className="landing-panel-label"><Icon className="w-4 h-4"/>{tab.toUpperCase()}</div><h3>{tab}</h3><p>{current.copy}</p><button onClick={()=>onNavigate(current.screen)} className="landing-text-link">Open real {tab} experience →</button></div>
   <div className={`landing-mock-ui landing-mock-${tab.toLowerCase()}`}>
    {tab==='Architect'&&<><MockHeader title="Architecture & Spec" tag="Project-specific"/><div className="landing-mock-grid">{['Pages','Frontend','Backend APIs','Database','Authentication','UI/UX'].map((x,i)=><div key={x}><span>0{i+1}</span><strong>{x}</strong><small>{i===0?'Routes generated from requirements':i===2?'Contracts generated per project':'Saved project specification'}</small></div>)}</div></>}
    {tab==='Build'&&<><MockHeader title="Development Roadmap" tag="Saved progress"/><div className="landing-roadmap-mini">{['Requirements','Architecture','Build','Verify'].map((name,i)=><div key={name}><i/><span>Phase {i+1}</span><strong>{name}</strong><small>Project-specific tasks</small></div>)}</div></>}
    {tab==='Learn'&&<><MockHeader title="Academy" tag="Project-aware"/><div className="landing-course-mini">{['Frontend foundations','Firebase & Auth','Testing & Deployment'].map((x,i)=><div key={x}><BookOpen className="w-4 h-4"/><strong>{x}</strong><span>{i===0?'Start here':'Recommended next'}</span></div>)}</div></>}
    {tab==='Practice'&&<><MockHeader title="Coding Practice" tag="Evidence saved"/><div className="landing-code-mini"><code>function solve(input) {'{'}<br/>  // your solution<br/>  return result;<br/>{'}'}</code><div><span>Public samples</span><strong>Run before submit</strong></div></div></>}
    {tab==='Secure'&&<><MockHeader title="Repository Health" tag="Evidence only"/><div className="landing-health-mini">{['Security','Testing','Dependencies','Deployment readiness'].map((x,i)=><div key={x}><span>{x}</span><strong>{i===0?'Needs scan':'Not verified'}</strong></div>)}</div></>}
    {tab==='Grow'&&<><MockHeader title="Developer Intelligence" tag="Activity-backed"/><div className="landing-growth-mini">{['Skills','Achievements','Analytics'].map((x,i)=><div key={x}><span>{x}</span><strong>{i===0?'Evidence graph':i===1?'Milestones':'Timeline'}</strong></div>)}</div></>}
   </div>
  </GlowCard>
 </SectionShell>;
};
const MockHeader=({title,tag}:{title:string;tag:string})=><div className="landing-mock-header"><span/><strong>{title}</strong><small>{tag}</small></div>;
