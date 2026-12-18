import assert from 'node:assert/strict';
import { workspaceApiFetch, workspaceOriginFor } from '../src/services/workspaceTransport';

const live = 'https://tavoworkbench.web.app';
assert.equal(workspaceOriginFor(live, '  '), 'https://heytavo-workspace-aa38bab2ad9b.abhaykumar77549.workers.dev');
assert.equal(workspaceOriginFor(live, ' https://api.example.org '), 'https://api.example.org');
for (const site of [undefined, 'http://localhost:5173', 'https://devblueprint-ai-abk-1022.web.app',
  'https://tavoworkbench--preview.web.app', live + '.example.org']) {
  assert.equal(workspaceOriginFor(site), '');
}
const originalFetch = globalThis.fetch;
const originalTimeout = AbortSignal.timeout;
let deadline = new AbortController();
let deadlineCount = 0;

try {
  AbortSignal.timeout = (milliseconds) => {
    assert.equal(milliseconds, 15_000);
    deadlineCount++;
    deadline = new AbortController();
    return deadline.signal;
  };
  globalThis.fetch = (_input, init) => new Promise((_resolve, reject) => {
    const signal = init?.signal;
    assert.ok(signal);
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  });

  const stalledRead = workspaceApiFetch('/api/workspace/models');
  deadline.abort(new DOMException('Fixture timeout', 'TimeoutError'));
  await assert.rejects(stalledRead, /took too long to respond/);

  const controller = new AbortController();
  const canceledRead = workspaceApiFetch('/api/workspace/runs', { signal: controller.signal });
  controller.abort();
  await assert.rejects(canceledRead, { name: 'AbortError' });
  assert.equal(deadlineCount, 2);

  globalThis.fetch = async (_input, init) => {
    assert.equal(init?.method, 'POST');
    assert.equal(init?.signal, undefined);
    return Response.json({ ok: true });
  };
  const mutation = await workspaceApiFetch('/api/workspace/runs', { method: 'POST' });
  assert.equal(mutation.ok, true);
  assert.equal(deadlineCount, 2);
} finally {
  globalThis.fetch = originalFetch;
  AbortSignal.timeout = originalTimeout;
}

console.log('Workspace read deadlines and cancellation passed. Mutating requests retain their existing timing.');
