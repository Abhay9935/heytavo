import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, updateDoc, where, writeBatch, type Firestore } from 'firebase/firestore';
import { deleteOwnedProject } from '../src/firebase/projectDeletion';
import { mergeExperimentHistory } from '../src/firebase/aiExperimentDocuments';
import { newExperiment } from '../src/utils/aiExperiments';
import { loadOwnedProjects } from '../src/firebase/projectLoader';

const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080').split(':');
assert.ok(['localhost', '127.0.0.1'].includes(host), 'Local emulator only.');
const env = await initializeTestEnvironment({ projectId: 'demo-devmentor-deletion', firestore: { host, port: Number(port), rules: readFileSync('firestore.rules', 'utf8') } });
const related = ['blueprints', 'roadmapProgress', 'generatedPrompts', 'projectWorkspaceState', 'repositoryScans', 'aiConversations'];
try {
  await env.clearFirestore();
  const a = env.authenticatedContext('user-a').firestore();
  const b = env.authenticatedContext('user-b').firestore();
  const anon = env.unauthenticatedContext().firestore();
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    for (const id of ['sparse', 'full', 'large', 'keep-a']) await setDoc(doc(db, 'projects', id), { ownerId: 'user-a', title: id });
    await setDoc(doc(db, 'projects', 'private-b'), { ownerId: 'user-b', title: 'Private' });
    for (const name of related) {
      await setDoc(doc(db, name, name === 'blueprints' ? 'bp_full' : 'user-a_full'), { ownerId: 'user-a', projectId: 'full' });
      await setDoc(doc(db, name, 'private-b'), { ownerId: 'user-b', projectId: 'private-b' });
    }
    for (let offset = 0; offset < 505; offset += 200) {
      const batch = writeBatch(db);
      for (let i = offset; i < Math.min(offset + 200, 505); i++) batch.set(doc(db, 'roadmapProgress', `large-${i}`), { ownerId: 'user-a', projectId: 'large', taskId: `task-${i}` });
      await batch.commit();
    }
  });
  // Reproduce the original batch failure on a sparse (perfectly valid) project.
  const original = writeBatch(a);
  original.delete(doc(a, 'projects', 'sparse'));
  original.delete(doc(a, 'blueprints', 'bp_sparse'));
  await assertFails(original.commit());
  assert.ok((await getDoc(doc(a, 'projects', 'sparse'))).exists());
  for (const id of ['sparse', 'full', 'large']) {
    await deleteOwnedProject(a as unknown as Firestore, 'user-a', id);
    assert.equal((await getDoc(doc(a, 'projects', id))).exists(), false);
    for (const name of related) assert.equal((await getDocs(query(collection(a, name), where('ownerId', '==', 'user-a'), where('projectId', '==', id)))).size, 0);
    await deleteOwnedProject(a as unknown as Firestore, 'user-a', id); // idempotent retry
  }
  const stale = writeBatch(a);
  stale.update(doc(a, 'projects', 'full'), { title: 'Stale edit' });
  stale.set(doc(a, 'blueprints', 'bp_full'), { ownerId: 'user-a', projectId: 'full' }, { merge: true });
  await assertFails(stale.commit());
  assert.equal((await getDoc(doc(a, 'projects', 'full'))).exists(), false);
  // A fresh authenticated SDK session represents another device/sign-in.
  const fresh = env.authenticatedContext('user-a', { session: 'fresh' }).firestore();
  assert.deepEqual((await loadOwnedProjects(fresh as unknown as Firestore, 'user-a')).map((project) => project.id), ['keep-a']);
  await assert.rejects(deleteOwnedProject(a as unknown as Firestore, 'user-a', 'private-b'));
  await assert.rejects(deleteOwnedProject(anon as unknown as Firestore, 'user-a', 'keep-a'));
  assert.ok((await getDoc(doc(b, 'projects', 'private-b'))).exists());

  for (const name of ['workspaceModelConnections', 'workspaceRuns', 'workspaceRunConfigurations']) {
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), name, 'server-record'), { ownerId: 'user-a', projectId: 'keep-a' });
    });
    await assertFails(getDoc(doc(a, name, 'server-record')));
    await assertFails(updateDoc(doc(a, name, 'server-record'), { marker: 'client' }));
  }

  // All project state enforces both document ownership and real project ownership.
  for (const name of related) {
    const ref = doc(a, name, `ownership-${name}`);
    await assertFails(setDoc(ref, { ownerId: 'user-b', projectId: 'keep-a' }));
    await assertFails(setDoc(ref, { ownerId: 'user-a', projectId: 'private-b' }));
    await assertFails(setDoc(ref, { ownerId: 'user-a', projectId: 'sparse' }));
    await assertFails(setDoc(ref, { projectId: 'keep-a' }));
    await assertSucceeds(setDoc(ref, { ownerId: 'user-a', projectId: 'keep-a' }));
    await assertSucceeds(getDoc(ref));
    await assertFails(getDoc(doc(b, name, ref.id)));
    await assertFails(getDoc(doc(anon, name, ref.id)));
    await assertFails(updateDoc(ref, { ownerId: 'user-b' }));
    await assertSucceeds(updateDoc(ref, { marker: 'updated' }));
    await assertSucceeds(deleteDoc(ref));
  }
  const experimentA = { ...newExperiment('keep-a'), name: 'Experiment A', prompt: 'Real prompt A', outputA: 'Actual model result A' };
  const experimentB = { ...newExperiment('keep-a'), name: 'Experiment B', prompt: 'Real prompt B', outputA: 'Actual model result B' };
  await setDoc(doc(a, 'projectWorkspaceState', 'user-a_keep-a'), { ownerId: 'user-a', projectId: 'keep-a', qaStatus: { test: 'passed' }, resolvedErrorIds: ['error'] });
  await Promise.all([mergeExperimentHistory(a as unknown as Firestore, 'user-a', 'keep-a', [experimentA]), mergeExperimentHistory(fresh as unknown as Firestore, 'user-a', 'keep-a', [experimentB])]);
  const workspace = (await getDoc(doc(a, 'projectWorkspaceState', 'user-a_keep-a'))).data()!;
  assert.equal(workspace.aiExperiments.length, 2, 'Concurrent devices must retain both experiments');
  assert.deepEqual(workspace.qaStatus, { test: 'passed' });
  assert.deepEqual(workspace.resolvedErrorIds, ['error']);
  await assert.rejects(mergeExperimentHistory(b as unknown as Firestore, 'user-a', 'keep-a', [experimentB]));
  await assert.rejects(mergeExperimentHistory(a as unknown as Firestore, 'user-a', 'atomic-lab', []));

  // Atomic project + blueprint creation must remain valid under getAfter rules.
  const creation = writeBatch(a);
  creation.set(doc(a, 'projects', 'atomic'), { ownerId: 'user-a', title: 'Atomic' });
  creation.set(doc(a, 'blueprints', 'bp_atomic'), { ownerId: 'user-a', projectId: 'atomic' });
  await assertSucceeds(creation.commit());
  for (const name of ['practiceProgress', 'practiceSubmissions', 'courseProgress']) {
    await assertSucceeds(setDoc(doc(a, name, 'progress-a'), { ownerId: 'user-a' }));
    await assertFails(getDoc(doc(b, name, 'progress-a')));
    await assertFails(setDoc(doc(a, name, 'forged'), { ownerId: 'user-b' }));
  }
  await assertSucceeds(setDoc(doc(a, 'users', 'user-a'), { resolvedErrorIds: ['manual-error'], preferences: {} }));
  await assertFails(getDoc(doc(b, 'users', 'user-a')));
  await assertSucceeds(setDoc(doc(a, 'users', 'user-a', 'activities', 'error'), { ownerId: 'user-a', type: 'error' }));
  await assertFails(getDoc(doc(b, 'users', 'user-a', 'activities', 'error')));
  await assertFails(setDoc(doc(a, 'users', 'user-a', 'activities', 'forged'), { ownerId: 'user-b' }));
  console.log('Firestore deletion and ownership tests passed: sparse/missing documents, 505 dependents, fresh sessions, atomic creation, all project collections, user/activity/academy isolation.');
} finally { await env.cleanup(); }
