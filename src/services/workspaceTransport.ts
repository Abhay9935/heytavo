const configuredOrigin = import.meta.env?.VITE_WORKSPACE_API_ORIGIN?.trim();

export function workspaceApiFetch(path: string, init?: RequestInit): Promise<Response> {
  if (!path.startsWith('/api/workspace/')) {
    return Promise.reject(new Error('Invalid workspace API path.'));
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
      return Promise.reject(new Error('The workspace API origin is misconfigured.'));
    }
  }

  return fetch(endpoint, { ...init, credentials: 'omit', redirect: 'error' });
}
