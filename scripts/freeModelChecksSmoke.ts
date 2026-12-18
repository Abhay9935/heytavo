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
  assert.equal(results.filter(r => r.outcome === 'Passed').length, 5);
  assert.equal(new Set(results.map(r => r.question)).size, 5);
  assert.equal(await run('quota'), 2);
  assert.equal(calls.length, 6);
  assert.equal(calls[0], calls[1]);
  assert.equal(results.filter(r => r.outcome === 'Passed').length, 5);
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
