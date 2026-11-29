import {EMPTY_PROJECT_ID} from '../../data/emptyProject';
import {DesignLibrary} from '../designs/DesignLibrary';
import { DesignDirection } from '../playbook/DesignDirection';
import { getProductPlan } from '../../project/productPlan';
import '../../styles/playbook.css';
import { copyTextSafely } from '../../utils/copyText';
import { storage } from '../../utils/browserStorage';
import React, { useEffect, useState } from 'react';
import { Palette, Type, Ruler, Eye, Smartphone, Copy, Check, LayoutGrid, AlertTriangle, MousePointer2, MessageSquareText, MonitorSmartphone } from 'lucide-react';
import type { Project } from '../../types/blueprint';

type View='tokens'|'typography'|'rules'|'accessibility';
const ProjectVisualSystem:React.FC<{project:Project}>=({project})=>{
  const ui=project.blueprint.uiux;
  const [view,setView]=useState<View>('tokens');
  const [copied,setCopied]=useState('');
  const responsive:string[]=project.blueprint.geminiData?.uiux?.responsiveRequirements||[];
  const interactionStates=['Default — readable, clearly actionable and not visually noisy','Hover/focus — visible keyboard and pointer feedback','Active/pressed — immediate acknowledgement of user input','Disabled/loading — block unsafe duplicate action and explain progress','Success — confirm the result and next useful action','Error — describe what failed, how to recover, and preserve input'];
  const responsiveMatrix=[['Mobile','320–767px','Single-column priority; sticky critical actions only; no horizontal data overflow.'],['Tablet','768–1023px','Two-column layouts when content remains readable; preserve touch targets.'],['Desktop','1024px+','Use extra width for comparison/context panels, not simply larger empty cards.']];
  const uxWriting=['Buttons use verbs that describe the outcome (Create project, Run scan, Save settings)','Empty states explain why the area is empty and what the user should do next','Errors avoid raw stack traces unless the user explicitly opens technical details','Beginner help explains WHAT to do, WHY it matters, WHERE to do it, and HOW to verify it'];
  const copy=async(hex:string)=>{if(await copyTextSafely(hex)){setCopied(hex);setTimeout(()=>setCopied(''),1200)}};
  return <div className="max-w-7xl mx-auto pb-14 space-y-5">
    <header className="rounded-3xl border border-fuchsia-400/15 bg-[radial-gradient(circle_at_82%_12%,rgba(217,70,239,.14),transparent_30%),rgba(2,6,23,.95)] p-6"><div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4"><div><div className="text-[10px] tracking-[.24em] text-fuchsia-300 uppercase">VISUAL SYSTEM WORKBENCH</div><h1 className="text-3xl font-bold text-white mt-2">UI/UX System</h1><p className="text-xs text-slate-400 mt-2 max-w-2xl">Design tokens, typography, layout rules, responsive requirements, and accessibility—nothing from APIs or database schemas is duplicated here.</p></div><div className="grid grid-cols-3 gap-2"><Metric value={ui.colorPalette.length} label="colors"/><Metric value={ui.designRulesForBeginners.length} label="rules"/><Metric value={ui.accessibilityChecklist.length} label="a11y"/></div></div></header>
    <section className="product-workspace product-card"><h2>Project UI direction</h2><DesignDirection plan={getProductPlan(project)} uiux={ui}/></section><details><summary className="cursor-pointer text-sm text-slate-300">Explore the saved visual system workbench</summary><nav className="grid grid-cols-2 md:grid-cols-4 gap-2">{([['tokens','Color Tokens',Palette],['typography','Typography',Type],['rules','Layout Rules',LayoutGrid],['accessibility','Accessibility',Eye]] as const).map(([id,label,Icon])=><button key={id} onClick={()=>setView(id)} className={`rounded-2xl border p-3 text-left ${view===id?'border-fuchsia-400/25 bg-fuchsia-500/8':'border-white/5 bg-black/15'}`}><Icon className="w-4 h-4 text-fuchsia-300"/><div className="text-[10px] font-semibold text-white mt-2">{label}</div></button>)}</nav>
    <section className="grid lg:grid-cols-3 gap-4"><ListPanel icon={MousePointer2} title="Interaction states" rows={interactionStates}/><section className="rounded-3xl border border-white/6 bg-black/15 p-5"><div className="flex items-center gap-2 text-sm font-bold text-white"><MonitorSmartphone className="w-5 h-5 text-fuchsia-300"/> Responsive matrix</div><div className="space-y-3 mt-4">{responsiveMatrix.map(([device,width,rule])=><div key={device} className="rounded-xl border border-white/5 bg-slate-950/60 p-3"><div className="flex justify-between gap-2"><span className="text-[10px] font-semibold text-white">{device}</span><code className="text-[9px] text-fuchsia-300">{width}</code></div><p className="text-[10px] text-slate-500 mt-2 leading-5">{rule}</p></div>)}</div></section><ListPanel icon={MessageSquareText} title="UX writing rules" rows={uxWriting}/></section>
    {view==='tokens'&&<section className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{ui.colorPalette.length?ui.colorPalette.map(c=><button key={`${c.role}-${c.hex}`} onClick={()=>copy(c.hex)} className="rounded-3xl overflow-hidden border border-white/7 bg-black/15 text-left group"><div className="h-28" style={{backgroundColor:c.hex}}/><div className="p-4"><div className="flex items-center justify-between"><div><div className="text-[9px] uppercase text-slate-600">{c.role}</div><div className="text-sm font-bold text-white mt-1">{c.label}</div></div>{copied===c.hex?<Check className="w-4 h-4 text-emerald-300"/>:<Copy className="w-4 h-4 text-slate-600 group-hover:text-white"/>}</div><code className="text-xs text-fuchsia-200 block mt-3">{c.hex}</code><div className="text-[10px] text-slate-500 mt-1">{c.tailwindClass}</div><p className="text-[10px] text-slate-600 mt-3 leading-5">{c.usage}</p></div></button>):<Empty text="No color palette was specified in the blueprint."/>}</section>}
    {view==='typography'&&<section className="grid lg:grid-cols-[1fr_.9fr] gap-4"><div className="rounded-3xl border border-white/6 bg-black/15 p-6"><div style={{fontFamily:ui.typography.headingFont}} className="text-4xl font-bold text-white">Heading preview</div><p style={{fontFamily:ui.typography.bodyFont}} className="text-base text-slate-300 mt-4 max-w-xl leading-7">This preview uses the blueprint's actual body font choice so you can see the hierarchy instead of reading a generic design checklist.</p><code style={{fontFamily:ui.typography.codeFont}} className="block mt-5 text-sm text-cyan-300">const designSystem = 'project-specific';</code></div><div className="space-y-3"><FontCard title="Heading" value={ui.typography.headingFont}/><FontCard title="Body" value={ui.typography.bodyFont}/><FontCard title="Code" value={ui.typography.codeFont}/><FontCard title="Scale notes" value={ui.typography.scaleNotes}/></div></section>}
    {view==='rules'&&<div className="grid lg:grid-cols-2 gap-4"><ListPanel icon={Ruler} title="Design rules" rows={ui.designRulesForBeginners}/><ListPanel icon={Smartphone} title="Responsive requirements" rows={responsive}/></div>}
    {view==='accessibility'&&<section className="rounded-3xl border border-emerald-400/12 bg-emerald-500/[.025] p-5"><div className="flex items-center gap-2 text-sm font-bold text-white"><Eye className="w-5 h-5 text-emerald-300"/> Accessibility acceptance list</div><div className="grid md:grid-cols-2 gap-3 mt-5">{ui.accessibilityChecklist.length?ui.accessibilityChecklist.map((x,i)=><div key={`${x}-${i}`} className="rounded-2xl border border-emerald-400/10 bg-black/20 p-4"><div className="text-[9px] text-emerald-300">A11Y-{String(i+1).padStart(2,'0')}</div><p className="text-xs text-slate-300 mt-2 leading-6">{x}</p></div>):<Empty text="No accessibility requirements were specified."/>}</div></section>}
  </details></div>;
};
const Metric=({value,label}:{value:number;label:string})=><div className="rounded-xl border border-white/6 bg-black/20 p-3 text-center"><div className="text-lg font-bold text-white">{value}</div><div className="text-[8px] uppercase text-slate-600">{label}</div></div>;
const FontCard=({title,value}:{title:string;value?:string})=><div className="rounded-2xl border border-white/6 bg-black/15 p-4"><div className="text-[9px] uppercase text-slate-600">{title}</div><div className="text-sm text-white mt-2">{value||'Not specified'}</div></div>;
const ListPanel=({icon:Icon,title,rows}:{icon:any;title:string;rows:string[]})=><section className="rounded-3xl border border-white/6 bg-black/15 p-5"><div className="flex items-center gap-2 text-sm font-bold text-white"><Icon className="w-5 h-5 text-fuchsia-300"/>{title}</div><div className="space-y-2 mt-4">{rows.length?rows.map((x,i)=><div key={`${x}-${i}`} className="rounded-xl border border-white/5 bg-slate-950/60 p-3 text-[10px] text-slate-400"><span className="text-fuchsia-300 mr-2">{String(i+1).padStart(2,'0')}</span>{x}</div>):<Empty text="Not specified in blueprint."/>}</div></section>;
const Empty=({text}:{text:string})=><div className="rounded-2xl border border-dashed border-white/8 p-5 text-[10px] text-slate-600 flex gap-2"><AlertTriangle className="w-4 h-4 shrink-0"/>{text}</div>;

export function UIUXPlannerScreen({ project }: { project: Project }) {
  const hasProject = project.id !== EMPTY_PROJECT_ID;
  const [view, setView] = useState<'library' | 'project'>(() =>
    hasProject && !storage.getItem('devmentor_design_target') ? 'project' : 'library',
  );

  useEffect(() => {
    const openDesign = (event: Event) => {
      if ((event as CustomEvent<{ screen?: string }>).detail?.screen === 'uiux_planner' && storage.getItem('devmentor_design_target')) {
        setView('library');
      }
    };
    window.addEventListener('devmentor-content-target', openDesign);
    return () => window.removeEventListener('devmentor-content-target', openDesign);
  }, []);

  return (
    <>
      {hasProject && <nav className="learning-studio studio-actions" aria-label="UI/UX workspaces">
        <button type="button" aria-pressed={view === 'project'} onClick={() => setView('project')}>Project visual system</button>
        <button type="button" aria-pressed={view === 'library'} onClick={() => setView('library')}>Design reference</button>
      </nav>}
      {view === 'library' || !hasProject ? <DesignLibrary projectTitle={project.title} /> : <ProjectVisualSystem project={project} />}
    </>
  );
}
