const configuredOrigin = import.meta.env?.VITE_WORKSPACE_API_ORIGIN?.trim();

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

  const response = await fetch(endpoint, { ...init, credentials: 'omit', redirect: 'error' });
  const contentType = response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
  if (contentType !== 'application/json') {
    if (response.ok || response.status === 404) throw new WorkspaceApiRouteError();
    throw new Error('The workspace server is temporarily unavailable. Try again shortly.');
  }
  return response;
}
