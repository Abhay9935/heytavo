import React, { useMemo } from 'react';
import { Activity, AlertTriangle, ArrowRight, Boxes, Database, FileCode2, GitCompareArrows, KeyRound, Layers3, Network, Palette, Server, ShieldCheck, ListChecks, Gauge, Workflow } from 'lucide-react';
import type { Project, ScreenId } from '../../types/blueprint';
import { useAuth } from '../../firebase/authContext';
import { readRepositoryReport } from '../../utils/repositoryStorage';

const cards:Array<{id:ScreenId;title:string;desc:string;icon:any}>=[
  {id:'pages_planner',title:'Routes & Pages',desc:'Information architecture, page access, page-specific data and user actions.',icon:FileCode2},
  {id:'frontend_planner',title:'Frontend Architecture',desc:'Component graph, file boundaries, hooks and client state.',icon:Boxes},
  {id:'backend_planner',title:'Backend & APIs',desc:'Trusted server boundary, API contracts, business services and error contracts.',icon:Server},
  {id:'database_planner',title:'Database Schema',desc:'Entities/collections, fields, relationships and example records.',icon:Database},
  {id:'auth_planner',title:'Identity & Access',desc:'Login methods, protected routes, roles and authorization boundaries.',icon:KeyRound},
  {id:'uiux_planner',title:'UI/UX System',desc:'Visual tokens, typography, responsive behavior and accessibility.',icon:Palette},
];

export const ArchitectureSpecScreen:React.FC<{project:Project;onNavigate:(screen:ScreenId)=>void}>=({project,onNavigate})=>{
  const {user}=useAuth(); const bp=project.blueprint; const report=readRepositoryReport(user?.uid,project.id);
  const checks=useMemo(()=>[
    ['Routes defined',bp.pages.length>0],['Frontend component model',bp.frontend.componentTree.length>0],['Backend contract decided',Boolean(bp.backend.backendFramework)],['Data model defined',bp.database.tables.length>0],['Auth decision explicit',project.needsLogin===false||Boolean(bp.authentication)],['UI accessibility baseline',bp.uiux.accessibilityChecklist.length>0],['Security controls documented',bp.security.length>0],['QA strategy documented',bp.testing.length>0],['Release path documented',Boolean(bp.deployment?.primaryPlatform?.name)],
  ] as const,[bp,project.needsLogin]);
  const health=Math.round(checks.filter(x=>x[1]).length/checks.length*100);
  const decisions=[
    ['Client architecture',bp.frontend.recommendedFramework,bp.frontend.rationale],
    ['Trusted execution',`${bp.backend.architectureType} · ${bp.backend.backendFramework}`,bp.backend.authStrategy],
    ['Persistence',bp.database.databaseEngine,bp.database.databaseRationale],
    ['Identity',project.needsLogin?bp.overview.recommendedStack.auth:'Public application','Authentication requirement comes from the project brief.'],
  ];
  const risks=[
    project.needsLogin?'Authorization drift between UI, API and data rules':'Public-write abuse if anonymous mutation is not bounded',
    project.needsAI?'AI latency, malformed model output and secret exposure':'Third-party/API failure handling',
    bp.pages.length>8?'Navigation and state complexity as route count grows':'Missing empty/loading/error states in the core workflow',
    report?'Specification drift after code changes':'No repository evidence connected yet',
  ];
  const flows=[
    `Entry: ${bp.pages[0]?.name||'public entry'} → choose the primary user action`,
    project.needsLogin?'Identity: authenticate → restore session → authorize protected routes':'Identity: keep public access bounded and rate-limited',
    `Client: ${bp.frontend.recommendedFramework} renders route state and validates user input`,
    `Server: ${bp.backend.backendFramework} validates, authorizes and executes trusted business logic`,
    `Persistence: ${bp.database.databaseEngine} stores project domain records and relationships`,
    'Feedback: return success/error state → update UI → log/observe important failures',
  ];
  const nonFunctional=[
    ['Reliability','Every network action needs loading, timeout, retry/failure and recovery states.'],
    ['Security',project.needsLogin?'Authorization must be repeated at the trusted backend/data boundary.':'Public mutation endpoints still need validation, throttling and abuse protection.'],
    ['Performance',`Keep the first route lightweight; lazy-load secondary planners and bound ${bp.database.tables.length||'database'} queries.`],
    ['Accessibility','Keyboard access, visible focus, semantic labels and readable contrast are release requirements.'],
    ['Maintainability','Keep page, domain, API and persistence responsibilities in separate modules so vibe-coded changes stay reviewable.'],
  ];
  const buildOrder=[
    `1. Make ${bp.pages[0]?.name||'the entry route'} render with loading/empty/error states.`,
    `2. Implement one vertical slice through ${bp.frontend.recommendedFramework} → ${bp.backend.backendFramework} → ${bp.database.databaseEngine}.`,
    project.needsLogin?'3. Add sign-in plus owner/role authorization before adding secondary private features.':'3. Add input validation and abuse protection before enabling public writes.',
    '4. Add the remaining routes and reusable components only after the first slice works end-to-end.',
    '5. Run security, QA and deployment gates before calling the project production-ready.',
  ];
  return <div className="max-w-7xl mx-auto pb-14 space-y-5">
    <header className="rounded-[32px] border border-violet-400/15 bg-[radial-gradient(circle_at_85%_15%,rgba(124,58,237,.15),transparent_30%),rgba(2,6,23,.96)] p-6 sm:p-8"><div className="grid lg:grid-cols-[1fr_auto] gap-6 items-end"><div><div className="text-[10px] tracking-[.25em] uppercase text-violet-300">SYSTEM MAP · DECISIONS · RISKS</div><h1 className="text-3xl sm:text-4xl font-bold text-white mt-2">Architecture Hub</h1><p className="text-xs text-slate-400 mt-3 max-w-3xl leading-6">This hub no longer repeats Pages, APIs, Database, Auth, Security or Deployment detail. It only shows the system-level map, architecture decisions, cross-cutting risks and specification health. Open a specialist workspace for implementation detail.</p></div><div className="rounded-3xl border border-violet-400/15 bg-violet-500/5 p-5 min-w-[170px]"><div className="text-[9px] uppercase text-violet-300">Spec health</div><div className="text-4xl font-bold text-white mt-1">{health}<span className="text-xs text-slate-600">/100</span></div><div className="text-[9px] text-slate-600 mt-1">{checks.filter(x=>x[1]).length}/{checks.length} architecture decisions present</div></div></div></header>

    <section className="rounded-3xl border border-white/6 bg-[#050814] p-5"><div className="flex items-center gap-2 text-xs font-bold text-white"><Network className="w-4 h-4 text-cyan-300"/> System boundary map</div><div className="mt-5 flex flex-col lg:flex-row items-stretch lg:items-center gap-2">{[
      ['User',project.blueprint.overview.targetUser],['Client',bp.frontend.recommendedFramework],['Trusted boundary',bp.backend.backendFramework],['Data',bp.database.databaseEngine],['Production',bp.deployment.primaryPlatform.name]
    ].map(([a,b],i)=><React.Fragment key={a}><div className="flex-1 rounded-2xl border border-cyan-400/10 bg-cyan-500/[.025] p-4"><div className="text-[9px] uppercase text-cyan-300">{a}</div><div className="text-xs font-semibold text-white mt-2 leading-5">{b}</div></div>{i<4&&<ArrowRight className="hidden lg:block w-4 h-4 text-slate-700"/>}</React.Fragment>)}</div></section>

    <section className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">{cards.map(({id,title,desc,icon:Icon})=><button key={id} onClick={()=>onNavigate(id)} className="rounded-3xl border border-white/6 bg-black/15 p-5 text-left hover:border-violet-400/20 transition"><Icon className="w-5 h-5 text-violet-300"/><div className="text-sm font-bold text-white mt-4">{title}</div><p className="text-[10px] text-slate-500 mt-2 leading-5">{desc}</p><div className="text-[10px] text-violet-300 mt-4">Open specialist workspace →</div></button>)}</section>

    <section className="grid xl:grid-cols-[1.15fr_.85fr] gap-4"><div className="rounded-3xl border border-white/6 bg-black/15 p-5"><div className="flex items-center gap-2 text-xs font-bold text-white"><Layers3 className="w-4 h-4 text-violet-300"/> Architecture decisions</div><div className="space-y-3 mt-4">{decisions.map(([title,decision,reason],i)=><div key={title} className="grid md:grid-cols-[90px_1fr] gap-3 rounded-2xl border border-white/5 bg-slate-950/60 p-4"><div className="text-[9px] font-mono text-violet-300">ADR-{String(i+1).padStart(3,'0')}</div><div><div className="text-xs font-semibold text-white">{title}</div><div className="text-[10px] text-cyan-200 mt-2">{decision}</div><p className="text-[10px] text-slate-600 mt-2 leading-5">{reason}</p></div></div>)}</div></div><div className="space-y-4"><div className="rounded-3xl border border-amber-400/12 bg-amber-500/[.025] p-5"><div className="flex items-center gap-2 text-xs font-bold text-white"><AlertTriangle className="w-4 h-4 text-amber-300"/> Cross-cutting risks</div><div className="space-y-2 mt-4">{risks.map((r,i)=><div key={r} className="rounded-xl border border-white/5 bg-black/20 p-3 text-[10px] text-slate-400"><span className="text-amber-300 mr-2">R{i+1}</span>{r}</div>)}</div></div><div className="rounded-3xl border border-emerald-400/12 bg-emerald-500/[.025] p-5"><div className="flex items-center gap-2 text-xs font-bold text-white"><Activity className="w-4 h-4 text-emerald-300"/> Specification completeness</div><div className="space-y-2 mt-4">{checks.map(([label,ok])=><div key={label} className="flex items-center justify-between text-[10px]"><span className="text-slate-500">{label}</span><span className={ok?'text-emerald-300':'text-amber-300'}>{ok?'READY':'MISSING'}</span></div>)}</div></div></div></section>


    <section className="grid xl:grid-cols-[1.05fr_.95fr] gap-4">
      <div className="rounded-3xl border border-cyan-400/12 bg-cyan-500/[.025] p-5"><div className="flex items-center gap-2 text-xs font-bold text-white"><Workflow className="w-4 h-4 text-cyan-300"/> End-to-end request & data flow</div><div className="space-y-2 mt-4">{flows.map((x,i)=><div key={x} className="rounded-xl border border-white/5 bg-black/20 p-3 text-[10px] text-slate-400 leading-5"><span className="text-cyan-300 mr-2">{String(i+1).padStart(2,'0')}</span>{x}</div>)}</div></div>
      <div className="rounded-3xl border border-emerald-400/12 bg-emerald-500/[.025] p-5"><div className="flex items-center gap-2 text-xs font-bold text-white"><Gauge className="w-4 h-4 text-emerald-300"/> Non-functional requirements</div><div className="space-y-3 mt-4">{nonFunctional.map(([title,text])=><div key={title}><div className="text-[9px] uppercase text-emerald-300">{title}</div><p className="text-[10px] text-slate-500 mt-1 leading-5">{text}</p></div>)}</div></div>
    </section>

    <section className="rounded-3xl border border-violet-400/12 bg-violet-500/[.025] p-5"><div className="flex items-center gap-2 text-xs font-bold text-white"><ListChecks className="w-4 h-4 text-violet-300"/> Beginner implementation order</div><p className="text-[10px] text-slate-600 mt-2">Use this order to prevent a vibe-coded project from growing into many disconnected screens before one real workflow works.</p><div className="grid md:grid-cols-2 xl:grid-cols-5 gap-2 mt-4">{buildOrder.map(x=><div key={x} className="rounded-xl border border-white/5 bg-black/20 p-3 text-[10px] text-slate-400 leading-5">{x}</div>)}</div></section>

    <section className="rounded-3xl border border-white/6 bg-black/15 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"><div><div className="flex items-center gap-2 text-xs font-bold text-white"><GitCompareArrows className="w-4 h-4 text-cyan-300"/> Spec vs code drift</div><p className="text-[10px] text-slate-500 mt-2 max-w-3xl">{report?'Repository evidence exists. Use Repository Health for code findings; this hub only tells you whether the architecture specification is structurally complete.':'No repository scan is connected, so implementation drift cannot be assessed yet.'}</p></div><button onClick={()=>onNavigate('repository_health')} className="px-4 py-2.5 rounded-xl border border-cyan-400/15 bg-cyan-500/5 text-[10px] text-cyan-100">Open Repository Health</button></section>
  </div>;
};
