import { auth } from '../firebase/config';
import type { WorkspaceModelConnection, PersonalProvider } from '../types/workspaceModels';
import { workspaceApiFetch } from './workspaceTransport';

export type { WorkspaceModelConnection, WorkspaceModelSelection, WorkspaceProvider, PersonalProvider } from '../types/workspaceModels';

export class WorkspaceModelsRequestError extends Error {
  constructor(message: string, public readonly code: string) {
    super(message);
    this.name = 'WorkspaceModelsRequestError';
  }
}

const endpoint = '/api/workspace/models';

async function modelsRequest<T>(path: string, method = 'GET', body?: object): Promise<T> {
  const user = auth?.currentUser;
  if (!user) throw new WorkspaceModelsRequestError('Sign in before managing model connections.', 'authentication_required');
  const token = await user.getIdToken();
  const response = await workspaceApiFetch(path, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
    redirect: 'error',
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    throw new WorkspaceModelsRequestError(
      typeof result?.error === 'string' ? result.error : 'Could not load model connections. Try again or check the server setup.',
      typeof result?.code === 'string' ? result.code : 'provider_unavailable',
    );
  }
  return result;
}

export async function listWorkspaceConnections() {
  const { connections } = await modelsRequest<{ connections: WorkspaceModelConnection[] }>(endpoint);
  if (!Array.isArray(connections)) {
    throw new WorkspaceModelsRequestError('The workspace API returned an invalid connection list. Try again or check the server setup.', 'configuration_unavailable');
  }
  return connections;
}

export async function connectWorkspaceModel(input: { provider: PersonalProvider; label: string; apiKey: string }) {
  return (await modelsRequest<{ connection: WorkspaceModelConnection }>(endpoint, 'POST', input)).connection;
}

export async function reconnectWorkspaceModel(id: string, apiKey: string) {
  return (await modelsRequest<{ connection: WorkspaceModelConnection }>(`${endpoint}/${encodeURIComponent(id)}`, 'PUT', { apiKey })).connection;
}

export async function disconnectWorkspaceModel(id: string) {
  await modelsRequest(`${endpoint}/${encodeURIComponent(id)}`, 'DELETE');
}
