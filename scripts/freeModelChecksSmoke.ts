import { askProjectMentor, linkedModelFailure } from '../src/services/workspaceMentor';
import assert from 'node:assert/strict';
import type { User } from 'firebase/auth';
import { freeModels } from '../infra/free/modelVault';
import { checkFreeModels, type ModelCheck } from '../src/services/freeModelChecks';

const user = { getIdToken: async () => 'test-only' } as User;
const models = freeModels.map(({ id, name }) => ({ id, name, verified: false }));
const realFetch = globalThis.fetch;
const now = Date.now;
let clock = 100000;
Date.now = () => clock;
const calls: string[] = [];
const results: ModelCheck[] = [];
let scenario = 'normal';
const controller = new AbortController();
globalThis.fetch = async (path, options) => {
  assert.equal(path, '/api/workspace/mentor');
  assert.equal(options?.method, 'POST');
  const body = JSON.parse(String(options?.body));
  assert.deepEqual(Object.keys(body).sort(), ['mode', 'prompt', 'selection']);
  const { selection, prompt } = body;
  assert.equal(selection.connectionId, 'workers-free');
  calls.push(selection.modelId);
  const [, a, b] = prompt.match(/console.log\((\d+) \+ (\d+)\)/);
  const answer = String(Number(a) + Number(b));
  if (scenario === 'quota' && calls.length === 1) return Response.json({ error: 'Wait' }, { status: 429 });
  if (scenario === 'cancel') controller.abort();
  if (scenario === 'failures') {
    if (calls.length === 1) return Response.json({ selection, answer: '  ' });
    if (calls.length === 2) return Response.json({ selection: { ...selection, modelId: 'wrong' }, answer });
    if (calls.length === 3) return Response.json({ selection, answer: answer + '0' });
    if (calls.length === 4) return Response.json({ error: 'Unavailable' }, { status: 503 });
    return Response.json({ error: 'Sign in' }, { status: 401 });
  }
  return Response.json({ selection, answer: '**' + answer + '** because both are numbers.' });
};
async function run(test: string) {
  scenario = test;
  calls.length = results.length = 0;
  let waits = 0;
  await checkFreeModels(user, models, controller.signal, (message) => {
    if (message.includes('Continuing')) {
      waits++;
      clock += 63000;
    }
  }, result => results.push(result));
  return waits;
}
try {
  assert.equal(await run('normal'), 1);
  assert.deepEqual(calls, models.map(m => m.id));
  assert.equal(results.filter(r => r.outcome === 'Passed').length, models.length);
  assert.equal(new Set(results.map(r => r.question)).size, models.length);
  assert.equal(await run('quota'), 2);
  assert.equal(calls.length, models.length + 1);
  assert.equal(calls[0], calls[1]);
  assert.equal(results.filter(r => r.outcome === 'Passed').length, models.length);
  await run('failures');
  assert.deepEqual(results.map(r => r.outcome), ['Failed', 'Failed', 'Review answer', 'Failed', 'Failed']);
  assert.match(results[3].detail, /HTTP 503/);
  assert.match(results[4].detail, /HTTP 401/);
  await run('cancel');
  assert.equal(calls.length, 1);
  assert.equal(results.length, 0);
  console.log('Free model check routing, replies, quota, errors and cancellation passed.');
} finally {
  globalThis.fetch = realFetch;
  Date.now = now;
}

// Linked models must report the relevant next step without copying provider diagnostics.
const linked = { connectionId: 'byok-test', modelId: 'gpt-6.3-astra' };
for (const [status, code, expected] of [
  [401, 'credential_invalid', /Replace it in Models/],
  [403, 'model_unavailable', /cannot use gpt-6.3-astra/],
  [429, 'quota_exceeded', /API balance/],
  [429, 'rate_limited', /provider rate limit/],
  [429, 'workspace_error', /four Mentor requests/],
  [502, 'workspace_error', /no usable text/],
  [400, 'invalid_request', /rejected the request/],
  [401, 'workspace_error', /Sign in again/],
] as const) {
  const message = linkedModelFailure({ code, status, message: 'private diagnostic' }, linked);
  assert.match(message, expected);
  assert.doesNotMatch(message, /private diagnostic/);
}

// A personal key may have catalog access without inference rights. Reject a
// blank or mismatched response and never automatically retry a billable call.
const input = { selection: linked, mode: 'normal', prompt: 'hello' };
let attempts = 0;
try {
  const fixtures = [
    Response.json({ selection: linked, answer: 'Hello' }),
    Response.json({ selection: linked, answer: ' ' }),
    Response.json({ selection: { ...linked, connectionId: 'another' }, answer: 'Hello' }),
    Response.json({ selection: { ...linked, modelId: 'other' }, answer: 'Hello' }),
    Response.json({ code: 'quota_exceeded', error: 'private diagnostic' }, { status: 429 }),
  ];
  globalThis.fetch = async (path, init) => {
    assert.equal(path, '/api/workspace/mentor');
    assert.deepEqual(JSON.parse(String(init?.body)), input);
    assert.ok(init?.signal);
    return fixtures[attempts++];
  };
  assert.equal((await askProjectMentor(user, input)).answer, 'Hello');
  for (const reason of [/no usable text/, /did not match/, /did not match/, /API balance/]) {
    await assert.rejects(askProjectMentor(user, input), (error: unknown) => reason.test(linkedModelFailure(error, linked)));
  }
  assert.equal(attempts, fixtures.length);
  assert.match(linkedModelFailure(new DOMException('', 'TimeoutError'), linked), /did not retry/);
} finally {
  globalThis.fetch = realFetch;
}

const throttled = (limit: object) => linkedModelFailure({ code: 'rate_limited', status: 429, limit }, linked);
assert.match(throttled({ kind: 'tokens', retryAfterSeconds: 3 }), /gpt-6.3-astra.*token limit.*3 seconds/);
assert.match(throttled({ kind: 'requests' }), /request limit/);
assert.match(throttled({ kind: 'zero' }), /zero API limit/);
assert.match(throttled({ kind: 'too_large' }), /Shorten/);
assert.doesNotMatch(throttled({ kind: 'private diagnostic', retryAfterSeconds: 'private diagnostic' }), /private diagnostic/);
