import React, { useState } from 'react';
import { BarChart3, Beaker, BookOpen, Boxes, Code2, FolderKanban, Orbit, Rocket, ShieldCheck } from 'lucide-react';
import type { ScreenId } from '../../types/blueprint';
import { DevMentorLogoIcon } from '../brand/DevMentorLogo';
import { SectionShell } from './LandingPrimitives';

type Node={label:string;screen:ScreenId;icon:React.ComponentType<{className?:string}>;detail:string;angle:number};
const nodes:Node[]=[
 {label:'Architecture',screen:'architecture_spec',icon:Boxes,detail:'Pages, components, APIs, data and access boundaries.',angle:0},
 {label:'Mentor AI',screen:'ai_copilot',icon:DevMentorLogoIcon,detail:'Project-aware explanation, debugging and guided engineering help.',angle:36},
 {label:'AI Lab',screen:'ai_lab',icon:Beaker,detail:'Safe prompt, structured-output and experimental AI workflows.',angle:72},
 {label:'Learn',screen:'learn',icon:BookOpen,detail:'Structured lessons connected to real developer skills.',angle:108},
 {label:'Practice',screen:'practice',icon:Code2,detail:'Coding problems, attempts, hints and saved progress.',angle:144},
 {label:'Skill Galaxy',screen:'skills',icon:Orbit,detail:'Evidence-backed learning and practice skill signals.',angle:180},
 {label:'Projects',screen:'projects',icon:FolderKanban,detail:'Switch and manage real DevMentor projects.',angle:216},
 {label:'Repository Health',screen:'repository_health',icon:ShieldCheck,detail:'Static repository evidence, findings and readiness signals.',angle:252},
 {label:'Analytics',screen:'analytics',icon:BarChart3,detail:'Real activity, submissions and project execution evidence.',angle:288},
 {label:'Deployment',screen:'deployment',icon:Rocket,detail:'Launch checks, environment guidance and release readiness.',angle:324},
];
export const DeveloperUniverse:React.FC<{onNavigate:(screen:ScreenId)=>void}>=({onNavigate})=>{
 const [selected,setSelected]=useState<Node>(nodes[0]);
 return <SectionShell id="universe" eyebrow="DEVELOPER UNIVERSE" title="Every DevMentor system connected around one project context" description="Hover, focus or select a node to inspect it. On smaller screens the same universe becomes a touch-friendly grid instead of a motion-heavy orbit.">
  <div className="landing-universe-layout">
   <div className="landing-universe" aria-label="DevMentor feature universe">
    <div className="landing-universe-rings" aria-hidden="true"><i/><i/><i/></div>
    <div className="landing-universe-core"><DevMentorLogoIcon className="w-7 h-7"/><strong>DevMentor AI</strong><span>Developer OS</span></div>
    {nodes.map(node=>{const Icon=node.icon;return <button key={node.label} style={{'--node-angle':`${node.angle}deg`} as React.CSSProperties} className={`landing-universe-node ${selected.label===node.label?'is-selected':''}`} onMouseEnter={()=>setSelected(node)} onFocus={()=>setSelected(node)} onClick={()=>onNavigate(node.screen)}><Icon className="w-4 h-4"/><span>{node.label}</span></button>})}
   </div>
   <div className="landing-universe-detail"><div className="landing-panel-label">SELECTED SYSTEM</div><h3>{selected.label}</h3><p>{selected.detail}</p><button onClick={()=>onNavigate(selected.screen)} className="landing-text-link">Open {selected.label} →</button></div>
  </div>
 </SectionShell>;
};
