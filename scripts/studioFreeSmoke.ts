import assert from 'node:assert/strict';
import { freeModels } from '../infra/free/modelVault';
import { defaultStudioModel, studioModels, withFreeFallback, studioFailure } from '../src/studio/freeModels';

const hosted = studioModels(true);
assert.deepEqual(
  studioModels(false).map((m) => m.id),
  ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-4-hydrogen'],
);
assert.deepEqual(
  hosted
    .filter((m) => m.source === 'worker')
    .map((m) => m.id)
    .sort(),
  freeModels.map((m) => m.id).sort(),
);
const calls: string[] = [];
const signal = new AbortController().signal;
const switched: string[] = [];
const notify = (label: string) => switched.push(label);
const fail = async (id: string) => {
  calls.push(id);
  throw { customErrorData: { httpStatus: 429 }, message: 'private details' };
};
const routes: Parameters<typeof withFreeFallback>[2] = {
  spark: fail,
  worker: async (selection) => {
    assert.equal(selection.connectionId, 'workers-free');
    calls.push(selection.modelId);
    if (selection.modelId === 'qwen-coder-32b') throw { status: 503 };
    return 'free result';
  },
};
for (const unsafe of ['byok-example', '["byok-example","gpt-4"]', 'unknown', 'constructor']) {
  await assert.rejects(withFreeFallback(unsafe, signal, routes, notify), /Unknown Studio model/);
}
assert.equal(calls.length, 0);
const result = await withFreeFallback(defaultStudioModel, signal, routes, notify);
assert.equal(result.text, 'free result');
assert.deepEqual(
  calls,
  hosted.slice(0, 5).map((m) => m.id),
);
assert.equal(switched.length, 4);
calls.length = 0;
await assert.rejects(
  withFreeFallback(
    'qwen-coder-32b',
    signal,
    { spark: fail, worker: (selection) => fail(selection.modelId) },
    notify,
  ),
  (e) => studioFailure(e).includes('All available free models'),
);
assert.deepEqual(calls, ['qwen-coder-32b', ...studioModels(false).map((m) => m.id)]);
for (const fault of [
  { status: 403, message: 'quota' },
  { status: 401 },
  { status: 429, code: 'appCheck/failed' },
  { name: 'AbortError' },
  { status: 400 },
]) {
  calls.length = 0;
  await assert.rejects(
    withFreeFallback(
      defaultStudioModel,
      signal,
      {
        ...routes,
        spark: async (id) => {
          calls.push(id);
          throw fault;
        },
      },
      notify,
    ),
    (e) => e === fault,
  );
  assert.deepEqual(calls, [defaultStudioModel]);
}
const stop = new AbortController();
await assert.rejects(
  withFreeFallback(
    defaultStudioModel,
    stop.signal,
    {
      spark: async () => {
        stop.abort();
        throw { status: 429 };
      },
    },
    notify,
  ),
  { name: 'AbortError' },
);
console.log('Studio free-only routing, shared quota limits, cancellation and access controls passed.');
