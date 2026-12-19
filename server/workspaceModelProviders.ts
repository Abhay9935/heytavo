import type { WorkspaceModel, WorkspaceModelUsage, PersonalProvider } from '../src/types/workspaceModels';

// Only pass bounded, non-sensitive hints to the client. Provider error text
// can include identifiers, credentials and user input.
type RateLimit = { kind?: 'tokens' | 'requests' | 'too_large' | 'zero'; retryAfterSeconds?: number };

function rateLimitHints(headers: Headers, error: { type?: unknown; message?: unknown } | undefined): RateLimit {
  const message = typeof error?.message === 'string' ? error.message : '';
  const limit: RateLimit = {};
  if (/\blimit[: ]+0(?:\.0+)?(?:\s|,|$)/i.test(message)) limit.kind = 'zero';
  else if (/request too large/i.test(message)) limit.kind = 'too_large';
  else if (error?.type === 'tokens' || /tokens per (minute|day)|\bTP[MD]\b/i.test(message)) limit.kind = 'tokens';
  else if (error?.type === 'requests' || /requests per (minute|day)|\bRP[MD]\b/i.test(message)) limit.kind = 'requests';
  const ms = Number(headers.get('retry-after-ms'));
  const delay = headers.get('retry-after')?.trim();
  let seconds = ms > 0 ? ms / 1000 : Number(delay);
  if (delay && Number.isNaN(seconds)) seconds = (Date.parse(delay) - Date.now()) / 1000;
  if (seconds > 0 && seconds <= 86400 && limit.kind !== 'zero' && limit.kind !== 'too_large')
    limit.retryAfterSeconds = Math.ceil(seconds);
  return limit;
}

export class WorkspaceModelError extends Error {
  constructor(public readonly code: string, message: string, public readonly statusCode: number, public readonly limit?: RateLimit) {
    super(message);
    this.name = 'WorkspaceModelError';
  }
}

export interface WorkspaceModelRequest {
  system: string;
  prompt: string;
  maxOutputTokens: number;
  imageDataUrl?: string;
}

export interface WorkspaceModelResponse {
  text: string;
  usage?: WorkspaceModelUsage;
}

// Featured OpenRouter free coding models, pinned first with clear labels when
// the rotating free catalog includes them. DeepSeek Flash is labelled with its
// source to avoid confusion with the separate DeepSeek BYOK connection.
const featuredFreeModels: Record<string, string> = {
  'nvidia/nemotron-3-ultra-550b-a55b:free': 'NVIDIA Nemotron 3 Ultra (Free)',
  'z-ai/glm-5.3:free': 'GLM 5.3 (Free)',
  'deepseek/deepseek-v4-flash:free': 'DeepSeek Flash (Free · OpenRouter)',
};

export function createWorkspaceModelProviders(fetcher: typeof fetch = fetch) {
  async function request(provider: PersonalProvider, key: string, path: string, body?: object) {
    const base = {
      openai:'https://api.openai.com/v1', anthropic:'https://api.anthropic.com/v1',
      deepseek:'https://api.deepseek.com', mistral:'https://api.mistral.ai/v1', groq:'https://api.groq.com/openai/v1',
      openrouter:'https://openrouter.ai/api/v1',
    }[provider];
    const headers: Record<string, string> = provider !== 'anthropic'
      ? { Authorization: `Bearer ${key}` }
      : { 'x-api-key': key, 'anthropic-version': '2023-06-01' };
    if (body) headers['Content-Type'] = 'application/json';
    let response: Response;
    try {
      response = await fetcher(`${base}${path}`, {
        method: body ? 'POST' : 'GET',
        headers,
        body: body ? JSON.stringify(body) : undefined,
        redirect: 'manual',
        signal: AbortSignal.timeout(45_000),
      });
    } catch {
      throw new WorkspaceModelError('provider_unavailable', 'The model provider could not be reached. Try again or choose another model.', 502);
    }
    const data = await response.json().catch(() => null);
    if (response.ok && data) return data;
    const code = data?.error?.code || data?.error?.type;
    const billingFailure = [data?.error?.code, data?.error?.type].some(value =>
      value === 'insufficient_quota' || value === 'billing_hard_limit_reached')
      || (response.status === 429 && typeof data?.error?.message === 'string'
        && /exceeded your current quota|insufficient credits|credit balance is too low/i.test(data.error.message))
      || (response.status === 400 && typeof data?.error?.message === 'string' && /credit balance is too low/i.test(data.error.message));
    if (billingFailure || response.status === 402)
      throw new WorkspaceModelError('quota_exceeded', 'This API account is out of quota. Check its billing or choose another connection.', 429);
    if (response.status === 401)
      throw new WorkspaceModelError('credential_invalid', 'The provider rejected this API key. Reconnect or choose another connection.', 401);
    if (!body && response.status === 403)
      throw new WorkspaceModelError('credential_invalid', 'This API key cannot list models. Reconnect with a key that can list models.', 403);
    if (response.status === 403 || response.status === 404 || code === 'model_not_found')
      throw new WorkspaceModelError('model_unavailable', 'This connection cannot use the selected model. Choose another model or reconnect.', 403);
    if (response.status === 429)
      throw new WorkspaceModelError('rate_limited', 'The provider rate-limited this connection. Retry later or choose another model.', 429, rateLimitHints(response.headers, data?.error));
    if (response.status === 400)
      throw new WorkspaceModelError('invalid_request', 'The provider rejected this request. It may exceed the model context or use an unsupported model.', 400);
    throw new WorkspaceModelError('provider_unavailable', 'The model provider did not complete the request. Try again or choose another model.', 502);
  }

  async function list(provider: PersonalProvider, key: string): Promise<WorkspaceModel[]> {
    const models = new Map<string, WorkspaceModel>();
    let after = '';
    for (let page = 0; page < 10; page += 1) {
      const path = provider !== 'anthropic' ? '/models' : `/models?limit=100${after ? `&after_id=${encodeURIComponent(after)}` : ''}`;
      const result = await request(provider, key, path);
      if (!Array.isArray(result.data))
        throw new WorkspaceModelError('provider_unavailable', 'The provider returned an invalid model catalog.', 502);
      for (const model of result.data) {
        if (typeof model?.id !== 'string' || !/^[a-z0-9_.:/-]{1,160}$/i.test(model.id)) continue;
        if (provider === 'openai' && (
          !/^(gpt-4(?:\.[1-9]|o)|gpt-[5-9]|o[1-9]|codex|ft:gpt-)/i.test(model.id)
          || /audio|realtime|transcribe|tts|search|image|deep-research|computer-use/i.test(model.id)
        )) continue;
        if (provider === 'anthropic' && !model.id.startsWith('claude-')) continue;
        if (provider === 'mistral' && model.capabilities?.completion_chat === false) continue;
        // OpenRouter is offered for its free tier only: list just the :free
        // variants so a connected key can never be billed through HeyTavo.
        // The free catalog rotates, so models appear/disappear with it.
        if (provider === 'openrouter' && !model.id.endsWith(':free')) continue;
        if (model.active === false || /whisper|embed|moderation|guard|transcri|speech|tts|ocr|rerank|safeguard|audio|compound/i.test(model.id)) continue;
        const featured = provider === 'openrouter' ? featuredFreeModels[model.id] : undefined;
        models.set(model.id, {
          id: model.id,
          name: featured ?? (typeof model.display_name === 'string' ? model.display_name.slice(0, 160)
            : typeof model.name === 'string' ? model.name.slice(0, 160) : model.id),
          verified: false,
        });
      }
      if (provider !== 'anthropic' || !result.has_more) {
        const rank = (id: string) => {
          const index = Object.keys(featuredFreeModels).indexOf(id);
          return index < 0 ? Number.MAX_SAFE_INTEGER : index;
        };
        return [...models.values()]
          .sort((a, b) => rank(a.id) - rank(b.id) || a.name.localeCompare(b.name))
          .slice(0, 300);
      }
      if (typeof result.last_id !== 'string' || result.last_id === after) break;
      after = result.last_id;
    }
    throw new WorkspaceModelError('provider_unavailable', 'The full provider model catalog could not be loaded. Try again.', 502);
  }

  async function invoke(provider: PersonalProvider, key: string, model: string, payload: WorkspaceModelRequest): Promise<WorkspaceModelResponse> {
    if (provider !== 'openai' && provider !== 'anthropic') {
      const result = await request(provider,key,'/chat/completions',{
        model, messages:[{role:'system',content:payload.system},{role:'user',content:payload.prompt}],
        max_tokens:payload.maxOutputTokens,
      });
      const text=result?.choices?.[0]?.message?.content;
      return {text: typeof text === 'string' ? text : ''};
    }
    const isOpenAI = provider === 'openai';
    const image = payload.imageDataUrl
      ? /^data:(image\/(?:png|jpeg|webp));base64,([a-z0-9+/]+={0,2})$/i.exec(payload.imageDataUrl)
      : null;
    if (payload.imageDataUrl && (payload.imageDataUrl.length > 7_000_000 || !image))
      throw new WorkspaceModelError('invalid_request', 'Use a PNG, JPEG, or WebP screenshot under 5 MB.', 400);
    const input = image ? [{ role: 'user', content: [
      { type: 'input_text', text: payload.prompt },
      { type: 'input_image', image_url: payload.imageDataUrl, detail: 'auto' },
    ] }] : payload.prompt;
    const content = image ? [
      { type: 'text', text: payload.prompt },
      { type: 'image', source: { type: 'base64', media_type: image[1], data: image[2] } },
    ] : payload.prompt;
    const body = isOpenAI
      ? { model, instructions: payload.system, input, max_output_tokens: payload.maxOutputTokens, store: false }
      : { model, system: payload.system, messages: [{ role: 'user', content }], max_tokens: payload.maxOutputTokens };
    const data = await request(provider, key, isOpenAI ? '/responses' : '/messages', body);
    type TextPart = { type?: string; text?: string };
    type OutputItem = { type?: string; content?: TextPart[] };
    const output: OutputItem[] = Array.isArray(data.output) ? data.output : [];
    const parts: TextPart[] = isOpenAI
      ? output.filter(item => item?.type === 'message').flatMap(item => Array.isArray(item.content) ? item.content : [])
      : (Array.isArray(data.content) ? data.content : []);
    const text = parts.filter(part => part?.type === (isOpenAI ? 'output_text' : 'text') && typeof part.text === 'string')
      .map(part => part.text).join('\n');
    const recorded = data.usage;
    const count = (value: unknown): number | undefined => Number.isSafeInteger(value) && Number(value) >= 0 ? Number(value) : undefined;
    const inputTokens = count(recorded?.input_tokens);
    const outputTokens = count(recorded?.output_tokens);
    const cachedInputTokens = count(isOpenAI ? recorded?.input_tokens_details?.cached_tokens : recorded?.cache_read_input_tokens);
    const cacheWriteInputTokens = isOpenAI ? undefined : count(recorded?.cache_creation_input_tokens);
    const usage = inputTokens === undefined || outputTokens === undefined ? undefined : {
      inputTokens: inputTokens + (isOpenAI ? 0 : (cachedInputTokens ?? 0) + (cacheWriteInputTokens ?? 0)),
      outputTokens,
      ...(cachedInputTokens === undefined ? {} : { cachedInputTokens }),
      ...(cacheWriteInputTokens === undefined ? {} : { cacheWriteInputTokens }),
    };
    return { text, usage };
  }

  return { list, invoke };
}
