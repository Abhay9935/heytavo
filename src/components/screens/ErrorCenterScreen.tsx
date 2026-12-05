import { isRealProject } from '../../data/emptyProject';
import { storage } from '../../utils/browserStorage';
import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Copy, RotateCcw, TerminalSquare } from 'lucide-react';
import type { Project, ScreenId } from '../../types/blueprint';
import { DevMentorLogoIcon } from '../brand/DevMentorLogo';
import { useAuth } from '../../firebase/authContext';
import { readActivities, recordActivity, recordActivityDurably } from '../../utils/activityStore';
import { getResolvedErrors, saveResolvedErrors } from '../../firebase/errorCenterService';
import { userFacingError } from '../../utils/userFacingError';

export const ErrorCenterScreen:React.FC<{project:Project;onNavigate:(screen:ScreenId)=>void}>=({project,onNavigate})=>{
  const {user}=useAuth(); const [manual,setManual]=useState(''); const [tick,setTick]=useState(0);
  const hasProject=isRealProject(project);
  const scopedProjectId=hasProject?project.id:undefined;
  const resolvedKey=`devmentor_resolved_errors:${user?.uid||'anon'}:${scopedProjectId||'global'}`;
  const readResolved=():string[]=>{try{const value:unknown=JSON.parse(storage.getItem(resolvedKey)||'[]');return Array.isArray(value)?value.filter((id):id is string=>typeof id==='string'):[];}catch{return [];}};
  const [resolved,setResolved]=useState<string[]>(readResolved);
  const [stateError,setStateError]=useState('');
  const [busy,setBusy]=useState(false);
  const [loading,setLoading]=useState(true);
  const [loadAttempt,setLoadAttempt]=useState(0);
  useEffect(()=>{
    if(!user?.uid)return;
    const keys=[`devmentor_error_prefill:${user.uid}:${scopedProjectId||'global'}`,`devmentor_error_prefill:${user.uid}`];
    const found=keys.find((key)=>storage.getItem(key));
    if(!found)return;
    const value=storage.getItem(found)||'';
    storage.removeItem(found);
    if(value.trim())setManual(value.slice(0,12000));
  },[user?.uid,scopedProjectId]);
  useEffect(()=>{const refresh=()=>setTick(value=>value+1);window.addEventListener('devmentor-activity-changed',refresh);return()=>window.removeEventListener('devmentor-activity-changed',refresh);},[]);
  useEffect(()=>{
    let active=true;setStateError('');setLoading(true);setResolved(readResolved());
    // Account-wide Error Center works without a project. Never read or write a
    // projectWorkspaceState document for the no-project sentinel.
    if(!user?.uid){setLoading(false);return;}
    getResolvedErrors(user.uid,scopedProjectId).then((ids)=>{
      if(!active)return;setResolved(ids);
      storage.setItem(resolvedKey,JSON.stringify(ids));
    }).catch((error)=>{if(active)setStateError(userFacingError(error,'Could not load error resolutions. Retry to reconnect.'));}).finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[user?.uid,scopedProjectId,resolvedKey,loadAttempt]);
  const errors=useMemo(()=>{
    const activityErrors=readActivities(user?.uid,scopedProjectId,100).filter(x=>x.type==='error'&&x.severity==='critical').map(x=>({id:x.id,title:x.title,detail:x.detail||'',createdAt:x.createdAt,screen:x.screen||'ai_lab' as ScreenId}));
    try{const raw=JSON.parse(storage.getItem('devmentor_last_screen_error')||'null');if(raw?.message&&raw.userId===user?.uid&&raw.projectId===scopedProjectId)activityErrors.unshift({id:`workspace:${raw.capturedAt||raw.message}`,title:'Workspace runtime error',detail:String(raw.message),createdAt:raw.capturedAt||new Date().toISOString(),screen:'ai_lab' as ScreenId});}catch{}
    return activityErrors.filter(x=>!resolved.includes(x.id));
  },[user?.uid,scopedProjectId,resolved,tick]);
  const addManual=async()=>{
    if(!manual.trim()||!user?.uid||busy)return;setBusy(true);setStateError('');
    try{await recordActivityDurably(user.uid,{type:'error',title:'Manually recorded error',detail:manual.trim(),projectId:scopedProjectId,screen:'error_center',severity:'critical'});setManual('');setTick(value=>value+1);}
    catch(error){setStateError(userFacingError(error,'The error could not be saved. Your text is still here; retry.'));}
    finally{setBusy(false);}
  };
  const markResolved=async(id:string)=>{
    if(!user?.uid||busy||loading)return;const item=errors.find(entry=>entry.id===id);const next=[...new Set([...resolved,id])];setBusy(true);setStateError('');
    try{await saveResolvedErrors(user.uid,next,scopedProjectId);setResolved(next);storage.setItem(resolvedKey,JSON.stringify(next));recordActivity(user.uid,{type:'error',title:'Recorded error resolved',detail:item?.detail||item?.title||id,projectId:scopedProjectId,screen:'error_center',severity:'success'});}
    catch(error){setStateError(userFacingError(error,'Could not save the resolution. The error remains active; retry.'));}
    finally{setBusy(false);}
  };
  const askMentor=(detail:string)=>{storage.setItem(`devmentor_copilot_prefill:${user?.uid||'anonymous'}`,`Help me debug this exact error. Explain meaning, likely cause, where to inspect, smallest safe fix, and verification steps:\n\n${detail}`);onNavigate('ai_copilot')};
  return <div className="max-w-7xl mx-auto pb-14 space-y-5">
    {loading&&<p role="status" className="text-xs text-ui-muted">Loading recorded error state…</p>}
    {stateError&&<div role="alert" className="rounded-xl border border-ui-danger/25 bg-ui-danger-tint p-3 text-[10px] text-ui-danger">{stateError} <button onClick={()=>setLoadAttempt(value=>value+1)} className="underline ml-2">Retry connection</button></div>}
    <header className="rounded-[32px] border border-ui-danger/25 ui-page-banner p-6 sm:p-8"><div className="flex items-end justify-between gap-4"><div><div className="text-[10px] tracking-[.24em] uppercase text-ui-danger">RECORDED + MANUAL ERRORS</div><h1 className="text-3xl font-bold text-ui-ink mt-2">Error Center</h1><p className="text-xs text-ui-muted mt-3 max-w-3xl leading-6">Shows errors HeyTavo actually recorded plus errors you paste manually. It does not claim to capture terminal/build errors unless they were supplied to the app.</p></div><div className="text-3xl font-bold text-ui-ink">{errors.length}<span className="text-xs text-ui-muted"> active</span></div></div></header>
    <section className="grid lg:grid-cols-[.75fr_1.25fr] gap-4"><div className="rounded-3xl border border-ui-line bg-ui-inset p-5"><div className="flex items-center gap-2 text-sm font-bold text-ui-ink"><TerminalSquare className="w-4 h-4 text-ui-danger"/> Add an error manually</div><textarea aria-label="Error details" value={manual} onChange={e=>setManual(e.target.value)} placeholder="Paste browser, API, Firebase, deployment, or terminal error…" className="mt-4 min-h-[190px] w-full rounded-2xl bg-ui-inset border border-ui-line p-4 font-mono text-[11px] text-ui-body"/><button onClick={addManual} disabled={busy||loading||!manual.trim()} className="mt-3 px-4 py-2.5 rounded-xl bg-rose-600 text-xs font-semibold text-ui-on-solid disabled:opacity-40">Add to Error Center</button></div><div className="space-y-3">{errors.length?errors.map(error=><article key={error.id} className="rounded-3xl border border-ui-danger/25 bg-rose-500/[.025] p-5"><div className="flex items-start justify-between gap-3"><div><div className="text-[9px] uppercase text-ui-danger">ACTIVE PROBLEM</div><h2 className="text-sm font-bold text-ui-ink mt-1">{error.title}</h2><div className="text-[9px] text-ui-muted mt-1">{new Date(error.createdAt).toLocaleString()}</div></div><AlertTriangle className="w-5 h-5 text-ui-danger"/></div><pre className="mt-4 whitespace-pre-wrap text-[10px] leading-5 text-ui-muted rounded-xl border border-ui-line bg-ui-inset p-3">{error.detail}</pre><div className="flex flex-wrap gap-2 mt-4"><button onClick={()=>askMentor(error.detail)} className="px-3 py-2 rounded-xl border border-ui-accent/25 text-[10px] text-ui-accent flex items-center gap-2"><DevMentorLogoIcon className="w-3.5 h-3.5"/> Ask HeyTavo</button><button onClick={()=>onNavigate(error.screen)} className="px-3 py-2 rounded-xl border border-ui-accent/25 text-[10px] text-ui-accent-secondary">Open related workspace</button><button disabled={busy||loading} onClick={()=>markResolved(error.id)} className="px-3 py-2 rounded-xl border border-ui-success/25 text-[10px] text-ui-success flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5"/> Mark resolved</button></div></article>):<div className="rounded-3xl border border-ui-success/25 bg-emerald-500/[.025] p-8 text-center"><CheckCircle2 className="w-6 h-6 text-ui-success mx-auto"/><div className="text-sm font-bold text-ui-ink mt-3">No active recorded errors</div><p className="text-[10px] text-ui-muted mt-2">No unresolved error evidence is recorded for this view. Add an error above if you need help diagnosing it.</p></div>}</div></section>
  </div>;
};
