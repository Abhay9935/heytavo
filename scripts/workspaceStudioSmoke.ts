import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { handleWorkspaceStudio } from '../server/workspaceStudio';

const root = mkdtempSync(join(tmpdir(), 'studio-test-'));
const id = 'proj_' + randomUUID();
const other = 'proj_' + randomUUID();
let owner = 'test-owner';
let uid = owner;
const app = createServer(async (req, res) => {
  await handleWorkspaceStudio(req, res, {
    verify: async () => (uid ? { uid } : null),
    owns: async (user, project) => user === owner && [id, other].includes(project),
  });
});
try {
  app.listen(0, '127.0.0.1');
  await once(app, 'listening');
  const address = app.address();
  assert(address && typeof address !== 'string');
  const base = 'http://127.0.0.1:' + address.port + '/api/workspace/studio/';
  async function post(name: string, body: object = {}, expected = 200, project = id) {
    const response = await fetch(base + project + '/' + name, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    assert.equal(response.status, expected, name);
    assert.equal(response.headers.get('set-cookie'), null);
    return response.json();
  }
  delete process.env.WORKSPACE_DATA_DIR;
  await post('list', {}, 503);
  process.env.WORKSPACE_DATA_DIR = root;
  uid = '';
  await post('list', {}, 401);
  uid = 'different';
  await post('save', {}, 404);
  await post('simulate', {}, 404);
  uid = owner;
  await post('save', { files: [] }, 400);
  const files = [
    {
      name: 'check.test.mjs',
      language: 'js',
      content: "import assert from 'node:assert/strict';assert.equal(1+1,2);",
    },
  ];
  const { versions } = await post('save', { files });
  assert.equal(versions.length, 1);
  assert.deepEqual((await post('list', {}, 200, other)).versions, []);
  assert.deepEqual((await post('restore', { version: versions[0] })).files, files);
  if (process.env.STUDIO_TEST_RUNNER === 'true') {
    process.env.WORKSPACE_SANDBOX_IMAGE ||= 'node:24-bookworm-slim';
    assert.match((await post('test', { files })).message, /^PASSED/);
    console.log('Isolated hosted check passed.');
  } else {
    delete process.env.WORKSPACE_SANDBOX_IMAGE;
    await post('test', { files }, 503);
  }
  const config = { title: 'Inbox', heading: 'Feedback', label: 'Comment' };
  const login = { login: 'operator', password: randomUUID() };
  assert.equal((await post('data', { operation: 'create', version: 0, config, ...login })).version, 1);
  await post('data', { operation: 'update', version: 0, config }, 409);
  const clientId = randomUUID();
  async function inbox(action: string, body = {}, expected = 200, client = clientId) {
    const result = await post('records', { clientId: client, action, body });
    assert.deepEqual(Object.keys(result).sort(), ['data', 'status']);
    assert.equal(result.status, expected, action);
    return result.data;
  }
  assert.equal((await inbox('health')).schema, 1);
  await inbox('requests', {}, 401);
  await inbox('submit', { message: 'Example', reference: randomUUID() });
  await inbox('login', login);
  await inbox('requests', {}, 401, randomUUID());
  const item = (await inbox('requests')).items[0];
  await inbox('decide', { id: item.id, state: 'accepted' });
  const simulation = await post('simulate');
  assert.equal(simulation.passed, true);
  assert.equal(simulation.preserved, true);
  assert.deepEqual(simulation.steps.map((step: {actual:number}) => step.actual), [401,200,409,200,200,409]);
  assert.doesNotMatch(JSON.stringify(simulation), /password|cookie|Fictional request/i);
  const unchanged = (await inbox('requests')).items;
  assert.equal(unchanged.length, 1);
  assert.equal(unchanged[0].state, 'accepted');
  await post('data', { operation: 'update', version: 1, config: { ...config, label: 'New' } });
  assert.equal((await post('data', { operation: 'rollback', version: 2 })).config.label, 'Comment');
  assert.equal((await inbox('requests')).items[0].state, 'accepted');
  await inbox('logout');
  await inbox('requests', {}, 401);
  owner = 'transferred';
  await post('records', { clientId, action: 'health' }, 404);
  uid = owner;
  assert.deepEqual((await post('list')).versions, []);
  await post('records', { clientId, action: 'health' }, 404);
  console.log(
    'Hosted workspace smoke passed with fixture identities, owner isolation, checkpoints, session boundaries and SQLite rollback.',
  );
} finally {
  app.close();
  rmSync(root, { recursive: true, force: true });
}
