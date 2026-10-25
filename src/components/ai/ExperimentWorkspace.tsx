import React, { useEffect, useRef, useState } from 'react';
import { Beaker, History, Plus, Sparkles } from 'lucide-react';
import type { Project, ScreenId } from '../../types/blueprint';
import { useAuth } from '../../firebase/authContext';
import { getAiExperiments, saveAiExperiments } from '../../firebase/aiExperimentService';
import { cleanExperiments, evaluationCriteria, experimentMessage, experimentTypes, newExperiment, type AiExperiment } from '../../utils/aiExperiments';
import { storage } from '../../utils/browserStorage';
import { userFacingError } from '../../utils/userFacingError';
import { ExperimentResultActions } from './ExperimentResultActions';
import { buildMentorProjectEvidence } from '../../utils/mentorContext';

export const experimentCacheKey = (uid: string, projectId: string) => `devmentor_lab_history:${uid}:${projectId}`;
const inputClass = 'mt-2 w-full min-w-0 rounded-xl border border-white/10 bg-slate-950 p-3 text-sm text-slate-100';
const panel = 'min-w-0 rounded-3xl border border-white/10 bg-black/20 p-4 sm:p-6';

export function ExperimentWorkspace({ project, onNavigate, onUpdateProject }: { project: Project; onNavigate: (screen: ScreenId) => void; onUpdateProject: (project: Project) => void | Promise<void> }) {
  const { user } = useAuth();
  const uid = user?.uid || 'anonymous';
  const cacheKey = experimentCacheKey(uid, project.id);
  const readCache = () => { try { return cleanExperiments(JSON.parse(storage.getItem(cacheKey) || '[]'), project.id); } catch { return []; } };
  const [history, setHistory] = useState<AiExperiment[]>(readCache);
  const [experiment, setExperiment] = useState<AiExperiment>(() => {
    try { return cleanExperiments([JSON.parse(storage.getItem(`${cacheKey}:draft`) || 'null')], project.id)[0] || newExperiment(project.id); } catch { return newExperiment(project.id); }
  });
  const [view, setView] = useState<'workspace' | 'history'>('workspace');
  const [compare, setCompare] = useState(Boolean(experiment.promptB));
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(''), [notice, setNotice] = useState('');
  const requestRef = useRef<AbortController | null>(null);
  const historyRef = useRef(history); historyRef.current = history;
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; requestRef.current?.abort(); };
  }, []);
  useEffect(() => {
    let active = true;
    getAiExperiments(uid, project.id).then((rows) => {
      if (!active) return;
      setHistory(rows); storage.setItem(cacheKey, JSON.stringify(rows));
    }).catch((error) => { if (active) setNotice(userFacingError(error, 'Cloud experiment history could not be loaded. Cached experiments are available; retry before saving.')); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [uid, project.id, cacheKey]);
  useEffect(() => { storage.setItem(`${cacheKey}:draft`, JSON.stringify(experiment)); }, [cacheKey, experiment]);
  const patch = <K extends keyof AiExperiment>(key: K, value: AiExperiment[K]) => setExperiment((row) => ({ ...row, [key]: value, updatedAt: new Date().toISOString() }));

  const save = async (row = experiment) => {
    const next = cleanExperiments([{ ...row, updatedAt: new Date().toISOString() }, ...historyRef.current.filter((item) => item.id !== row.id)], project.id);
    const canonical = await saveAiExperiments(uid, project.id, next);
    if (!mounted.current) return;
    setHistory(canonical); historyRef.current = canonical; storage.setItem(cacheKey, JSON.stringify(canonical));
  };
  const request = async (message: string, signal: AbortSignal) => {
    if (!user) throw new Error('Sign in to run an experiment.');
    const token = await user.getIdToken();
    const response = await fetch('/api/project-assistant', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ message, project, projectEvidence: buildMentorProjectEvidence(project, user.uid), copilotMode: 'expert', contextPage: 'Mentor AI Lab', conversation: [] }), signal });
    const data: unknown = await response.json();
    if (!data || typeof data !== 'object') throw new Error('Invalid AI response');
    const result = data as { success?: boolean; answer?: unknown; mode?: string };
    if (!response.ok || !result.success) throw new Error('The AI service could not complete this experiment.');
    if (result.mode?.includes('fallback')) throw new Error(result.mode === 'no-key-fallback' ? 'LIVE_AI_NOT_CONFIGURED' : 'LIVE_AI_UNAVAILABLE');
    if (typeof result.answer !== 'string' || !result.answer.trim()) throw new Error('The model returned no output.');
    return result.answer.slice(0, 12000);
  };
  const run = async (variant: 'A' | 'B' | 'improve') => {
    if (busy || loading) return;
    setBusy(variant); setNotice('');
    const controller = new AbortController(); requestRef.current = controller;
    try {
      const output = await request(variant === 'improve' ? `Improve the following prompt for this project's ${experiment.taskType}. Return ONLY the rewritten prompt. Keep the user's intent, add necessary context, constraints, expected output and verification; do not invent file contents.\nGoal: ${experiment.goal}\nExpected output: ${experiment.expectedOutput}\nConstraints: ${experiment.constraints}\nPrompt:\n${experiment.prompt}` : experimentMessage(experiment, variant), controller.signal);
      if (!mounted.current) return;
      const next = { ...experiment, ...(variant === 'improve' ? { prompt: output.slice(0, 4000) } : variant === 'A' ? { outputA: output } : { outputB: output }), updatedAt: new Date().toISOString() };
      setExperiment(next);
      if (variant === 'improve') setNotice('Prompt improved. Review it before running.');
      else {
        storage.setItem(`${cacheKey}:draft`, JSON.stringify(next));
        try { await save(next); if (mounted.current) setNotice(`Output ${variant} saved to cloud history.`); }
        catch (error) { if (mounted.current) setNotice(userFacingError(error, 'Output is in your local draft. Cloud saving failed; use Save to retry.')); }
      }
    } catch (error) {
      if (!controller.signal.aborted && mounted.current) setNotice(error instanceof Error && error.message === 'LIVE_AI_NOT_CONFIGURED' ? 'Live experiments need a server-side Gemini key. Ask the project administrator to configure it, then try again.' : error instanceof Error && error.message === 'LIVE_AI_UNAVAILABLE' ? 'Mentor AI is temporarily unavailable. Your experiment draft is still here; try again shortly.' : userFacingError(error, 'The experiment could not run. Please retry.'));
    } finally { if (mounted.current) setBusy(''); }
  };
  const saveCurrent = async () => {
    if (busy || loading) return;
    setBusy('save'); setNotice('');
    try { await save(); if (mounted.current) setNotice('Experiment saved to cloud history.'); }
    catch (error) { if (mounted.current) setNotice(userFacingError(error, 'The experiment is in your local draft. Cloud saving failed; retry.')); }
    finally { if (mounted.current) setBusy(''); }
  };
  const score = (row: AiExperiment, variant: 'A' | 'B') => {
    const values = Object.values(variant === 'A' ? row.scoresA : row.scoresB);
    return values.length ? `${(values.reduce((total, value) => total + value, 0) / values.length).toFixed(1)}/5 (${values.length}/6 rated)` : 'Not rated';
  };
  return <section className="space-y-4 lab-experiments" aria-label="AI experiment workspace">
    <div className="flex flex-wrap gap-2 lab-result-actions">
      <button disabled={Boolean(busy)} aria-pressed={view === 'workspace'} onClick={() => setView('workspace')}><Beaker className="w-4 h-4"/> Experiment Workspace</button>
      <button disabled={Boolean(busy)} aria-pressed={view === 'history'} onClick={() => setView('history')}><History className="w-4 h-4"/> History ({history.length})</button>
      <button disabled={Boolean(busy)} onClick={() => { setExperiment(newExperiment(project.id)); setCompare(false); setView('workspace'); setNotice(''); }}><Plus className="w-4 h-4"/> New experiment</button>
    </div>
    {loading && <p role="status" className="text-sm text-slate-400">Loading experiment history…</p>}
    {notice && <div role="status" className="rounded-xl border border-cyan-400/20 p-4 text-sm text-cyan-100">{notice}</div>}
    {view === 'history' ? <div className={panel}>
      <h2 className="text-xl font-semibold text-white">AI Experiment History</h2>
      <p className="mt-2 text-xs text-slate-400">The latest 10 experiments for {project.title}. Scores are your evaluations.</p>
      {!history.length && !loading && <div className="py-10 text-center"><p className="text-slate-300">Create your first AI experiment.</p><button className="mt-4 rounded-xl bg-violet-600 px-4 py-3 text-sm text-white" onClick={() => setView('workspace')}>Create experiment</button></div>}
      <div className="mt-4 space-y-3">{history.map((row) => <button key={row.id} className="w-full min-w-0 rounded-2xl border border-white/10 p-4 text-left hover:border-fuchsia-400/30" onClick={() => { setExperiment(row); setCompare(Boolean(row.promptB)); setView('workspace'); }}>
        <div className="flex flex-wrap justify-between gap-2"><strong className="break-words text-white">{row.name || 'Untitled experiment'}</strong><span className="text-xs text-cyan-300">{row.outputA && row.outputB ? 'Compared' : row.outputA || row.outputB ? 'Result saved' : 'Draft'}</span></div>
        <p className="mt-2 text-xs text-slate-400">{project.title} · {new Date(row.updatedAt).toLocaleString()} · A: {score(row, 'A')} · B: {score(row, 'B')}</p>
        <p className="mt-2 line-clamp-2 break-words text-xs text-slate-300">{row.outputA || row.goal}</p>{row.notes && <p className="mt-2 line-clamp-2 text-xs text-slate-400">Notes: {row.notes}</p>}
      </button>)}</div>
    </div> : <>
      <fieldset disabled={Boolean(busy)} className={`${panel} space-y-4`}>
        <legend className="sr-only">Experiment setup</legend>
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold text-white">Define an experiment</h2><span className="max-w-full break-words text-xs text-cyan-200">Project: {project.title}</span></div>
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          <label className="min-w-0 text-xs text-slate-300">Experiment name<input className={inputClass} value={experiment.name} maxLength={120} onChange={(event) => patch('name', event.target.value)}/></label>
          <label className="min-w-0 text-xs text-slate-300">AI task type<select className={inputClass} value={experiment.taskType} onChange={(event) => patch('taskType', event.target.value)}>{experimentTypes.map((type) => <option key={type}>{type}</option>)}</select></label>
        </div>
        <label className="block text-xs text-slate-300">Goal<textarea className={inputClass} rows={2} maxLength={2000} value={experiment.goal} onChange={(event) => patch('goal', event.target.value)}/></label>
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">{([['expectedOutput', 'Expected output'], ['constraints', 'Constraints'], ['testInput', 'Test input']] as const).map(([key, label]) => <label key={key} className="min-w-0 text-xs text-slate-300">{label}<textarea className={inputClass} rows={3} maxLength={key === 'testInput' ? 4000 : 2000} value={experiment[key]} onChange={(event) => patch(key, event.target.value)}/></label>)}</div>
        <label className="flex items-center gap-3 text-sm text-slate-200"><input type="checkbox" checked={compare} onChange={(event) => setCompare(event.target.checked)}/> Compare Prompt A and Prompt B</label>
      </fieldset>
      <div className={`grid min-w-0 gap-4 ${compare ? 'xl:grid-cols-2' : ''}`}>
        {(['A', ...(compare ? ['B'] : [])] as Array<'A' | 'B'>).map((variant) => {
          const promptKey = variant === 'A' ? 'prompt' : 'promptB';
          const result = variant === 'A' ? experiment.outputA : experiment.outputB;
          const scoreKey = variant === 'A' ? 'scoresA' : 'scoresB';
          return <section key={variant} className={panel}>
            <h3 className="font-semibold text-white">Prompt {variant}</h3>
            <label className="block text-xs text-slate-300"><span className="sr-only">Prompt {variant}</span><textarea aria-label={`Prompt ${variant}`} disabled={Boolean(busy)} className={`${inputClass} font-mono`} rows={6} maxLength={4000} value={experiment[promptKey]} onChange={(event) => patch(promptKey, event.target.value)}/></label>
            <div className="mt-3 flex flex-wrap gap-2 lab-result-actions">
              <button disabled={Boolean(busy) || loading || !experiment.name.trim() || !experiment.goal.trim() || !experiment[promptKey].trim()} onClick={() => run(variant)}>{busy === variant ? 'Generating…' : `Run Prompt ${variant}`}</button>
              {variant === 'A' && <button disabled={Boolean(busy) || loading || !experiment.prompt.trim()} onClick={() => run('improve')}><Sparkles className="w-4 h-4"/>{busy === 'improve' ? 'Improving…' : 'Improve with Mentor AI'}</button>}
            </div>
            <div aria-label={`Output ${variant}`} aria-busy={busy === variant} className="mt-4 min-h-32 whitespace-pre-wrap break-words rounded-2xl border border-white/10 bg-slate-950 p-4 text-xs leading-6 text-slate-200">{busy === variant ? 'Mentor AI is running this experiment…' : result || 'Run this prompt to generate an output.'}</div>
            {result && <><ExperimentResultActions variant={variant} result={result} experiment={experiment} project={project} onNavigate={onNavigate} onUpdateProject={onUpdateProject} onSave={() => save()} onRetry={() => run(variant)} disabled={Boolean(busy) || loading}/>
              <fieldset disabled={Boolean(busy)} className="mt-5 grid min-w-0 grid-cols-2 gap-3"><legend className="mb-3 text-xs text-slate-300">Your evaluation — Output {variant} ({score(experiment, variant)})</legend>{evaluationCriteria.map((criterion) => <label key={criterion} className="min-w-0 text-xs text-slate-400">{criterion}<select aria-label={`${criterion} ${variant}`} className={inputClass} value={experiment[scoreKey][criterion] || ''} onChange={(event) => { const next = { ...experiment[scoreKey] }; if (event.target.value) next[criterion] = Number(event.target.value); else delete next[criterion]; patch(scoreKey, next); }}><option value="">Not rated</option>{[1,2,3,4,5].map((value) => <option key={value} value={value}>{value}/5</option>)}</select></label>)}</fieldset>
            </>}
          </section>;
        })}
      </div>
      <section className={panel}><label className="text-sm text-slate-300">Experiment notes<textarea disabled={Boolean(busy)} value={experiment.notes} maxLength={2000} onChange={(event) => patch('notes', event.target.value)} className={inputClass} rows={3}/></label><button disabled={Boolean(busy) || loading || !experiment.name.trim()} onClick={saveCurrent} className="mt-3 min-h-11 rounded-xl bg-fuchsia-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">{busy === 'save' ? 'Saving…' : 'Save experiment'}</button></section>
    </>}
  </section>;
}
