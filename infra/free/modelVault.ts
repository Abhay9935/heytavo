import { createWorkspaceModelProviders, WorkspaceModelError } from '../../server/workspaceModelProviders';
import {
  greeting,
  linkedTestPrompt,
  personalProviderLabels,
  type PersonalProvider,
  type WorkspaceModelConnection,
} from '../../src/types/workspaceModels';

export const freeModels = [
  { id: 'llama-3.3-70b', name: 'Llama 3.3 70B', target: '@cf/meta/llama-3.3-70b-instruct-fp8-fast' },
  { id: 'qwen-coder-32b', name: 'Qwen2.5 Coder 32B', target: '@cf/qwen/qwen2.5-coder-32b-instruct' },
  {
    id: 'mistral-small-24b',
    name: 'Mistral Small 3.1 24B',
    target: '@cf/mistralai/mistral-small-3.1-24b-instruct',
  },
  { id: 'llama-4-scout', name: 'Llama 4 Scout', target: '@cf/meta/llama-4-scout-17b-16e-instruct' },
  { id: 'granite-4-micro', name: 'Granite 4.0 Micro', target: '@cf/ibm-granite/granite-4.0-h-micro' },
  { id: 'gpt-oss-20b', name: 'OpenAI GPT-OSS 20B', target: '@cf/openai/gpt-oss-20b' },
  { id: 'gpt-oss-120b', name: 'OpenAI GPT-OSS 120B', target: '@cf/openai/gpt-oss-120b' },
];
export const providers = Object.keys(personalProviderLabels) as PersonalProvider[];
type Stored = WorkspaceModelConnection & { provider: PersonalProvider; sealed: string };
type Account = { keys: Stored[]; verified: string[] };
type Change =
  | { action: 'reserve-oss' }
  | { action: 'list' }
  | { action: 'save'; record: Stored; previousId?: string }
  | { action: 'remove'; id: string }
  | { action: 'verified' | 'invalid'; id: string; model: string };
type Storage = {
  transaction<T>(callback: (tx: {
    get(key: string): Promise<{ day: string; used: number } | undefined>;
    put(key: string, value: { day: string; used: number }): Promise<void>;
  }) => Promise<T>): Promise<T>;
  get(key: string): Promise<Account | undefined>;
  put(key: string, value: Account): Promise<void>;
};
export type VaultEnv = {
  MODEL_VAULT_KEY?: string;
  MODEL_VAULT?: {
    idFromName(name: string): unknown;
    get(id: unknown): { fetch(url: string, init: RequestInit): Promise<Response> };
  };
};

// A separate SQLite-backed Durable Object per Firebase UID. Accessible only
// through its Worker binding. Keep the read/change/write inside storage gates.
export class ModelVault {
  constructor(private readonly state: { storage: Storage }) {}
  async fetch(request: Request) {
    const change: Change = await request.json();
    const storage = this.state.storage;
    if (change.action === 'reserve-oss') {
      const allowed = await storage.transaction(async tx => {
        const day = new Date().toISOString().slice(0, 10);
        const previous = await tx.get('oss-usage');
        const used = previous?.day === day ? previous.used : 0;
        if (used >= 10) return false;
        await tx.put('oss-usage', { day, used: used + 1 });
        return true;
      });
      return Response.json({ allowed });
    }
    const account: Account = (await storage.get('connections')) ?? { keys: [], verified: [] };
    if (change.action === 'list') return Response.json(account);
    const done = () => Response.json({ ok: true });
    if (change.action === 'save') {
      const index = account.keys.findIndex((k) => k.provider === change.record.provider);
      if (account.keys[index]?.id !== change.previousId) return new Response(null, { status: 409 });
      if (index < 0) account.keys.push(change.record);
      else account.keys[index] = change.record;
    } else if (change.action === 'remove') {
      account.keys = account.keys.filter((k) => k.id !== change.id);
    } else if (change.id === 'workers-free') {
      if (account.verified.includes(change.model)) return done();
      account.verified.push(change.model);
    } else {
      const record = account.keys.find((k) => k.id === change.id);
      if (!record) return done();
      if (change.action === 'invalid') record.status = 'reconnect_required';
      else {
        const item = record.models.find((m) => m.id === change.model);
        if (!item || item.verified) return done();
        item.verified = true;
      }
    }
    await storage.put('connections', account);
    return done();
  }
}

export const enabled = (env: VaultEnv) =>
  !!env.MODEL_VAULT && /^[0-9a-f]{64}$/.test(env.MODEL_VAULT_KEY ?? '');
const missing = () =>
  new WorkspaceModelError('connection_missing', 'Choose an available connection in Models.', 404);
const unavailable = () =>
  new WorkspaceModelError(
    'vault_unavailable',
    'Personal connections are unavailable. Try a free model.',
    503,
  );
const encoder = new TextEncoder();

async function crypt(
  env: VaultEnv,
  uid: string,
  record: Pick<Stored, 'provider' | 'id'>,
  value: string,
  encrypt: boolean,
) {
  const raw = Uint8Array.from(env.MODEL_VAULT_KEY!.match(/../g)!, (pair) => parseInt(pair, 16));
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  const additionalData = encoder.encode(JSON.stringify([uid, record.provider, record.id]));
  if (encrypt) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData },
      key,
      encoder.encode(value),
    );
    return btoa(String.fromCharCode(...iv, ...new Uint8Array(data)));
  }
  const bytes = Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
  return new TextDecoder().decode(
    await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: bytes.slice(0, 12), additionalData },
      key,
      bytes.slice(12),
    ),
  );
}

export function accountModels(env: VaultEnv, uid: string) {
  async function update(change: Change) {
    const vault = env.MODEL_VAULT;
    if (!vault) throw unavailable();
    const result = await vault.get(vault.idFromName(uid)).fetch('https://vault.internal/connections', {
      method: 'POST',
      body: JSON.stringify(change),
    });
    if (result.status === 409)
      throw new WorkspaceModelError('conflict', 'Connection changed. Refresh Models before continuing.', 409);
    if (!result.ok) throw unavailable();
    return result.json();
  }
  const get = async (): Promise<Account> => update({ action: 'list' });
  const adapter = createWorkspaceModelProviders();
  async function list() {
    let account: Account = { keys: [], verified: [] };
    let ready = enabled(env);
    if (ready) {
      try {
        account = await get();
      } catch {
        ready = false;
      }
    }
    const free: WorkspaceModelConnection = {
      id: 'workers-free',
      label: 'Cloudflare Workers AI',
      provider: 'cloudflare',
      status: 'connected',
      models: freeModels.map(({ id, name }) => ({ id, name, verified: account.verified.includes(id) })),
      keyProviders: ready ? providers : [],
    };
    return {
      connections: [free, ...account.keys.map(({ sealed, ...connection }) => connection)],
      freeOnly: true,
    };
  }
  async function connect(body: { provider?: unknown; apiKey?: unknown }, previousId?: string) {
    if (!enabled(env)) throw unavailable();
    const account = await get();
    const previous = account.keys.find((k) => k.id === previousId);
    if (previousId && !previous) throw missing();
    const provider = previous?.provider ?? (body.provider as PersonalProvider);
    const secret = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
    if (!providers.includes(provider) || !/^\S{12,1024}$/.test(secret) || !/^[!-~]+$/.test(secret))
      throw new WorkspaceModelError(
        'invalid_request',
        'Choose a supported provider and enter its API key.',
        400,
      );
    if (!previousId && account.keys.some((k) => k.provider === provider))
      throw new WorkspaceModelError('conflict', 'This provider is already connected. Use Replace key.', 409);
    const catalog = await adapter.list(provider, secret);
    const models = catalog.filter((m) => !m.id.includes(secret) && !m.name.includes(secret)).slice(0, 80);
    if (!models.length)
      throw new WorkspaceModelError(
        'model_unavailable',
        'No supported chat models are available to this API key.',
        400,
      );
    const connection = {
      id: 'byok-' + crypto.randomUUID(),
      provider,
      label: personalProviderLabels[provider],
      status: 'connected' as const,
      models,
    };
    const sealed = await crypt(env, uid, connection, secret, true);
    await update({ action: 'save', record: { ...connection, sealed }, previousId });
    return { connection };
  }
  async function remove(id: string) {
    if (!env.MODEL_VAULT) throw unavailable();
    await update({ action: 'remove', id });
    return { removed: true };
  }
  async function invoke(id: string, model: string, system: string, prompt: string) {
    if (!enabled(env)) throw unavailable();
    const record = (await get()).keys.find((k) => k.id === id);
    if (!record || record.status !== 'connected' || !record.models.some((m) => m.id === model))
      throw missing();
    const secret = await crypt(env, uid, record, record.sealed, false);
    try {
      // A large output budget can consume the token allowance for a tiny greeting.
      const short = record.provider === 'openai' &&
        (prompt === linkedTestPrompt || greeting.test(prompt));
      const result = await adapter.invoke(record.provider, secret, model, {
        system: short ? 'You are Tavo AI. Answer in one short sentence or just the requested number.' : system,
        prompt,
        maxOutputTokens: short ? 256 : 1600,
      });
      return result.text.replaceAll(secret, '[credential removed]');
    } catch (err) {
      if (err instanceof WorkspaceModelError && err.code === 'credential_invalid')
        await update({ action: 'invalid', id, model }).catch(() => {});
      throw err;
    }
  }
  async function verified(id: string, model: string) {
    if (enabled(env)) await update({ action: 'verified', id, model }).catch(() => {});
  }
  async function reserveOss() {
    const result = await update({ action: 'reserve-oss' });
    if (result.allowed !== true)
      throw new WorkspaceModelError('daily_oss_limit', 'Daily GPT-OSS limit reached (10 requests). Resets at 00:00 UTC.', 429);
  }
  return { list, connect, remove, invoke, verified, reserveOss };
}
