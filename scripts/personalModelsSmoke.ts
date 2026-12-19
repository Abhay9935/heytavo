import assert from 'node:assert/strict';
import { linkedTestPrompt } from '../src/types/workspaceModels';
import { createWorkspaceModelProviders, WorkspaceModelError } from '../server/workspaceModelProviders';
import { randomBytes } from 'node:crypto';
import { accountModels, freeModels, providers, ModelVault } from '../infra/free/modelVault';

const stores = new Map<string, unknown>();
const usages = new Map<string, { day: string; used: number }>();
const env = {
  MODEL_VAULT_KEY: randomBytes(32).toString('hex'),
  MODEL_VAULT: {
    idFromName: (uid: string) => uid,
    get(id: unknown) {
      const uid = String(id);
      const vault = new ModelVault({
        storage: {
          async transaction(callback) {
            return callback({
              get: async () => usages.get(uid),
              put: async (_, value) => { usages.set(uid, value); },
            });
          },
          async get() {
            return structuredClone(stores.get(uid)) as any;
          },
          async put(_, value) {
            stores.set(uid, structuredClone(value));
          },
        },
      });
      return { fetch: (url: string, init: RequestInit) => vault.fetch(new Request(url, init)) };
    },
  },
};
const supported = {
  openai: ['https://api.openai.com/v1', 'gpt-5', 'responses'],
  anthropic: ['https://api.anthropic.com/v1', 'claude-sonnet-4-6', 'messages'],
  deepseek: ['https://api.deepseek.com', 'deepseek-chat', 'chat/completions'],
  groq: ['https://api.groq.com/openai/v1', 'openai/gpt-oss-20b', 'chat/completions'],
  mistral: ['https://api.mistral.ai/v1', 'mistral-small-latest', 'chat/completions'],
  openrouter: ['https://openrouter.ai/api/v1', 'nvidia/nemotron-3-ultra-550b-a55b:free', 'chat/completions'],
};
const original = globalThis.fetch;
const secret = () => randomBytes(28).toString('hex');
try {
  for (const provider of providers) {
    let key = secret();
    const [base, id, path] = supported[provider];
    let requests = 0;
    let status = 200;
    globalThis.fetch = async (input, init) => {
      requests++;
      assert.equal(init?.redirect, 'manual');
      const h = new Headers(init?.headers);
      assert((provider === 'anthropic' ? h.get('x-api-key') : h.get('Authorization')?.slice(7)) === key);
      if (status !== 200) return Response.json({ error: { message: key } }, { status });
      if (init?.method === 'GET') {
        assert.equal(input, base + '/models' + (provider === 'anthropic' ? '?limit=100' : ''));
        return Response.json({ data: [{ id }, { id: 'whisper-audio' }, { id: key }] });
      }
      assert.equal(input, base + '/' + path);
      const request = JSON.parse(String(init?.body));
      assert.equal(request.model, id);
      if (provider === 'openai')
        assert.equal(request.max_output_tokens, ['hello', linkedTestPrompt].includes(request.input) ? 256 : 1600);
      assert(!String(init?.body).includes(key));
      if (provider === 'openai')
        return Response.json({
          output: [{ type: 'message', content: [{ type: 'output_text', text: 'response' }] }],
        });
      if (provider === 'anthropic') return Response.json({ content: [{ type: 'text', text: 'response' }] });
      return Response.json({ choices: [{ message: { content: 'response' } }] });
    };
    const alice = accountModels(env, 'alice'),
      bob = accountModels(env, 'bob');
    const saved = (await alice.connect({ provider, apiKey: key })).connection;
    assert.equal(saved.models.length, 1);
    assert(!JSON.stringify(stores.get('alice')).includes(key));
    assert(!JSON.stringify(await alice.list()).includes('sealed'));
    assert.equal((await bob.list()).connections.length, 1);
    await assert.rejects(bob.invoke(saved.id, id, 'system', 'prompt'), { code: 'connection_missing' });
    await assert.rejects(bob.connect({ apiKey: key }, saved.id), { code: 'connection_missing' });
    await bob.remove(saved.id);
    await assert.rejects(alice.invoke(saved.id, 'other', 'system', 'prompt'), { code: 'connection_missing' });
    await assert.rejects(alice.connect({ provider, apiKey: key }), { code: 'conflict' });
    assert.equal(requests, 1);
    assert.equal(await alice.invoke(saved.id, id, 'system', 'prompt'), 'response');
    await alice.verified(saved.id, id);
    assert.equal((await alice.list()).connections[1].models[0].verified, true);
    status = 429;
    await assert.rejects(
      alice.invoke(saved.id, id, 'system', 'prompt'),
      (e) => e instanceof WorkspaceModelError && e.code === 'rate_limited' && !e.message.includes(key),
    );
    assert.equal(requests, 3);
    status = 401;
    await assert.rejects(
      alice.invoke(saved.id, id, 'system', 'prompt'),
      (e) => e instanceof WorkspaceModelError && e.code === 'credential_invalid' && !e.message.includes(key),
    );
    assert.equal((await alice.list()).connections[1].status, 'reconnect_required');
    status = 200;
    key = secret();
    const next = (await alice.connect({ apiKey: key }, saved.id)).connection;
    assert.notEqual(next.id, saved.id);
    await assert.rejects(alice.invoke(saved.id, id, 'system', 'prompt'), { code: 'connection_missing' });
    assert.equal(await alice.invoke(next.id, id, 'system', 'prompt'), 'response');
    if (provider === 'openai') {
      for (const prompt of ['hello', linkedTestPrompt]) assert.equal(await alice.invoke(next.id, id, 'system', prompt), 'response');
    }
    await alice.remove(next.id);
    assert.equal((await alice.list()).connections.length, 1);
  }
  const alice = accountModels(env, 'alice');
  assert.equal(freeModels.length, 7);
  for (let i = 0; i < 10; i++) await alice.reserveOss();
  await assert.rejects(alice.reserveOss(), /Daily GPT-OSS limit/);
  await accountModels(env, 'bob').reserveOss();
  usages.set('alice', { day: '2000-01-01', used: 10 });
  await alice.reserveOss();
  await alice.verified('workers-free', freeModels[1].id);
  assert.deepEqual(
    (await alice.list()).connections[0].models.map((m) => m.verified),
    [false, true, false, false, false, false, false],
  );
  console.log(
    'All five personal providers passed with fixtures. Encrypted storage, owner isolation, replacement, removal, billing errors and verification passed.',
  );
} finally {
  globalThis.fetch = original;
}

for (const [detail, headers, code, limit] of [
  [{ type: 'tokens' }, { 'retry-after-ms': '2350' }, 'rate_limited', { kind: 'tokens', retryAfterSeconds: 3 }],
  [{ type: 'requests' }, { 'retry-after': '12' }, 'rate_limited', { kind: 'requests', retryAfterSeconds: 12 }],
  [{ message: 'Limit 0, used 0' }, {}, 'rate_limited', { kind: 'zero' }],
  [{ message: 'Request too large on tokens per minute' }, {}, 'rate_limited', { kind: 'too_large' }],
  [{ code: 'other', type: 'insufficient_quota' }, {}, 'quota_exceeded', undefined],
  [{ message: 'You exceeded your current quota' }, {}, 'quota_exceeded', undefined],
] as const) {
  const adapter = createWorkspaceModelProviders(async () => Response.json(
    { error: { message: 'private diagnostic', ...detail } }, { status: 429, headers: new Headers(headers) },
  ));
  await assert.rejects(adapter.invoke('openai', 'test', 'gpt-5', { system: 'test', prompt: 'hello', maxOutputTokens: 256 }),
    e => {
      assert(e instanceof WorkspaceModelError);
      assert.equal(e.code, code);
      assert.deepEqual(e.limit, limit);
      assert(!JSON.stringify(e).includes('private diagnostic'));
      return true;
    });
}
