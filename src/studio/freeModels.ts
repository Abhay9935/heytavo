import { mentorModels } from '../project/aiToolLabel';
import { describeAIFailure } from '../utils/aiFailure';

// Explicit Spark and Workers Free routes only. Never derive this list from user connections.
const spark = ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-4-hydrogen'] as const;
const workers = [
  { id: 'qwen-coder-32b', label: 'Qwen2.5 Coder 32B', source: 'worker' },
  { id: 'llama-3.3-70b', label: 'Llama 3.3 70B', source: 'worker' },
  { id: 'mistral-small-24b', label: 'Mistral Small 3.1 24B', source: 'worker' },
  { id: 'llama-4-scout', label: 'Llama 4 Scout', source: 'worker' },
  { id: 'granite-4-micro', label: 'Granite 4.0 Micro', source: 'worker' },
  { id: 'gpt-oss-20b', label: 'GPT-OSS 20B', source: 'worker' },
  { id: 'gpt-oss-120b', label: 'GPT-OSS 120B', source: 'worker' },
] as const;
export const defaultStudioModel = spark[0];

export function studioModels(hosted: boolean) {
  return [
    ...spark.map((id) => ({ id, label: mentorModels[id], source: 'spark' as const })),
    ...(hosted ? workers : []),
  ];
}

class FreeModelsExhausted extends Error {}

export function studioFailure(error: unknown) {
  return error instanceof FreeModelsExhausted
    ? 'All available free models are at capacity or unavailable. Try again later. You can keep editing and previewing.'
    : 'The AI request failed. Check your connection and sign-in, then try again.';
}

type Routes = {
  spark: (model: (typeof spark)[number]) => Promise<string>;
  worker?: (selection: {
    connectionId: 'workers-free';
    modelId: (typeof workers)[number]['id'];
  }) => Promise<string>;
};

export async function withFreeFallback(
  preferred: string,
  signal: AbortSignal,
  routes: Routes,
  onSwitch: (label: string) => void,
) {
  const available = studioModels(!!routes.worker);
  const first = available.find((m) => m.id === preferred);
  if (!first) throw new Error('Unknown Studio model');
  let workerLimitReached = false;
  let ossLimitReached = false;
  for (const model of [first, ...available.filter((m) => m !== first)]) {
    signal.throwIfAborted();
    if (
      model.source === 'worker' &&
      (workerLimitReached || (ossLimitReached && model.id.startsWith('gpt-oss-')))
    )
      continue;
    if (model !== first) onSwitch(model.label);
    try {
      const text =
        model.source === 'spark'
          ? await routes.spark(model.id)
          : await routes.worker!({ connectionId: 'workers-free', modelId: model.id });
      signal.throwIfAborted();
      return { text, label: model.label, id: model.id };
    } catch (error) {
      signal.throwIfAborted();
      const { kind, status, stage } = describeAIFailure(error);
      const { name, code } = (error ?? {}) as { name?: string; code?: string };
      if (stage?.startsWith('app-check') || status === 401 || status === 403 || name === 'AbortError')
        throw error;
      // Workers share a request limit and the two OSS models share a daily allowance.
      if (model.source === 'worker' && code === 'daily_oss_limit') {
        ossLimitReached = true;
        continue;
      }
      if (model.source === 'worker' && status === 429) workerLimitReached = true;
      if (kind !== 'quota' && kind !== 'model' && !(status === 503 && kind === 'network')) throw error;
    }
  }
  throw new FreeModelsExhausted();
}
