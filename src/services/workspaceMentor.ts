import type { User } from 'firebase/auth';
import { workspaceApiFetch } from './workspaceTransport';
import type { WorkspaceModelSelection } from './workspaceModels';

async function mentorRequest<T>(user: User | null, path: string, payload: object, signal?: AbortSignal): Promise<T> {
  if (!user) throw new Error('Sign in to use Mentor and support.');
  const response = await workspaceApiFetch(path, {
    method: 'POST',
    signal,
    headers: { Authorization: `Bearer ${await user.getIdToken()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error || 'The workspace action failed.'), { code: data.code, status: response.status, limit: data.limit });
  return data;
}

export function askRunMentor(user: User | null, runId: string, selection: WorkspaceModelSelection) {
  return mentorRequest<{ answer: string; selection: WorkspaceModelSelection }>(user, `/api/workspace/runs/${encodeURIComponent(runId)}/mentor`, { selection });
}

export async function askProjectMentor(user: User | null, input: { selection: WorkspaceModelSelection; prompt: string; mode: string; imageDataUrl?: string }, signal?: AbortSignal) {
  const deadline = AbortSignal.timeout(60_000);
  const response = await mentorRequest<{ answer: string; selection: WorkspaceModelSelection }>(
    user, '/api/workspace/mentor', input, signal ? AbortSignal.any([signal, deadline]) : deadline,
  );
  if (response?.selection?.connectionId !== input.selection.connectionId || response.selection.modelId !== input.selection.modelId)
    throw Object.assign(new Error('Unexpected model selection.'), { code: 'selection_mismatch' });
  if (typeof response.answer !== 'string' || !response.answer.trim())
    throw Object.assign(new Error('The model returned no answer.'), { status: 502 });
  return response;
}

export function shareWorkspaceRun(user: User | null, runId: string, report: string) {
  return mentorRequest<{ sent: boolean }>(user, `/api/workspace/runs/${encodeURIComponent(runId)}/support`, { report, approved: true });
}

// Provider diagnostics can contain sensitive request data. Only show known reasons.
export function linkedModelFailure(error: unknown, selection: WorkspaceModelSelection) {
  const { code, status, limit } = (error || {}) as {
    code?: string; status?: number; limit?: { kind?: string; retryAfterSeconds?: number };
  };
  const free = selection.connectionId === 'workers-free';
  const model = selection.modelId;
  if (error instanceof Error && error.name === 'TimeoutError')
    return 'No reply within 60 seconds. The request may still finish. HeyTavo did not retry it.';
  switch (code) {
    case 'selection_mismatch':
      return 'The reply did not match the chosen model. Refresh Models before trying again.';
    case 'vault_unavailable':
      return 'HeyTavo cannot access saved connections right now. Try a free model or check back later.';
    case 'quota_exceeded':
      return `${model} has no remaining API quota on this connection. Check the provider’s API balance or choose a free model. Chat subscriptions do not include API credits.`;
    case 'credential_invalid':
      return 'The provider rejected this API key. Replace it in Models or select another connection.';
    case 'connection_missing':
      return 'This connection is no longer available. Reconnect in Models or select another connection.';
    case 'model_unavailable':
    case 'choose_model':
      return `This connection cannot use ${model}. Select a model with API access or check the key’s model permissions.`;
    case 'daily_oss_limit':
      return 'Your 10 daily GPT-OSS requests have been used. Try again after 00:00 UTC.';
    case 'rate_limited': {
      if (limit?.kind === 'zero')
        return `${model} has a zero API limit for this connection. Check the key’s project limits or choose another model.`;
      if (limit?.kind === 'too_large')
        return `This request exceeds the token limit for ${model}. Shorten the request or choose another model.`;
      const kind = limit?.kind === 'tokens' ? 'token' : limit?.kind === 'requests' ? 'request' : 'rate';
      const seconds = limit?.retryAfterSeconds;
      const wait = seconds && Number.isInteger(seconds) && seconds > 0 && seconds <= 86400
        ? `Wait at least ${seconds} ${seconds === 1 ? 'second' : 'seconds'} before retrying.`
        : 'Try later or check the limits for the API project that owns this key.';
      return `${model} reached a provider ${kind} limit (HTTP 429). ${wait}`;
    }
    case 'invalid_request':
      return `The provider rejected the request to ${model}. Try a shorter question or select another text model.`;
    case 'provider_unavailable':
      return `The provider did not complete the request to ${model}. Try later or select another connection.`;
  }
  if (status === 429) return 'HeyTavo allows four Mentor requests per minute. Wait a minute before sending again.';
  if (status === 401 || status === 403) return 'HeyTavo could not verify your session. Sign in again before sending.';
  if (status === 502) return `${model} returned no usable text. Try a shorter question or choose another model.`;
  if (status === 503 && free) return 'The free service is unavailable or its shared allowance ran out. Try again later.';
  if (status === 400 || status === 413) return 'This request was rejected. Shorten your message and remove any attachment.';
  if (error instanceof TypeError) return 'Could not reach the workspace. Check your connection before sending again.';
  return `The workspace could not get a reply from ${model}${status ? ' (HTTP ' + status + ')' : ''}. Try another model or retry later.`;
}
