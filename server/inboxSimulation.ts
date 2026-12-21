import { randomUUID } from 'node:crypto';
import { api, openStore } from '../src/studio/records/records.mjs';

// This workflow accepts no file paths, credentials, SQL or project data. Only
// status codes, timing and the final invariant leave the disposable database.
export function simulateInbox() {
  const manager = { login: 'manager', password: randomUUID() };
  const store = openStore(':memory:', manager);
  const scope = randomUUID();
  const steps: { label: string; expected: number; actual: number; ms: number }[] = [];
  let session = '';
  function check(label: string, action: string, body: object | undefined, expected: number) {
    const before = performance.now();
    const res = api(store, action, body ? 'POST' : 'GET', body, session, scope, '/');
    steps.push({
      label,
      expected,
      actual: res.status,
      ms: Math.round((performance.now() - before) * 100) / 100,
    });
    if ('cookie' in res && res.cookie) session = res.cookie;
  }
  try {
    const request = { reference: randomUUID(), message: 'Fictional request' };
    check('Visitor tries to read private requests', 'requests', undefined, 401);
    check('Visitor submits a request', 'submit', request, 200);
    check('Visitor retries the same submission', 'submit', request, 409);
    check('Manager signs in', 'login', manager, 200);
    check('Manager declines the request', 'decide', { id: 1, state: 'declined' }, 200);
    check('Stale tab tries to accept it', 'decide', { id: 1, state: 'accepted' }, 409);
    const rows = store.db.prepare('SELECT state FROM requests').all();
    const preserved = rows.length === 1 && rows[0].state === 'declined';
    return { steps, preserved, passed: preserved && steps.every((s) => s.expected === s.actual) };
  } finally {
    store.db.close();
  }
}
