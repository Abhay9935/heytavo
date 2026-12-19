export const greeting = /^(?:hi|hey|hello|hiya|good (?:morning|afternoon|evening))(?:[ ,]+ta[bv]o(?: ai)?)?[!.?,\s👋]*$/iu;
export const linkedTestPrompt = 'What does console.log(17 + 8) print in JavaScript? Reply with just the number.';

export type WorkspaceProvider = 'openai' | 'anthropic';

export const workspaceProviderLabels: Record<WorkspaceProvider, string> = {
  openai: 'OpenAI',
  anthropic: 'Anthropic',
};

export const personalProviderLabels = {
  openai: 'OpenAI',
  anthropic: 'Anthropic · Claude',
  deepseek: 'DeepSeek',
  mistral: 'Mistral',
  groq: 'Groq',
  openrouter: 'OpenRouter · Free models',
};
export type PersonalProvider = keyof typeof personalProviderLabels;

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
  provider: PersonalProvider | 'cloudflare';
  keyProviders?: PersonalProvider[];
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
