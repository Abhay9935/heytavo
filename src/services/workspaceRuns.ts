import type { WorkspaceModelSelection } from './workspaceModels';
import type { WorkspaceModelUsage } from '../types/workspaceModels';
import { auth } from '../firebase/config';
import { workspaceApiFetch } from './workspaceTransport';

export type RunUsage = WorkspaceModelUsage;
export interface RunCheck {
  name: string;
  status: 'passed' | 'failed' | 'unavailable';
  output: string;
}
export interface RunConfiguration {
  repository: string;
  branch: string;
  paths: string[];
  checkCommand: string;
}
export interface WorkspaceRun {
  id: string;
  projectId: string;
  task: { id: string; title: string; acceptanceCriteria: string[]; context: string };
  selection: WorkspaceModelSelection;
  configuration: RunConfiguration;
  baseSha: string;
  appliedSha: string | null;
  diff: string;
  checks: RunCheck[];
  blocker: string | null;
  blockerCode: string | null;
  status: 'running' | 'blocked' | 'review' | 'applying' | 'applied';
  usage: RunUsage & { missing: number; unpriced?: number; reserved: number; budget: number };
  attempts: { selection: WorkspaceModelSelection; usage: RunUsage | null; blocker: string | null }[];
  version: number;
  updatedAt: number;
}

export async function workspaceRunRequest<T>(suffix: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const user = auth?.currentUser;
  if (!user) throw new Error('Sign in with Google to run a blueprint task.');
  const response = await workspaceApiFetch('/api/workspace/runs' + suffix, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { Authorization: 'Bearer ' + await user.getIdToken(), 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
    signal,
  });
  const result = await response.json().catch(() => null);
  if (!result) throw new Error('The workspace server returned invalid data. Try again shortly.');
  if (response.status === 501 && result.code === 'guided_only') throw Object.assign(new Error(result.error), {name:'GuidedOnly'});
  if (!response.ok) throw new Error(result.error || 'The build workspace could not complete this request.');
  return result as T;
}
