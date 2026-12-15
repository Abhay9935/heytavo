import assert from 'node:assert/strict';
import { createWorkspaceModels, WorkspaceModelError } from '../server/workspaceModels';
import { createWorkspaceModelProviders } from '../server/workspaceModelProviders';

type Store = NonNullable<Parameters<typeof createWorkspaceModels>[0]>;
type Record = Parameters<Store['create']>[0];
const records = new Map<string, Record>();
const store: Store = {
  async get(id) { return records.get(id); },
  async list(uid) { return [...records.values()].filter(record => record.ownerId === uid); },
  async create(record) { records.set(record.id, record); },
  async change(id, uid, update) {
    const record = records.get(id);
    if (!record || record.ownerId !== uid) throw new WorkspaceModelError('connection_missing', 'Connection missing.', 404);
    const changes = update(record);
    if (changes) records.set(id, { ...record, ...changes });
    else records.delete(id);
  },
};

const openAiKey = 'sk-probe-openai-byok-fixture';
const replacementKey = 'sk-probe-replacement-fixture';
const anthropicKey = 'sk-ant-probe-byok-fixture';
const requests: { url: string; key: string | null; body: ReturnType<typeof JSON.parse> }[] = [];
let providerFailure: 'credential' | 'quota' | undefined;
const fixtureFetch: typeof fetch = async (request, init) => {
  const url = String(request);
  const headers = new Headers(init?.headers);
  const key = headers.get('Authorization')?.replace(/^Bearer /, '') ?? headers.get('x-api-key');
  const body = init?.body ? JSON.parse(String(init.body)) : null;
  requests.push({ url, key, body });
  if (url === 'https://api.openai.com/v1/models') {
    assert.ok(key === openAiKey || key === replacementKey);
    return Response.json({ data: [{ id: 'gpt-5' }, { id: 'gpt-4o-audio-preview' }] });
  }
  if (url.includes('api.anthropic.com/v1/models')) {
    assert.equal(key, anthropicKey);
    return url.endsWith('after_id=claude-first')
      ? Response.json({ data: [{ id: 'claude-second', display_name: 'Claude second' }], has_more: false })
      : Response.json({ data: [{ id: 'claude-first' }], has_more: true, last_id: 'claude-first' });
  }
  if (providerFailure === 'credential')
    return Response.json({ error: { message: `Invalid API key ${key}` } }, { status: 401 });
  if (providerFailure === 'quota')
    return Response.json({ error: { code: 'insufficient_quota', message: `Billing problem for ${key}` } }, { status: 429 });
  if (url === 'https://api.openai.com/v1/responses') {
    assert.ok(key === openAiKey || key === replacementKey);
    assert.equal(body.store, false);
    return Response.json({
      output: [{ type: 'message', content: [{ type: 'output_text', text: 'Provider result' }] }],
      usage: { input_tokens: 20, output_tokens: 10, input_tokens_details: { cached_tokens: 12 } },
    });
  }
  assert.equal(url, 'https://api.anthropic.com/v1/messages');
  assert.equal(key, anthropicKey);
  return Response.json({
    content: [{ type: 'text', text: 'Claude result' }],
    usage: { input_tokens: 5, output_tokens: 10, cache_creation_input_tokens: 8, cache_read_input_tokens: 12 },
  });
};

const models = createWorkspaceModels(store, createWorkspaceModelProviders(fixtureFetch), () => Buffer.alloc(32, 8));
const alice = await models.connect('alice', { provider: 'openai', apiKey: openAiKey });
const bob = await models.connect('bob', { provider: 'anthropic', apiKey: anthropicKey, label: 'Work' });
assert.equal(alice.models.length, 1);
assert.equal(alice.models[0].verified, false);
assert.equal(bob.models.length, 2);
assert.equal((await models.list('bob'))[0].label, 'Work');
assert.notEqual(records.get(alice.id)?.encryptedKey, openAiKey);
assert.ok(!JSON.stringify(records.get(alice.id)).includes(openAiKey));
assert.ok(!JSON.stringify(await models.list('alice')).includes('encryptedKey'));
assert.deepEqual((await models.list('alice')).map(connection => connection.id), [alice.id]);

const payload = { system: 'Advisory review', prompt: 'Review this diff', maxOutputTokens: 128 };
const selected = { connectionId: alice.id, modelId: 'gpt-5' };
let count = requests.length;
await assert.rejects(models.invoke('bob', selected, payload), { code: 'connection_missing' });
await assert.rejects(models.connect('bob', { apiKey: replacementKey }, alice.id), { code: 'connection_missing' });
await assert.rejects(models.disconnect('bob', alice.id), { code: 'connection_missing' });
assert.equal(requests.length, count);
assert.deepEqual(await models.invoke('alice', selected, payload), {
  text: 'Provider result', usage: { inputTokens: 20, outputTokens: 10, cachedInputTokens: 12 },
});
assert.equal((await models.list('alice'))[0].models[0].verified, true);
const imageDataUrl = 'data:image/png;base64,AAAA';
process.env.WORKSPACE_MODEL_USD_PER_MILLION = JSON.stringify({
  'anthropic/claude-first': { input: 2, output: 10, cacheRead: 1, cacheWrite: 3 },
});
assert.deepEqual(await models.invoke('bob', { connectionId: bob.id, modelId: 'claude-first' }, { ...payload, imageDataUrl }), {
  text: 'Claude result', usage: { inputTokens: 25, outputTokens: 10, cachedInputTokens: 12, cacheWriteInputTokens: 8, estimatedCostUsd: 0.000146 },
});
assert.deepEqual(requests.at(-1)?.body.messages[0].content[1].source, { type: 'base64', media_type: 'image/png', data: 'AAAA' });

providerFailure = 'quota';
await assert.rejects(models.invoke('alice', selected, payload), error => error instanceof WorkspaceModelError && error.code === 'quota_exceeded' && !error.message.includes(openAiKey));
providerFailure = 'credential';
await assert.rejects(models.invoke('alice', selected, payload), error => error instanceof WorkspaceModelError && error.code === 'credential_invalid' && !error.message.includes(openAiKey));
assert.equal((await models.list('alice'))[0].status, 'reconnect_required');
count = requests.length;
await assert.rejects(models.invoke('alice', selected, payload), { code: 'credential_invalid' });
assert.equal(requests.length, count);

providerFailure = undefined;
await models.connect('alice', { apiKey: replacementKey }, alice.id);
await models.invoke('alice', selected, payload);
assert.equal(requests.at(-1)?.key, replacementKey);
await models.disconnect('alice', alice.id);
assert.ok(!records.has(alice.id));
await assert.rejects(models.invoke('alice', selected, payload), { code: 'connection_missing' });
assert.deepEqual(await models.list('alice'), []);
console.log('Model connections verified with provider fixtures.');
