import assert from 'node:assert/strict';
import { addExperimentTask, cleanExperiments, experimentMessage, newExperiment } from '../src/utils/aiExperiments';
import { clearDeletedProjectCache, deletedProjectIds } from '../src/utils/projectCache';
import { projectHandoff } from '../src/utils/projectHandoff';
import { generateCustomBlueprint } from '../src/utils/blueprintGenerator';
import { storage, session } from '../src/utils/browserStorage';
import { userFacingError } from '../src/utils/userFacingError';

const memory = () => Object.create({
  getItem(this: Record<string, string>, key: string) { return Object.hasOwn(this, key) ? this[key] : null; },
  setItem(this: Record<string, string>, key: string, value: string) { this[key] = String(value); },
  removeItem(this: Record<string, string>, key: string) { delete this[key]; },
});
Object.assign(globalThis, { window: { localStorage: memory(), sessionStorage: memory() } });
for (const store of [storage, session]) {
  store.setItem('devmentor_local_projects:user-a', JSON.stringify([{ id: 'project' }, { id: 'project-2' }]));
  store.setItem('devmentor_active_project_id:user-a', 'project');
  store.setItem('devmentor_recent_project_id:user-a', 'project');
  for (const key of ['devmentor_lab_history:user-a:project:draft', 'devmentor_vibe_workspace:user-a:project', 'devmentor_ai_experiments_user-a_project']) store.setItem(key, 'delete');
  store.setItem('devmentor_lab_history:user-a:project-2:draft', 'retain-neighbor');
  store.setItem('devmentor_vibe_workspace:user-b:project', 'retain-other-account');
}
clearDeletedProjectCache('user-a', 'project');
clearDeletedProjectCache('user-a', 'project');
assert.deepEqual(deletedProjectIds('user-a'), ['project']);
for (const store of [storage, session]) {
  assert.equal(store.getItem('devmentor_lab_history:user-a:project:draft'), null);
  assert.equal(store.getItem('devmentor_active_project_id:user-a'), null);
  assert.equal(store.getItem('devmentor_recent_project_id:user-a'), null);
  assert.equal(store.getItem('devmentor_ai_experiments_user-a_project'), null);
  assert.equal(store.getItem('devmentor_lab_history:user-a:project-2:draft'), 'retain-neighbor');
  assert.equal(store.getItem('devmentor_vibe_workspace:user-b:project'), 'retain-other-account');
  assert.deepEqual(JSON.parse(store.getItem('devmentor_local_projects:user-a')!), [{ id: 'project-2' }]);
}
storage.setItem('devmentor_deleted_projects:user-a', '{}');
assert.deepEqual(deletedProjectIds('user-a'), []);

const project = { ...generateCustomBlueprint('Lab project', 'Track project experiments', 'junior_coder', 'web_app', 'react_vite_tailwind'), id: 'lab-project' };
const handoff = projectHandoff({ ...project, ownerId: 'private-owner' }, {
  source: 'Error Center', title: 'Check the recorded error', why: 'private error message',
  screen: 'error_center', where: 'Error Center', difficulty: 'Easy', effort: '10 min',
  prerequisites: [], definitionOfDone: 'No error on reload', verify: 'Reload the page',
});
assert.ok(handoff.includes(project.appIdea));
assert.ok(handoff.includes('Check the recorded error') && handoff.includes('Reload the page'));
assert.doesNotMatch(handoff, /private-owner|private error message/);
for (const task of project.blueprint.roadmap.flatMap(phase => phase.tasks)) {
  assert.ok(handoff.includes(`- [${task.completed ? 'x' : ' '}] ${task.title}`));
}

const experiment = { ...newExperiment(project.id), name: 'Ownership test', goal: 'Validate owner checks', prompt: 'Review rules', promptB: 'Review access', expectedOutput: 'Owner-isolated data', scoresA: { Correctness: 5, Safety: 8, Invented: 3 } };
const rows = cleanExperiments([null, {}, { ...experiment, projectId: 'another-project' }, experiment, experiment], project.id);
assert.equal(rows.length, 1);
assert.deepEqual(rows[0].scoresA, { Correctness: 5 });
assert.ok(experimentMessage(experiment, 'B').includes('Review access'));
assert.ok(experimentMessage(experiment, 'A').includes('Owner-isolated data'));
const updated = addExperimentTask(project, experiment, 'Review rules before release');
assert.equal(updated.blueprint.roadmap.at(-1)?.phaseName, 'Accepted AI Experiments');
assert.equal(updated.blueprint.roadmap.at(-1)?.tasks[0].completed, false);
assert.equal(addExperimentTask(updated, experiment, 'Retry'), updated, 'Retry cannot create duplicate roadmap work');
assert.notEqual(updated, project);
assert.equal(cleanExperiments(Array.from({ length: 20 }, () => newExperiment(project.id)), project.id).length, 10);
assert.equal(cleanExperiments([{ ...experiment, outputA: 'x'.repeat(40000) }], project.id)[0].outputA.length, 12000);
const multilingual = cleanExperiments(Array.from({ length: 10 }, () => ({ ...newExperiment(project.id), outputA: '語'.repeat(12000), outputB: '語'.repeat(12000), prompt: '語'.repeat(4000), promptB: '語'.repeat(4000), testInput: '語'.repeat(4000) })), project.id);
assert.ok(new TextEncoder().encode(JSON.stringify(multilingual)).byteLength < 513000, 'Unicode history must fit safely within Firestore document limits');
assert.equal(cleanExperiments([{ ...experiment, id: 'a'.repeat(120) }, { ...experiment, id: 'a'.repeat(100) + 'b' }], project.id).length, 1, 'Normalized IDs cannot produce duplicate React keys');

const warn = console.warn;
const logs: unknown[][] = [];
console.warn = (...args) => { logs.push(args); };
try {
  const message = userFacingError(Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' }));
  assert.ok(message.includes('sign in again'));
  assert.ok(!message.includes('insufficient permissions'));
  assert.ok(!userFacingError(new Error('TypeError: internal-provider-stack')).includes('internal-provider'));
  assert.ok(userFacingError(new Error('Failed to fetch')).includes('connection'));
  assert.equal(logs.length, 3, 'Technical diagnostics remain logged');
} finally { console.warn = warn; }
console.log('Workspace regression tests passed: scoped cache deletion, tombstones, malformed experiments, evaluation, idempotent roadmap conversion and safe error messages.');
