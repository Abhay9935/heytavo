import React, { useState } from 'react';
import { Blocks, Bot, BrainCircuit, CheckCircle2, GraduationCap, Lightbulb, Rocket, ShieldCheck } from 'lucide-react';
import type { ScreenId } from '../../types/blueprint';
import { GlowCard, SectionShell } from './LandingPrimitives';

type Stage={id:string;title:string;icon:React.ComponentType<{className?:string}>;screen:ScreenId;description:string;items:string[]};
const stages:Stage[]=[
{id:'idea',title:'IDEA',icon:Lightbulb,screen:'create_project',description:'Turn a rough concept into a structured product brief.',items:['Problem','Users','Core features','Technical constraints']},
{id:'architecture',title:'ARCHITECTURE',icon:Blocks,screen:'architecture_spec',description:'Map the system before code becomes expensive to change.',items:['Pages','API contracts','Database','Authentication','System design']},
{id:'build',title:'BUILD',icon:BrainCircuit,screen:'roadmap',description:'Execute in ordered, verifiable increments.',items:['Roadmap','Vibe Workspace','Prompts','AI tools']},
{id:'mentor',title:'MENTOR AI',icon:Bot,screen:'ai_copilot',description:'Get project-aware help without losing engineering context.',items:['Explain code','Debug','Guided mode','Architecture assistance']},
{id:'test',title:'TEST',icon:CheckCircle2,screen:'testing',description:'Verify behavior before assuming the feature works.',items:['QA plan','Test cases','Coding practice','Failure review']},
{id:'secure',title:'SECURE',icon:ShieldCheck,screen:'security',description:'Review trust boundaries, ownership, secrets and deployment risk.',items:['Repository Health','Secret checks','Authentication review','Security rules']},
{id:'deploy',title:'DEPLOY',icon:Rocket,screen:'deployment',description:'Move from local success to production readiness.',items:['Production checklist','Firebase','Cloud Run','Deployment guidance']},
{id:'grow',title:'GROW',icon:GraduationCap,screen:'skills',description:'Use what you build to strengthen the developer behind it.',items:['Academy','Coding Practice','Skill Galaxy','Achievements','Analytics']},
];
export const DeveloperPipeline:React.FC<{onNavigate:(screen:ScreenId)=>void}>=({onNavigate})=>{
 const [active,setActive]=useState(1); const stage=stages[active]; const Icon=stage.icon;
 return <SectionShell id="workflow" eyebrow="DEVELOPER WORKFLOW" title="One system from idea to engineering growth" description="Select any stage to see what DevMentor owns there. Every destination below maps to an existing product surface.">
  <div className="landing-workflow-layout">
   <div className="landing-workflow-rail" role="tablist" aria-label="DevMentor workflow stages">{stages.map((item,index)=>{const StageIcon=item.icon;return <button key={item.id} role="tab" aria-selected={active===index} onClick={()=>setActive(index)} className={active===index?'is-active':''}><span><StageIcon className="w-4 h-4"/></span><strong>{item.title}</strong>{index<stages.length-1&&<i/>}</button>})}</div>
   <GlowCard className="landing-workflow-detail"><div className="landing-workflow-index">0{active+1}</div><div className="landing-panel-label"><Icon className="w-4 h-4"/>{stage.title}</div><h3>{stage.description}</h3><div className="landing-workflow-items">{stage.items.map(item=><span key={item}>{item}</span>)}</div><button onClick={()=>onNavigate(stage.screen)} className="landing-text-link">Open {stage.title.toLowerCase()} workspace →</button></GlowCard>
  </div>
 </SectionShell>;
};
