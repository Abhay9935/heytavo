import type { User } from 'firebase/auth';
import { workspaceApiFetch } from './workspaceTransport';
import type { WorkspaceModelSelection } from './workspaceModels';

async function mentorRequest<T>(user: User | null, path: string, payload: object): Promise<T> {
  if (!user) throw new Error('Sign in to use Mentor and support.');
  const response = await workspaceApiFetch(path, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await user.getIdToken()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('The workspace service is unavailable.');
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error || 'The workspace action failed.'), { code: data.code });
  return data;
}

export function askRunMentor(user: User | null, runId: string, selection: WorkspaceModelSelection) {
  return mentorRequest<{ answer: string; selection: WorkspaceModelSelection }>(user, `/api/workspace/runs/${encodeURIComponent(runId)}/mentor`, { selection });
}

export function askProjectMentor(user: User | null, input: { selection: WorkspaceModelSelection; prompt: string; mode: string; imageDataUrl?: string }) {
  return mentorRequest<{ answer: string; selection: WorkspaceModelSelection }>(user, '/api/workspace/mentor', input);
}

export function shareWorkspaceRun(user: User | null, runId: string, report: string) {
  return mentorRequest<{ sent: boolean }>(user, `/api/workspace/runs/${encodeURIComponent(runId)}/support`, { report, approved: true });
}
