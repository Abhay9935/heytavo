import { planningBlueprint } from '../../project/productPlan';
import { projectTests } from '../../project/projectEvidence';
import { userFacingError } from '../../utils/userFacingError';
import { storage } from '../../utils/browserStorage';
import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Circle, Play, ClipboardCheck, Code2, AlertTriangle, Gauge, Layers3 } from 'lucide-react';
import type { Project, ScreenId, TestCaseItem } from '../../types/blueprint';
import { useAuth } from '../../firebase/authContext';
import { recordActivity } from '../../utils/activityStore';
import { qaStatusKey, readStatusMap } from '../../utils/projectIntelligence';
import { getProjectWorkspaceState, saveProjectWorkspaceState } from '../../firebase/projectWorkspaceStateService';

type Status='todo'|'passed'|'failed';
export const TestingScreen:React.FC<{project:Project;onNavigate:(screen:ScreenId)=>void}>=({project,onNavigate})=>{
  const { user } = useAuth();
  const tests=useMemo(()=>projectTests(project),[project]);
  const [selectedId,setSelectedId]=useState(()=>new URLSearchParams(location.search).get('item')||tests[0]?.id||'');
  const [status,setStatus]=useState<Record<string,Status>>(()=>user?.uid?readStatusMap<Status>(qaStatusKey(user.uid,project.id)):{});
  const [stateLoading,setStateLoading]=useState(Boolean(user?.uid));
  const [stateError,setStateError]=useState('');
  const [saving,setSaving]=useState(false);
  const [loadAttempt,setLoadAttempt]=useState(0);
  useEffect(()=>{
    let active=true;
    if(!user?.uid){setStatus({});setStateLoading(false);return;}
    setStateLoading(true);setStateError('');
    getProjectWorkspaceState(user.uid,project.id).then((cloud)=>{if(!active)return;setStatus(cloud.qaStatus as Record<string,Status>);try{storage.setItem(qaStatusKey(user.uid,project.id),JSON.stringify(cloud.qaStatus));}catch{}}).catch((error)=>{if(active)setStateError(userFacingError(error, 'Could not load saved QA state.'));}).finally(()=>{if(active)setStateLoading(false);});
    return()=>{active=false;};
  },[user?.uid,project.id,loadAttempt]);
  const updateStatus=async(test:TestCaseItem,next:Status)=>{
    if(!user?.uid||saving||stateLoading)return;
    const updated={...status,[test.id]:next};setSaving(true);setStateError('');
    try{
      await saveProjectWorkspaceState(user.uid,project.id,{qaStatus:updated});
      setStatus(updated);storage.setItem(qaStatusKey(user.uid,project.id),JSON.stringify(updated));
      recordActivity(user.uid,{type:'qa',title:`QA ${next === 'passed' ? 'passed' : next === 'failed' ? 'failed' : 'updated'}`,detail:test.title,projectId:project.id,screen:'testing',severity:next==='failed'?'critical':next==='passed'?'success':'info'});
    }catch(error){setStateError(userFacingError(error,'QA status could not be saved. Please retry.'));}
    finally{setSaving(false);}
  };
  const sendFailureToErrorCenter=(test:TestCaseItem)=>{
    if(!user?.uid)return;
    const detail=[
      `QA failure: ${test.title}`,
      `Project: ${project.title}`,
      `Type: ${test.type}`,
      `Expected result: ${test.expectedResult}`,
      'Execution steps:',
      ...test.steps.map((step,index)=>`${index+1}. ${step}`),
      '',
      'Observed status: Failed. Diagnose the smallest verified cause and record the fix/verification before marking resolved.',
    ].join('\n');
    storage.setItem(`devmentor_error_prefill:${user.uid}:${project.id}`,detail);
    onNavigate('error_center');
  };
  const active=tests.find(t=>t.id===selectedId)||tests[0];
  const counts=useMemo(()=>({passed:tests.filter(t=>status[t.id]==='passed').length,failed:tests.filter(t=>status[t.id]==='failed').length,todo:tests.filter(t=>!status[t.id]||status[t.id]==='todo').length}),[tests,status]);
  const coverage=tests.length?Math.round((counts.passed/tests.length)*100):0;
  const blueprint=useMemo(()=>planningBlueprint(project),[project]);
  const recommended=[
    ...blueprint.pages.slice(0,4).map(p=>`Route smoke: ${p.path} loads, handles empty/loading/error state, and supports its primary action.`),
    ...blueprint.backend.endpoints.slice(0,3).map(e=>`API contract: ${e.method} ${e.path} validates bad input and returns the documented success/error shape.`),
    ...(project.needsLogin?['Authorization: user B cannot read/update data owned by user A.','Session: expired/revoked session returns to a safe sign-in state.']:[]),
    'Responsive: core flow works at narrow mobile width without horizontal overflow.',
    'Accessibility: keyboard-only user can reach and activate every core action.',
  ].slice(0,10);
  const coverageAreas=[['User flows',blueprint.pages.length,'Route/page behavior'],['API contracts',blueprint.backend.endpoints.length,'Validation + success/failure responses'],['Security',project.blueprint.security.length,'Unauthorized/unsafe behavior'],['Responsive',1,'Mobile + desktop core flow'],['Recovery',1,'Offline/network/server failure handling']];
  return <div className="max-w-7xl mx-auto pb-14 space-y-5">
    {(stateLoading||saving)&&<p role="status" className="text-xs text-ui-muted">{saving?'Saving QA status…':'Loading QA status…'}</p>}
    {stateError&&<div role="alert" className="rounded-xl border border-ui-danger/25 bg-ui-danger-tint p-3 text-[10px] text-ui-danger">{stateError} <button onClick={()=>setLoadAttempt(value=>value+1)} className="underline">Retry connection</button></div>}
    <header className="border-b border-ui-line pb-4"><div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4"><div><div className="text-[10px] uppercase tracking-[.24em] text-ui-accent-secondary">QA EXECUTION BOARD</div><h2 className="text-xl font-bold text-ui-ink mt-2">QA Execution</h2><p className="text-xs text-ui-muted mt-2 max-w-2xl">Choose a proposed test, run its steps and record the result. Only recorded passes count toward coverage.</p></div><div className="grid grid-cols-4 gap-2"><Metric value={stateLoading?'—':tests.length} label="total"/><Metric value={counts.passed} label="passed"/><Metric value={counts.failed} label="failed"/><Metric value={`${coverage}%`} label="pass rate"/></div></div></header>
    <section className="grid xl:grid-cols-[.85fr_1.15fr] gap-4"><div className="rounded-3xl border border-ui-accent/25 bg-violet-500/[.025] p-5"><div className="flex items-center gap-2 text-xs font-bold text-ui-ink"><Layers3 className="w-4 h-4 text-ui-accent"/> QA coverage map</div><div className="space-y-2 mt-4">{coverageAreas.map(([name,count,desc]:any)=><div key={name} className="rounded-xl border border-ui-line bg-ui-inset p-3 flex items-center justify-between gap-3"><div><div className="text-[10px] font-semibold text-ui-ink">{name}</div><div className="text-[9px] text-ui-muted mt-1">{desc}</div></div><span className="text-xs font-mono text-ui-accent">{count}</span></div>)}</div></div><div className="rounded-3xl border border-ui-accent/25 bg-cyan-500/[.025] p-5"><div className="flex items-center gap-2 text-xs font-bold text-ui-ink"><ClipboardCheck className="w-4 h-4 text-ui-accent-secondary"/> Additional recommended scenarios</div><p className="text-[10px] text-ui-muted mt-2">Derived from this project's routes, APIs and auth requirements. These are recommendations, not claims that they have already been executed.</p><div className="grid md:grid-cols-2 gap-2 mt-4">{recommended.map((x,i)=><div key={x} className="rounded-xl border border-ui-line bg-ui-inset p-3 text-[10px] text-ui-muted"><span className="text-ui-accent-secondary mr-2">{String(i+1).padStart(2,'0')}</span>{x}</div>)}</div></div></section>
    <section className="grid lg:grid-cols-[minmax(16rem,20rem)_minmax(0,1fr)] gap-4"><aside className="rounded-3xl border border-ui-line bg-ui-inset p-4"><div className="flex items-center justify-between"><div className="text-xs font-bold text-ui-ink">Test queue</div><Gauge className="w-4 h-4 text-ui-accent-secondary"/></div><div className="space-y-2 mt-4">{tests.length ? [
      { label: 'Proposed', rows: tests.filter(test => !status[test.id] || status[test.id] === 'todo') },
      { label: 'Recorded results', rows: tests.filter(test => status[test.id] && status[test.id] !== 'todo') },
    ].map(group => group.rows.length > 0 && <div key={group.label} className="space-y-2">
      <h3 className="font-semibold text-sm">{group.label} · {group.rows.length}</h3>
      {group.rows.map(t=><button key={t.id} aria-pressed={active?.id === t.id} onClick={()=>setSelectedId(t.id)} className={`w-full rounded-xl border p-3 text-left ${active?.id===t.id?'border-ui-accent/25 bg-ui-accent-tint':'border-ui-line bg-ui-panel'}`}><div className="flex items-start gap-2">{status[t.id]==='passed'?<CheckCircle2 className="w-4 h-4 text-ui-success shrink-0"/>:status[t.id]==='failed'?<AlertTriangle className="w-4 h-4 text-ui-danger shrink-0"/>:<Circle className="w-4 h-4 text-ui-muted shrink-0"/>}<div className="min-w-0"><div className="text-[9px] uppercase text-ui-accent-secondary">{t.type} · {status[t.id] || 'Not run'}</div><div className="text-sm font-semibold text-ui-ink mt-1 break-words">{t.title}</div></div></div></button>)}
    </div>) : <Empty text="No test scenarios were specified in the blueprint."/>}</div></aside>
      {active?<div className="space-y-4"><section className="rounded-3xl border border-ui-line bg-ui-panel p-5"><div className="flex flex-col md:flex-row md:items-start justify-between gap-4"><div><div className="text-[9px] uppercase text-ui-accent-secondary">{active.type}</div><h2 className="text-xl font-bold text-ui-ink mt-1">{active.title}</h2></div><div className="flex gap-2"><button disabled={saving||stateLoading} onClick={()=>updateStatus(active,'failed')} className="px-3 py-2 rounded-xl border border-ui-danger/25 bg-ui-danger-tint text-[10px] text-ui-danger">Mark Failed</button><button disabled={saving||stateLoading} onClick={()=>updateStatus(active,'passed')} className="px-3 py-2 rounded-xl border border-ui-success/25 bg-ui-success-tint text-[10px] text-ui-success">Mark Passed</button>{status[active.id]==='failed'&&<button disabled={saving||stateLoading} onClick={()=>sendFailureToErrorCenter(active)} className="px-3 py-2 rounded-xl border border-ui-accent/25 bg-ui-accent-tint text-[10px] text-ui-accent">Send failure to Error Center</button>}</div></div><div className="mt-5"><div className="flex items-center gap-2 text-[10px] uppercase text-ui-muted"><Play className="w-3.5 h-3.5 text-ui-accent-secondary"/> Execution steps</div><ol className="mt-3 space-y-2">{active.steps.map((step,i)=><li key={`${step}-${i}`} className="rounded-xl border border-ui-line bg-ui-inset p-3 text-xs text-ui-body"><span className="text-ui-accent-secondary mr-3 font-mono">{String(i+1).padStart(2,'0')}</span>{step}</li>)}</ol></div></section><section className="grid lg:grid-cols-2 gap-4"><div className="rounded-3xl border border-ui-success/25 bg-emerald-500/[.025] p-5"><div className="flex items-center gap-2 text-xs font-bold text-ui-ink"><ClipboardCheck className="w-4 h-4 text-ui-success"/> Expected result</div><p className="text-xs text-ui-body mt-3 leading-6">{active.expectedResult}</p></div><div className="rounded-3xl border border-ui-line bg-ui-inset p-5"><div className="flex items-center gap-2 text-xs font-bold text-ui-ink"><Code2 className="w-4 h-4 text-ui-accent"/> Test code</div>{active.codeSample?<pre className="mt-3 text-[10px] text-ui-body whitespace-pre-wrap overflow-x-auto">{active.codeSample}</pre>:<p className="text-[10px] text-ui-muted mt-3">This blueprint test is manual; no executable code sample was specified.</p>}</div></section></div>:<Empty text="Select a test scenario."/>}
    </section>
    {counts.failed>0&&<section className="rounded-3xl border border-ui-danger/25 bg-rose-500/[.03] p-5"><div className="text-xs font-bold text-ui-danger">Release blocker: {counts.failed} failed QA scenario{counts.failed===1?'':'s'}</div><p className="text-[10px] text-ui-muted mt-1">Fix failed scenarios and re-run them before treating the build as production-ready.</p></section>}
  </div>;
};
const Metric=({value,label}:{value:string|number;label:string})=><div className="rounded-xl border border-ui-line bg-ui-inset p-3 text-center min-w-[74px]"><div className="text-lg font-bold text-ui-ink">{value}</div><div className="text-[8px] uppercase text-ui-muted">{label}</div></div>;
const Empty=({text}:{text:string})=><div className="rounded-2xl border border-dashed border-ui-line p-6 text-[10px] text-ui-muted">{text}</div>;
