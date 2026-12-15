import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { createWorkspaceMentorHandler } from '../server/workspaceMentor';
import type { RunUsage, WorkspaceRun } from '../src/services/workspaceRuns';

const owner = 'owner';
const selection = { connectionId: 'secondary', modelId: 'anthropic-fixture' };
const run = {
  id: 'field-notes-1',
  projectId: 'studio-north',
  task: {
    id: 'field-notes',
    title: 'Build the Field Notes route',
    acceptanceCriteria: ['Unpublished case studies return 404.'],
    context: 'Public case studies use Firestore.',
  },
  selection: { connectionId: 'active', modelId: 'openai-fixture' },
  diff: '+ getCaseStudy(slug)',
  checks: [{ name: 'Draft visitor check', status: 'failed', output: 'Expected 404, received 200.' }],
  blocker: 'Draft visible to visitors',
  status: 'blocked',
} as WorkspaceRun;
const invocations: Array<{ uid: string; selection: typeof selection; prompt: string }> = [];
const reports: string[] = [];
const usage = { inputTokens: 30, outputTokens: 10 };
const charged: Array<RunUsage | undefined> = [];
async function loadRun(uid: string, runId: string) {
  if (uid !== owner || runId !== run.id) throw Object.assign(new Error('Run not found.'), { statusCode: 404 });
  return run;
}

const handler = createWorkspaceMentorHandler({
  authenticate: async (req) => ({ uid: req.headers.authorization ?? '' }),
  loadRun,
  reserveUsage: async (uid, runId, callback) => {
    const outcome = await callback(await loadRun(uid, runId), 100);
    charged.push(outcome.usage);
    return outcome.result;
  },
  invoke: async (uid, selected, { prompt }) => {
    invocations.push({ uid, selection: selected, prompt });
    if (selected.connectionId === 'expired') throw Object.assign(new Error('Reconnect this connection.'), { statusCode: 401, code: 'credential_invalid' });
    if (selected.connectionId === 'blank') return { text: ' \n ', usage };
    return { text: 'The route checks the slug but skips publication status.', usage };
  },
  deliverReport: async (_, report) => { reports.push(report); },
});
const server = createServer((req, res) => { void handler(req, res); });
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const address = server.address();
assert.ok(address && typeof address === 'object');
const port = address.port;

async function post(path: string, payload: object, user = owner) {
  const response = await fetch(`http://127.0.0.1:${port}/api/workspace${path}`, {
    method: 'POST', headers: { Authorization: user, 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  });
  return { status: response.status, body: await response.json() };
}

try {
  const runPath = `/runs/${run.id}`;
  assert.equal((await post(`${runPath}/mentor`, {})).status, 400);
  assert.equal((await post('/mentor', { prompt: 'Help' })).status, 400);
  assert.equal((await post(`${runPath}/mentor`, { selection }, 'other-user')).status, 404);
  assert.equal(invocations.length, 0);

  const answer = await post(`${runPath}/mentor`, { selection });
  assert.equal(answer.status, 200);
  assert.deepEqual(answer.body.selection, selection);
  assert.deepEqual(invocations[0].selection, selection);
  assert.equal(invocations[0].uid, owner);
  assert.deepEqual(charged, [usage]);
  assert.match(invocations[0].prompt, /Expected 404, received 200/);
  assert.match(invocations[0].prompt, /Public case studies use Firestore/);
  assert.match(invocations[0].prompt, /\+ getCaseStudy\(slug\)/);

  const expired = { ...selection, connectionId: 'expired' };
  const rejected = await post(`${runPath}/mentor`, { selection: expired });
  assert.equal(rejected.status, 401);
  assert.equal(rejected.body.code, 'credential_invalid');
  assert.equal(invocations.length, 2);
  assert.deepEqual(invocations[1].selection, expired);

  const blank = { ...selection, connectionId: 'blank' };
  const runWithoutAnswer = await post(`${runPath}/mentor`, { selection: blank });
  assert.equal(runWithoutAnswer.status, 502);
  assert.equal(runWithoutAnswer.body.code, 'empty_answer');
  assert.deepEqual(charged, [usage, usage], 'a blank provider response still records its actual usage');
  const standaloneWithoutAnswer = await post('/mentor', { selection: blank, prompt: 'Help' });
  assert.equal(standaloneWithoutAnswer.status, 502);
  assert.equal(standaloneWithoutAnswer.body.code, 'empty_answer');

  assert.equal((await post(`${runPath}/support`, { report: 'A report' })).status, 400);
  assert.equal((await post(`${runPath}/support`, { report: 'A report', approved: true }, 'other-user')).status, 404);
  assert.deepEqual(reports, []);
  assert.equal((await post(`${runPath}/support`, { report: 'Reviewed and redacted', approved: true })).status, 200);
  assert.deepEqual(reports, ['Reviewed and redacted']);
  assert.equal(invocations.length, 4);
  console.log('Workspace Mentor smoke passed: explicit billing, ownership, evidence, usage, and approved support sharing.');
} finally {
  server.close();
}
