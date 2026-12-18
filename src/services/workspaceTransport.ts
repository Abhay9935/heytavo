// Only the production site is allowed to use this Worker. Keep local and preview
// builds on their own origins unless a deployment explicitly supplies an API.
export function workspaceOriginFor(siteOrigin: string | undefined, override?: string) {
  return override?.trim() || (siteOrigin === 'https://tavoworkbench.web.app'
    ? 'https://heytavo-workspace-aa38bab2ad9b.abhaykumar77549.workers.dev'
    : '');
}

const configuredOrigin = workspaceOriginFor(globalThis.location?.origin, import.meta.env?.VITE_WORKSPACE_API_ORIGIN);
export const hasHostedWorkspace = Boolean(configuredOrigin);
const READ_TIMEOUT_MS = 15_000;

export class WorkspaceApiRouteError extends Error {
  constructor() {
    super('This site needs a workspace server connection for automated builds and linked models.');
    this.name = 'WorkspaceApiRouteError';
  }
}

export async function workspaceApiFetch(path: string, init?: RequestInit): Promise<Response> {
  if (!path.startsWith('/api/workspace/')) {
    throw new Error('Invalid workspace API path.');
  }

  let endpoint = path;
  if (configuredOrigin) {
    try {
      const origin = new URL(configuredOrigin);
      const resolved = new URL(path, origin);
      if (origin.protocol !== 'https:' || origin.username || origin.password ||
          origin.href !== origin.origin + '/' || resolved.origin !== origin.origin ||
          !resolved.pathname.startsWith('/api/workspace/')) {
        throw new Error('Invalid workspace API origin');
      }
      endpoint = resolved.href;
    } catch {
      throw new WorkspaceApiRouteError();
    }
  }

  const deadline = (init?.method ?? 'GET').toUpperCase() === 'GET' ? AbortSignal.timeout(READ_TIMEOUT_MS) : undefined;
  const signal = deadline && init?.signal ? AbortSignal.any([init.signal, deadline]) : deadline ?? init?.signal;
  let response: Response;
  try {
    response = await fetch(endpoint, { ...init, signal, credentials: 'omit', redirect: 'error' });
  } catch (error) {
    if (deadline?.aborted && !init?.signal?.aborted) {
      throw new Error('The workspace server took too long to respond. Try again shortly.');
    }
    throw error;
  }
  const contentType = response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
  if (contentType !== 'application/json') {
    if (response.ok || response.status === 404) throw new WorkspaceApiRouteError();
    throw new Error('The workspace server is temporarily unavailable. Try again shortly.');
  }
  return response;
}
