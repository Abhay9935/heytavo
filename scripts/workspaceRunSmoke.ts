import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DocumentReference, Firestore, Transaction } from 'firebase-admin/firestore';
import { reserveWorkspaceRun } from '../server/workspaceRunReservation';
import { checkWorkspaceChanges, workspaceRunnerBlocker } from '../server/workspaceSandbox';
import { createReviewDiff, parseEdits } from '../server/workspaceRepository';

// Replays a transaction callback on contention the way Firestore retries after
// another request creates the deterministic task document.
let stored: { id: string } | undefined;
const fixture = {
  async runTransaction(callback) {
    const proposed = () => ({ data: () => stored });
    let pending: { id: string } | undefined;
    const transaction = {
      get: async () => proposed(),
      create: (_ref: DocumentReference, candidate: { id: string }) => { pending = candidate; },
    } as unknown as Transaction;
    const result = await callback(transaction);
    if (pending && stored) return callback(transaction);
    if (pending) stored = pending;
    return result;
  },
} as Pick<Firestore, 'runTransaction'>;
let paidInvocations = 0;
const start = async () => {
  const reservation = await reserveWorkspaceRun(fixture, {} as DocumentReference, { id: 'studio-field-notes' });
  if (reservation.acquired) paidInvocations++;
  return reservation.run;
};
const [left, right] = await Promise.all([start(), start()]);
assert.deepEqual(left, right);
assert.equal(paidInvocations, 1);
assert.equal((await start()).id, left.id);
assert.equal(paidInvocations, 1);

const source = 'export const route = () => 404;\n';
const failed = `import {projects} from './projects.mjs';
export const route = slug => projects.some(project => project.slug === slug) ? 200 : 404;
`;
const fixed = failed.replace('project.slug === slug', 'project.slug === slug && project.published');
const target = 'src/field-notes.mjs';
const proposed = parseEdits(JSON.stringify({ edits: [{ path: target, content: fixed }] }), [target]);
const diff = createReviewDiff([{ path: target, content: source, mode: '100644' }], proposed);
assert.match(diff, /^diff --git a\/src\/field-notes.mjs/);
assert.match(diff, /project\.published/);
assert.throws(() => parseEdits(JSON.stringify({ edits: [{ path: '.env', content: 'no' }] }), [target]));
console.log('Workspace run reservation and patch fixtures passed.');

const configuredImage = process.env.WORKSPACE_SANDBOX_IMAGE;
process.env.WORKSPACE_SANDBOX_IMAGE = 'invalid image name';
assert.match(await workspaceRunnerBlocker() || '', /not configured/);
if (configuredImage) process.env.WORKSPACE_SANDBOX_IMAGE = configuredImage;
else delete process.env.WORKSPACE_SANDBOX_IMAGE;

if (process.env.WORKSPACE_SANDBOX_IMAGE) {
  assert.equal(await workspaceRunnerBlocker(), undefined);
  const staging = await mkdtemp(join(tmpdir(), 'heytavo-studio-'));
  try {
    const repo = join(staging, 'studio-north');
    await mkdir(join(repo, 'src'), { recursive: true });
    await writeFile(join(repo, target), source);
    await writeFile(join(repo, 'src/projects.mjs'), `export const projects = [
      { slug: 'field-notes', published: true },
      { slug: 'draft', published: false },
    ];`);
    await writeFile(join(repo, 'src/field-notes.test.mjs'), `import { test } from 'node:test';
import { equal } from 'node:assert/strict';
import { route } from './field-notes.mjs';
test('A published project opens by slug.', () => equal(route('field-notes'), 200));
test('An unknown slug returns 404.', () => equal(route('unknown'), 404));
test('An unpublished project returns 404.', () => equal(route('draft'), 404));
`);
    const archive = execFileSync('tar', ['-czf', '-', '-C', staging, 'studio-north']);
    const command = 'node --test src/field-notes.test.mjs';
    const first = await checkWorkspaceChanges(archive, [{ path: target, content: failed }], command);
    assert.equal(first.status, 'failed', first.output);
    assert.match(first.output, /An unpublished project returns 404/);
    const second = await checkWorkspaceChanges(archive, proposed, command);
    assert.equal(second.status, 'passed', second.output);
    assert.match(second.output, /pass 3/);
    console.log('Studio North passed three gVisor checks after its unpublished-project failure was fixed.');
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}
