import assert from 'node:assert/strict';
import { generateKeyPairSync, randomUUID, sign } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import worker from '../infra/free/worker';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const base = 'https://worker.test/api/workspace/';
const origin = 'https://tavoworkbench.web.app';
const project = 'devblueprint-ai-abk-1022';
const now = Math.floor(Date.now() / 1000);
const id = 'proj_' + randomUUID();
const providerKey = 'sb_secret_' + randomUUID();
const models = new Map([
  ['llama-3.3-70b','@cf/meta/llama-3.3-70b-instruct-fp8-fast'],
  ['qwen-coder-32b','@cf/qwen/qwen2.5-coder-32b-instruct'],
  ['mistral-small-24b','@cf/mistralai/mistral-small-3.1-24b-instruct'],
  ['llama-4-scout','@cf/meta/llama-4-scout-17b-16e-instruct'],
  ['granite-4-micro','@cf/ibm-granite/granite-4.0-h-micro'],
  ['gpt-oss-20b','@cf/openai/gpt-oss-20b'],
  ['gpt-oss-120b','@cf/openai/gpt-oss-120b'],
]);
let requested = '';
let calls = 0,
  dbCalls = 0;
const env = {
  SITE_ORIGIN: origin,
  SUPABASE_URL: 'https://test.supabase.co',
  SUPABASE_SECRET_KEY: providerKey,
  MODEL_VAULT: {
    idFromName: (name: string) => name,
    get: () => ({ fetch: async () => Response.json({ allowed: true }) }),
  },
  AI: {
    async run(name: string, opts: any) {
      requested = name;
      assert(!JSON.stringify(opts).includes(providerKey));
      calls++;
      return { response: 'Review the form.' };
    },
  },
};
const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
function signed(uid: string, change: object = {}) {
  const input =
    encode({ alg: 'RS256', kid: 'test' }) +
    '.' +
    encode({
      sub: uid,
      iat: now,
      auth_time: now,
      exp: now + 900,
      iss: 'https://securetoken.google.com/' + project,
      aud: project,
      ...change,
    });
  return input + '.' + sign('RSA-SHA256', Buffer.from(input), privateKey).toString('base64url');
}
const owner = signed('owner');
async function call(
  path: string,
  body?: object,
  expected = 200,
  token = owner,
  site = origin,
  method = body ? 'POST' : 'GET',
) {
  const result = await worker.fetch(
    new Request(base + path, {
      method,
      headers: { origin: site, 'content-type': 'application/json', authorization: 'Bearer ' + token },
      body: body ? JSON.stringify(body) : undefined,
    }),
    env,
  );
  if (site === origin) assert.equal(result.headers.get('access-control-allow-origin'), origin);
  else assert.equal(result.headers.get('access-control-allow-origin'), null);
  const output = await result.text();
  assert(!output.includes(providerKey));
  assert.equal(result.status, expected, path + ' ' + output.slice(0, 100));
  return output ? JSON.parse(output) : null;
}
const real = globalThis.fetch;
const db = process.env.HEYTAVO_TEST_POSTGRES;
globalThis.fetch = async (input, init) => {
  assert.equal(init?.redirect, 'manual', 'workerd requires manual redirect handling');
  const url = String(input);
  if (url.startsWith('https://www.googleapis.com/service_accounts/'))
    return Response.json({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'test' }] });
  if (url.startsWith('https://firestore.googleapis.com/')) {
    assert(url.includes('/projects/' + id + '?mask.fieldPaths=ownerId'));
    return Response.json({ fields: { ownerId: { stringValue: 'owner' } } });
  }
  assert.equal(url, 'https://test.supabase.co/rest/v1/rpc/heytavo_workspace');
  assert.equal(new Headers(init?.headers).get('apikey'), providerKey);
  const { operation, actor, project_id, payload } = JSON.parse(String(init?.body));
  dbCalls++;
  if (!db) return Response.json({ schema: 1 });
  const values = [operation, actor, project_id, JSON.stringify(payload)].map(
    (v) => "convert_from(decode('" + Buffer.from(v).toString('base64') + "','base64'),'UTF8')",
  );
  const output = execFileSync(
    'docker',
    ['exec', '-i', db, 'psql', '-XqAt', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres'],
    {
      input: 'set role service_role;select public.heytavo_workspace(' + values.join(',') + '::jsonb);',
      encoding: 'utf8',
    },
  );
  return Response.json(JSON.parse(output));
};
try {
  const health = await call('health');
  assert(health.freeOnly && health.studioConfigured && !health.runnerConfigured);
  await call('health', undefined, 403, owner, 'https://unrelated.example');
  await call('models', undefined, 204, '', origin, 'OPTIONS');
  await call('models', undefined, 401, '');
  await call('models', undefined, 401, signed('owner', { exp: now - 1 }));
  await call('models', undefined, 401, signed('owner', { aud: 'another' }));
  const list = await call('models');
  assert.equal(list.connections[0].provider, 'cloudflare');
  await call('models', { provider: 'openai' }, 503);
  await call('runs/configuration', undefined, 501);
  await call('mentor', { selection: { connectionId: 'paid' } }, 400);
  const selection = { connectionId: 'workers-free', modelId: 'llama-3.3-70b' };
  await call('mentor', { selection, prompt: 'Hello', imageDataUrl: 'x' }, 400);
  assert.equal(calls, 0);
  assert.equal(
    (await call('mentor', { selection, prompt: 'Hi ' + providerKey })).answer,
    'Review the form.',
  );
  assert.equal(calls, 1);
  assert.equal(requested, models.get(selection.modelId));
  assert.deepEqual(health.freeModels, [...models.keys()]);
  assert.equal(health.personalKeysConfigured, false);
  if (!db) {
    for (const [modelId, target] of models) {
      await call('mentor', { selection: { ...selection, modelId }, prompt:'Review this route' });
      assert.equal(requested,target);
    }
    await call('mentor', { selection:{ ...selection, modelId:'unlisted' },prompt:'Review' }, 400);
    assert.equal(calls, 8);
  }
  const route = 'studio/' + id + '/';
  const before = dbCalls;
  await call(route + 'list', {}, 404, signed('other'));
  await call(route + 'simulate', {}, 404, signed('other'));
  await call(route + 'test', {}, 501);
  await call(route + 'save', { files: [] }, 400);
  assert.equal(dbCalls, before);
  const files = [{ name: 'index.html', language: 'html', content: '<main>Test</main>' }];
  const saved = await call(route + 'save', { files });
  const simulation = await call(route + 'simulate', {});
  console.log('Free Worker passed origin, identity, owner, redaction, model and no-runner checks.');
  if (db) {
    assert.equal(simulation.passed,true);
    assert.deepEqual(simulation.steps.map((step:{actual:number})=>step.actual),[401,200,409,200,200,409]);
    assert.doesNotMatch(JSON.stringify(simulation),/password|cookie|Fictional request/i);
    const version = saved.versions[0];
    assert.deepEqual((await call(route + 'restore', { version })).files, files);
    for (let i = 0; i < 10; i++) await call(route + 'save', { files });
    assert.equal((await call(route + 'list', {})).versions.length, 10);
    await call(route + 'restore', { version }, 404);
    const config = { title: 'Example', label: 'Review', heading: 'Share' };
    const login = { login: 'manager', password: randomUUID() };
    await call(route + 'data', { operation: 'create', version: 0, config, ...login });
    await call(route + 'data', { operation: 'update', version: 0, config }, 409);
    await call(route + 'data', {
      operation: 'update',
      version: 1,
      config: { ...config, label: 'Updated' },
    });
    assert.deepEqual((await call(route + 'data', { operation: 'rollback', version: 2 })).config, config);
    const clientId = randomUUID();
    const inbox = async (action: string, body = {}, expected = 200, client = clientId) => {
      const result = await call(route + 'records', { action, clientId: client, body });
      assert.equal(result.status, expected, action);
      return result.data;
    };
    await inbox('requests', {}, 401);
    await inbox('health');
    const request = { message: 'Sample', reference: randomUUID() };
    await inbox('submit', request);
    await inbox('submit', request, 409);
    await inbox('login', login);
    await inbox('requests', {}, 401, randomUUID());
    const reviewer = { login: 'reviewer', password: randomUUID() };
    await inbox('reviewer', reviewer);
    await inbox('logout');
    await inbox('requests', {}, 401);
    await inbox('login', reviewer);
    await inbox('reviewer', login, 403);
    const { items } = await inbox('requests');
    await inbox('decide', { id: items[0].id, state: 'accepted' });
    await inbox('decide', { id: items[0].id, state: 'declined' }, 409);
    assert.equal((await inbox('requests')).items[0].state, 'accepted');
    console.log('PostgreSQL checkpoints, retention, rollback, roles, sessions and decisions passed.');
  }
} finally {
  globalThis.fetch = real;
}
