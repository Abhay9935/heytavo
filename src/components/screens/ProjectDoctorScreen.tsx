import React, { useMemo } from 'react';
import { Activity, Accessibility, Boxes, Database, Gauge, Rocket, Server, ShieldCheck, TestTube2, Workflow } from 'lucide-react';
import type { Project, ScreenId } from '../../types/blueprint';
import { useAuth } from '../../firebase/authContext';
import { readRepositoryReport } from '../../utils/repositoryStorage';
import { deploymentStatusKey, qaStatusKey, readStatusMap } from '../../utils/projectIntelligence';

type Dimension={name:string;score:number|null;screen:ScreenId;icon:any;evidence:string[];display?:string};
const pct=(n:number,d:number)=>d?Math.round(n/d*100):0;
const clamp=(n:number)=>Math.max(0,Math.min(100,Math.round(n)));

export const ProjectDoctorScreen:React.FC<{project:Project;onNavigate:(screen:ScreenId)=>void}>=({project,onNavigate})=>{
  const {user}=useAuth();
  const report=readRepositoryReport(user?.uid,project.id);
  const qa=user?.uid?readStatusMap<'todo'|'passed'|'failed'>(qaStatusKey(user.uid,project.id)):{};
  const deploy=user?.uid?readStatusMap<boolean>(deploymentStatusKey(user.uid,project.id)):{};
  const dimensions=useMemo<Dimension[]>(()=>{
    const bp=project.blueprint;
    const routeChecks=[bp.pages.length>0,bp.pages.every(p=>Boolean(p.purpose&&p.userGoal)),bp.frontend.componentTree.length>0,Boolean(bp.backend.backendFramework),bp.database.tables.length>0,Boolean(bp.authentication||project.needsLogin===false)];
    const frontendChecks=[Boolean(bp.frontend.recommendedFramework),bp.frontend.componentTree.length>0,bp.frontend.folderStructure.length>=4,bp.frontend.starterHooks.length>0,Boolean(bp.frontend.stateManagementTool)];
    const backendChecks=[Boolean(bp.backend.backendFramework),bp.backend.endpoints.length>0,bp.backend.businessLogicServices.length>0,bp.backend.endpoints.every(e=>e.commonErrors.length>0),bp.backend.endpoints.every(e=>Boolean(e.responsePayload))];
    const dbChecks=[Boolean(bp.database.databaseEngine),bp.database.tables.length>0,bp.database.tables.every(t=>t.fields.length>=3),Boolean(bp.database.sqlSchemaPreview),project.needsLogin===false||bp.database.tables.some(t=>t.fields.some(f=>f.name==='ownerId'||f.name==='uid'))];
    const serious=(report?.findings||[]).filter((f:any)=>f.severity==='Critical'||f.severity==='High').length;
    const securityBase=pct([bp.security.length>=5,serious===0,project.needsLogin===false||bp.security.some(r=>r.category==='Authentication'),!project.needsAI||bp.security.some(r=>r.category==='Environment Variables')].filter(Boolean).length,4);
    const qaValues=Object.values(qa); const passed=qaValues.filter(v=>v==='passed').length; const failed=qaValues.filter(v=>v==='failed').length;
    const testingScore=qaValues.length?clamp(pct(passed,Math.max(1,passed+failed))*.75 + Math.min(25,bp.testing.length*3)):null;
    const deploymentTotal=bp.deployment.preLaunchChecklist.length; const deploymentDone=Object.values(deploy).filter(Boolean).length;
    const dimensions:Dimension[]=[
      {name:'Architecture',score:pct(routeChecks.filter(Boolean).length,routeChecks.length),screen:'architecture_spec',icon:Workflow,evidence:[`${bp.pages.length} routes specified`,`${bp.database.tables.length} data entities`,`${bp.backend.endpoints.length} API contracts`]},
      {name:'Frontend',score:pct(frontendChecks.filter(Boolean).length,frontendChecks.length),screen:'frontend_planner',icon:Boxes,evidence:[`${bp.frontend.componentTree.length} top-level component nodes`,`${bp.frontend.starterHooks.length} starter hooks`,`State: ${bp.frontend.stateManagementTool||'not specified'}`]},
      {name:'Backend',score:pct(backendChecks.filter(Boolean).length,backendChecks.length),screen:'backend_planner',icon:Server,evidence:[`${bp.backend.endpoints.length} APIs`,`${bp.backend.businessLogicServices.length} business services`,`Auth strategy: ${bp.backend.authStrategy||'not specified'}`]},
      {name:'Database',score:pct(dbChecks.filter(Boolean).length,dbChecks.length),screen:'database_planner',icon:Database,evidence:[`${bp.database.tables.length} entities`,`${bp.database.relationships.length} relationships`,`Schema preview ${bp.database.sqlSchemaPreview?'present':'missing'}`]},
      {name:'Build Guidance',score:null,display:bp.buildGuidance?.phases?.length?'PLAN':'—',screen:'build_guide',icon:Workflow,evidence:[bp.buildGuidance?.phases?.length?`${bp.buildGuidance.phases.length} guided phases generated`:'Build guidance is missing',bp.buildGuidance?.phases?.length?`${bp.buildGuidance.phases.flatMap(phase=>phase.steps).length} project-specific guided steps`:'Generate/refresh project guidance','Planning evidence only — generated prompts do not prove implementation or verification']},
      {name:'Security',score:clamp(report?.scores?.security!=null?(securityBase*.6+Number(report.scores.security)*.4):securityBase),screen:'security',icon:ShieldCheck,evidence:[`${bp.security.length} documented controls`,`${serious} critical/high repository findings`,report?`Repository security ${report.scores.security}/100`:'No repository evidence yet']},
      {name:'Testing',score:testingScore,screen:'testing',icon:TestTube2,evidence:[`${bp.testing.length} documented scenarios`,`${passed} passed`,`${failed} failed`]},
      {name:'Accessibility',score:report?.scores?.accessibility!=null?Number(report.scores.accessibility):(bp.uiux.accessibilityChecklist.length?clamp(bp.uiux.accessibilityChecklist.length*12):null),screen:'uiux_planner',icon:Accessibility,evidence:[`${bp.uiux.accessibilityChecklist.length} accessibility requirements`,report?`Repository accessibility ${report.scores.accessibility}/100`:'No repository accessibility evidence']},
      {name:'Performance',score:report?.scores?.performance!=null?Number(report.scores.performance):null,screen:'repository_health',icon:Gauge,evidence:[report?'Based on latest static repository scan':'Not enough evidence yet']},
      {name:'Deployment',score:deploymentTotal?clamp(pct(deploymentDone,deploymentTotal)):null,screen:'deployment',icon:Rocket,evidence:[`${deploymentDone}/${deploymentTotal} launch gates verified`,report?`Repository deployment readiness ${report.scores.deploymentReadiness}/100`:'No repository deployment evidence']},
      {name:'Repository Health',score:report?.scores?.overall!=null?Number(report.scores.overall):null,screen:'repository_health',icon:Activity,evidence:[report?`${report.findings?.length||0} findings in latest scan`:'Repository has not been scanned']},
    ];
    return dimensions;
  },[project,report,qa,deploy]);
  const scored=dimensions.filter(d=>d.score!=null); const overall=scored.length?Math.round(scored.reduce((s,d)=>s+(d.score||0),0)/scored.length):null;
  return <div className="max-w-7xl mx-auto pb-14 space-y-5">
    <header className="rounded-[32px] border border-violet-400/15 bg-[radial-gradient(circle_at_88%_12%,rgba(124,58,237,.14),transparent_30%),rgba(2,6,23,.96)] p-6 sm:p-8"><div className="grid lg:grid-cols-[1fr_auto] gap-5 items-end"><div><div className="text-[10px] uppercase tracking-[.24em] text-violet-300">DERIVED PROJECT INTELLIGENCE</div><h1 className="text-3xl font-bold text-white mt-2">Project Doctor</h1><p className="text-xs text-slate-400 mt-3 max-w-3xl leading-6">Scores come from blueprint completeness, recorded QA/deployment state, and repository evidence when available. They are guidance, not a security or production guarantee.</p></div><div className="rounded-3xl border border-violet-400/15 bg-violet-500/5 p-5 min-w-[170px]"><div className="text-[9px] uppercase text-violet-300">Derived project score</div><div className="text-4xl font-bold text-white mt-1">{overall??'—'}{overall!=null&&<span className="text-xs text-slate-600">/100</span>}</div></div></div></header>
    <section className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">{dimensions.map(({name,score,screen,icon:Icon,evidence,display})=><article key={name} className="rounded-3xl border border-white/6 bg-black/15 p-5"><div className="flex items-start justify-between"><div className="flex items-center gap-2"><Icon className="w-4 h-4 text-cyan-300"/><h2 className="text-sm font-bold text-white">{name}</h2></div><div className="text-xl font-bold text-white">{display??(score==null?'—':score)}</div></div><div className="h-1.5 bg-black/30 rounded-full mt-4 overflow-hidden">{score!=null&&<div className="h-full bg-violet-400" style={{width:`${score}%`}}/>}</div>{score==null&&!display&&<div className="text-[9px] text-amber-300 mt-2">Not enough evidence yet</div>}{display&&<div className="text-[9px] text-cyan-300 mt-2">Planning evidence · not included in health score</div>}<div className="space-y-1.5 mt-4">{evidence.map(x=><div key={x} className="text-[10px] text-slate-500">• {x}</div>)}</div><button onClick={()=>onNavigate(screen)} className="mt-4 text-[10px] text-cyan-300">{display?'Open guidance →':'Improve this score →'}</button></article>)}</section>
  </div>;
};
