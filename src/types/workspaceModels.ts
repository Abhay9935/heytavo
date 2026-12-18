export type WorkspaceProvider = 'openai' | 'anthropic';

export const workspaceProviderLabels: Record<WorkspaceProvider, string> = {
  openai: 'OpenAI',
  anthropic: 'Anthropic',
};

export interface WorkspaceModelSelection {
  connectionId: string;
  modelId: string;
}

export interface WorkspaceModel {
  id: string;
  name: string;
  verified: boolean;
}

export interface WorkspaceModelConnection {
  id: string;
  label: string;
  provider: WorkspaceProvider | 'cloudflare';
  models: WorkspaceModel[];
  status: 'connected' | 'reconnect_required';
}

export interface WorkspaceModelUsage {
  inputTokens: number;
  outputTokens: number;
  cachedInputTokens?: number;
  cacheWriteInputTokens?: number;
  estimatedCostUsd?: number;
}
