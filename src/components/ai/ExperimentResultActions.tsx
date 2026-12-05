import React, { useState } from 'react';
import type { Project, ScreenId } from '../../types/blueprint';
import { useAuth } from '../../firebase/authContext';
import { storage } from '../../utils/browserStorage';
import { copyTextSafely } from '../../utils/copyText';
import { addExperimentTask, type AiExperiment } from '../../utils/aiExperiments';
import { userFacingError } from '../../utils/userFacingError';

export function ExperimentResultActions({ result, experiment, project, onNavigate, onUpdateProject, onSave, onRetry, disabled = false, variant = 'A' }: {
  result: string; experiment: AiExperiment; project: Project; onNavigate: (screen: ScreenId) => void;
  onUpdateProject: (project: Project) => void | Promise<void>; onSave: () => Promise<void>; onRetry: () => void; disabled?: boolean; variant?: 'A' | 'B';
}) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false), [notice, setNotice] = useState('');
  if (!result) return null;
  const action = async (run: () => Promise<void>, success: string) => {
    if (busy || disabled) return;
    setBusy(true); setNotice('');
    try { await run(); setNotice(success); } catch (error) { setNotice(userFacingError(error, 'The result could not be saved. Retry before leaving this page.')); } finally { setBusy(false); }
  };
  const send = (screen: 'ai_copilot' | 'feature_builder') => {
    const key = screen === 'ai_copilot' ? 'devmentor_copilot_prefill' : 'devmentor_feature_prefill';
    storage.setItem(`${key}:${user?.uid || 'anonymous'}:${project.id}`, `${experiment.goal}\n\nPrompt ${variant}:\n${variant === 'B' ? experiment.promptB : experiment.prompt}\n\nExperiment result to review:\n${result}`);
    onNavigate(screen);
  };
  const apply = async () => {
    const promptId = `lab_${experiment.id}_${variant}`;
    await onUpdateProject({ ...project, blueprint: { ...project.blueprint, promptGenerator: [...project.blueprint.promptGenerator.filter((prompt) => prompt.id !== promptId), { id: promptId, category: 'Debugging & Errors', targetTool: 'HeyTavo', title: `${experiment.name || 'AI Lab result'} · ${variant}`, contextSummary: experiment.goal, promptContent: `${variant === 'B' ? experiment.promptB : experiment.prompt}\n\nReviewed experiment result:\n${result}` }] } });
  };
  return <div className="mt-4 space-y-2">
    <div className="flex flex-wrap gap-2 lab-result-actions">
      <button disabled={busy || disabled} onClick={() => action(async () => { if (!await copyTextSafely(result)) throw new Error('Clipboard unavailable'); }, 'Copied.')}>Copy</button>
      <button disabled={busy || disabled} onClick={() => action(onSave, 'Experiment saved to cloud history.')}>Save</button>
      <button disabled={busy || disabled} onClick={() => action(apply, 'Saved to the project’s Prompt Studio for review.')}>Apply to project</button>
      <button disabled={busy || disabled} onClick={() => send('ai_copilot')}>Send to HeyTavo Chat</button>
      <button disabled={busy || disabled} onClick={() => send('feature_builder')}>Convert to Feature</button>
      <button disabled={busy || disabled} onClick={() => action(async () => { await onUpdateProject(addExperimentTask(project, { ...experiment, id: `${experiment.id}_${variant}` }, result)); }, 'Added to Development Roadmap for review.')}>Convert to Roadmap Task</button>
      <button disabled={busy || disabled} onClick={onRetry}>Try Again</button>
    </div>
    <p className="text-xs text-ui-muted">Apply saves a reviewable result in Prompt Studio. Roadmap conversion adds a task; implementation still needs your review.</p>
    {notice && <p role="status" className="text-xs text-ui-accent-secondary">{notice}</p>}
  </div>;
}
