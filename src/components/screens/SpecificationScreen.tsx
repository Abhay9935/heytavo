import React, { useMemo } from 'react';
import { Braces, CheckCircle2, Database, FileCheck2, Route, ShieldAlert, UserRound } from 'lucide-react';
import type { Project } from '../../types/blueprint';

export const SpecificationScreen: React.FC<{ project: Project }> = ({ project }) => {
  const bp = project.blueprint;
  const functional = useMemo(() => bp.pages.flatMap((page) => [
    page.purpose ? `${page.name}: ${page.purpose}` : '',
    ...(page.actionsAvailable || []).map((action) => `${page.name}: user can ${action}`),
  ]).filter(Boolean), [bp.pages]);

  const userStories = useMemo(() => bp.pages.map((page) => ({
    actor: page.whoUsesIt || bp.overview.targetUser || 'Project user',
    goal: page.userGoal || page.purpose,
    outcome: page.purpose,
  })).filter((item) => item.goal), [bp.pages, bp.overview.targetUser]);

  const nonFunctional = useMemo(() => [
    ...bp.uiux.accessibilityChecklist.map((value) => ({ type:'Accessibility', value })),
    ...bp.security.map((item) => ({ type:`Security · ${item.category}`, value:item.doThis })),
    ...(bp.deployment.preLaunchChecklist || []).map((value) => ({ type:'Release', value })),
  ], [bp]);

  const errors = bp.backend.endpoints.flatMap((endpoint) => (endpoint.commonErrors || []).map((error) => `${endpoint.method} ${endpoint.path}: ${error}`));
  const acceptance = bp.testing.map((test) => ({ title:test.title, expected:test.expectedResult, steps:test.steps }));

  return <div className="max-w-7xl mx-auto pb-14 space-y-5">
    <header className="rounded-[32px] border border-ui-accent/25 ui-page-banner p-6 sm:p-8">
      <div className="text-[10px] tracking-[.25em] uppercase text-ui-accent-secondary">FUNCTIONAL CONTRACT · DATA · ACCEPTANCE</div>
      <h1 className="text-3xl sm:text-4xl font-bold text-ui-ink mt-2">Project Specification</h1>
      <p className="text-xs text-ui-muted mt-3 max-w-3xl leading-6">This page describes what <strong className="text-ui-body">{project.title}</strong> must do. It is intentionally separate from Architecture Hub: architecture explains system decisions; specification records requirements, user behavior, contracts, validation, error states, and acceptance evidence.</p>
    </header>

    <section className="grid xl:grid-cols-2 gap-4">
      <SpecCard icon={FileCheck2} title="Functional requirements" empty="No functional requirements were saved for this project yet.">
        {functional.map((item,index)=><SpecRow key={`${item}:${index}`} index={index+1} text={item}/>) }
      </SpecCard>
      <SpecCard icon={UserRound} title="User stories" empty="No user stories can be derived until project pages include user goals.">
        {userStories.map((story,index)=><div key={`${story.goal}:${index}`} className="rounded-xl border border-ui-line bg-ui-inset p-3"><div className="text-[9px] uppercase tracking-wider text-ui-accent">STORY {String(index+1).padStart(2,'0')}</div><p className="text-[10px] text-ui-body mt-2 leading-5">As <strong>{story.actor}</strong>, I want to <strong>{story.goal}</strong>, so that {story.outcome}.</p></div>)}
      </SpecCard>
    </section>

    <section className="grid xl:grid-cols-[1.05fr_.95fr] gap-4">
      <SpecCard icon={Database} title="Data models" empty="No saved data models yet.">
        {bp.database.tables.map((table)=><div key={table.id} className="rounded-xl border border-ui-line bg-ui-inset p-3"><div className="text-xs font-semibold text-ui-ink">{table.name}</div><p className="text-[9px] text-ui-muted mt-1">{table.description}</p><div className="flex flex-wrap gap-1.5 mt-3">{table.fields.map((field)=><span key={field.name} className="px-2 py-1 rounded-md border border-ui-accent/25 text-[9px] text-ui-accent-secondary"><strong>{field.name}</strong> · {field.type}</span>)}</div></div>)}
      </SpecCard>
      <SpecCard icon={Route} title="API contracts" empty="No backend API contracts were saved for this project.">
        {bp.backend.endpoints.map((endpoint)=><div key={endpoint.id} className="rounded-xl border border-ui-line bg-ui-inset p-3"><div className="flex items-center gap-2"><span className="text-[9px] font-mono text-ui-success">{endpoint.method}</span><code className="text-[10px] text-ui-body">{endpoint.path}</code>{endpoint.authRequired&&<span className="ml-auto text-[8px] uppercase text-ui-warning">Auth</span>}</div><p className="text-[9px] text-ui-muted mt-2">{endpoint.summary}</p><div className="grid sm:grid-cols-2 gap-2 mt-3"><Mini label="Request" value={endpoint.requestPayload || 'No body documented'}/><Mini label="Response" value={endpoint.responsePayload || 'No response documented'}/></div></div>)}
      </SpecCard>
    </section>

    <section className="grid xl:grid-cols-3 gap-4">
      <SpecCard icon={Braces} title="Non-functional requirements" empty="No saved accessibility, security, or release requirements yet.">
        {nonFunctional.map((item,index)=><div key={`${item.type}:${index}`} className="rounded-xl border border-ui-line p-3"><div className="text-[8px] uppercase tracking-wider text-ui-accent">{item.type}</div><p className="text-[9px] text-ui-muted leading-5 mt-1">{item.value}</p></div>)}
      </SpecCard>
      <SpecCard icon={ShieldAlert} title="Validation & error states" empty="No API error states were documented yet.">
        {errors.map((item,index)=><SpecRow key={`${item}:${index}`} index={index+1} text={item}/>) }
      </SpecCard>
      <SpecCard icon={CheckCircle2} title="Acceptance criteria" empty="No saved test cases exist yet, so acceptance criteria are not claimed.">
        {acceptance.map((item,index)=><div key={`${item.title}:${index}`} className="rounded-xl border border-ui-success/25 bg-emerald-500/[.025] p-3"><div className="text-[10px] font-semibold text-ui-ink">{item.title}</div><div className="text-[9px] text-ui-success mt-2">Expected: {item.expected}</div><div className="text-[8px] text-ui-muted mt-1">{item.steps.length} verification step{item.steps.length===1?'':'s'}</div></div>)}
      </SpecCard>
    </section>
  </div>;
};

const SpecCard:React.FC<{icon:React.ComponentType<{className?:string}>;title:string;empty:string;children:React.ReactNode}>=({icon:Icon,title,empty,children})=>{
  const items=React.Children.toArray(children);
  return <section className="rounded-3xl border border-ui-line bg-ui-inset p-5"><div className="flex items-center gap-2 text-xs font-bold text-ui-ink"><Icon className="w-4 h-4 text-ui-accent-secondary"/>{title}</div><div className="space-y-2 mt-4">{items.length?items:<div className="rounded-xl border border-dashed border-ui-line p-4 text-[10px] text-ui-muted">{empty}</div>}</div></section>;
};
const SpecRow=({index,text}:{index:number;text:string})=><div className="grid grid-cols-[30px_1fr] gap-2 rounded-xl border border-ui-line p-3"><span className="text-[9px] font-mono text-ui-accent">{String(index).padStart(2,'0')}</span><span className="text-[10px] text-ui-muted leading-5">{text}</span></div>;
const Mini=({label,value}:{label:string;value:string})=><div className="rounded-lg bg-ui-inset border border-ui-line p-2"><div className="text-[8px] uppercase text-ui-muted">{label}</div><div className="text-[9px] text-ui-muted mt-1 break-words">{value}</div></div>;
