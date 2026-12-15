import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, query, setDoc, where, type Firestore } from 'firebase/firestore';
import { readOwnedProjectDocument } from '../src/firebase/projectDocuments';
import { EMPTY_PROJECT_ID } from '../src/data/emptyProject';
import { loadOwnedProjects, ProjectLoadError } from '../src/firebase/projectLoader';

const [host, portText] = (process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080').split(':');
assert.ok(host === '127.0.0.1' || host === 'localhost', 'Run these tests only against a local Firestore emulator.');
const firestore = { host, port: Number(portText || 8080), rules: readFileSync('firestore.rules', 'utf8') };
const testEnv = await initializeTestEnvironment({ projectId: 'demo-devmentor-project-loading', firestore });
try {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'projects', 'healthy'), { ownerId: 'user-a', title: 'Healthy project', idea: 'Actual saved idea', createdAt: '2026-01-01T00:00:00Z' });
    await setDoc(doc(db, 'projects', 'missing-blueprint'), { ownerId: 'user-a', title: 'Legacy project', idea: 'Saved project without its blueprint' });
    await setDoc(doc(db, 'projects', 'modern'), { ownerId: 'user-a', title: 'Modern project' });
    await setDoc(doc(db, 'projects', 'private-b'), { ownerId: 'user-b', title: 'Private B' });
    await setDoc(doc(db, 'blueprints', 'bp_healthy'), {
      ownerId: 'user-a', projectId: 'healthy', overview: { summary: 'Saved blueprint content' },
      roadmap: [{ id: 'phase', tasks: [{ id: 'saved', completed: false }, { id: 'legacy' }] }],
    });
    await setDoc(doc(db, 'blueprints', 'bp_modern'), {
      ownerId: 'user-a', projectId: 'modern',
      roadmap: [{ id: 'phase', tasks: [{ id: 'finished', completed: true }] }],
    });
    await setDoc(doc(db, 'blueprints', 'bp_private-b'), { ownerId: 'user-b', projectId: 'private-b', overview: { summary: 'Never visible to A' } });
  });
  const a = testEnv.authenticatedContext('user-a').firestore();
  const c = testEnv.authenticatedContext('user-c').firestore();
  const projects = await getDocs(query(collection(a, 'projects'), where('ownerId', '==', 'user-a')));
  assert.equal(projects.size, 3);
  // Reproduce the old loader: its metadata query succeeds, but the direct read
  // of one absent blueprint is denied, aborting the entire list.
  await assertFails(getDoc(doc(a, 'blueprints', 'bp_missing-blueprint')));
  console.log('Reproduced original failure: an absent blueprint get is permission-denied after the project list succeeds.');

  const progressReads: string[] = [];
  const loaded = await loadOwnedProjects(a as unknown as Firestore, 'user-a', async (ownerId, projectId) => {
    assert.equal(ownerId, 'user-a');
    progressReads.push(projectId);
    return { saved: true, legacy: true };
  });
  assert.equal(loaded.length, 3);
  assert.deepEqual(progressReads, ['healthy'], 'Only a project with legacy task status needs the secondary progress query');
  assert.equal(loaded.find(project => project.id === 'modern')!.blueprint.roadmap[0].tasks[0].completed, true);
  const healthy = loaded.find((project) => project.id === 'healthy')!;
  assert.equal(healthy.blueprint.overview.summary, 'Saved blueprint content');
  assert.equal(healthy.blueprint.roadmap[0].tasks[0].completed, false, 'Canonical task completion wins over older mirrored progress');
  assert.equal(healthy.blueprint.roadmap[0].tasks[1].completed, true, 'Legacy mirrored progress is retained');
  const missing = loaded.find((project) => project.id === 'missing-blueprint')!;
  assert.equal(missing.title, 'Legacy project');
  assert.equal(missing.blueprintStatus, 'missing');
  assert.deepEqual(missing.blueprint.pages, [], 'Never invent a missing blueprint');
  assert.ok(!loaded.some((project) => project.id === 'private-b'));
  assert.deepEqual(await loadOwnedProjects(c as unknown as Firestore, 'user-c'), []);
  await assert.rejects(loadOwnedProjects(a as unknown as Firestore, 'user-b'), (error: unknown) => error instanceof ProjectLoadError && error.code === 'permission-denied' && error.collectionName === 'projects');
  await assertFails(getDoc(doc(a, 'blueprints', 'bp_private-b')));
  console.log('Project loader under real rules: owned projects and orphaned metadata load; other accounts remain inaccessible.');
} finally { await testEnv.cleanup(); }

// A genuinely denied blueprint collection must still fail visibly with the
// correct collection. An empty new account must not query it at all.
const restricted = await initializeTestEnvironment({ projectId: 'demo-devmentor-denied-blueprints', firestore: { ...firestore, rules: `rules_version = '2'; service cloud.firestore { match /databases/{database}/documents { match /projects/{id} { allow read: if request.auth != null && resource.data.ownerId == request.auth.uid; } } }` } });
try {
  await restricted.clearFirestore();
  await restricted.withSecurityRulesDisabled((context) => setDoc(doc(context.firestore(), 'projects', 'owned'), { ownerId: 'user-a', title: 'Owned' }));
  const db = restricted.authenticatedContext('user-a').firestore();
  await assert.rejects(loadOwnedProjects(db as unknown as Firestore, 'user-a'), (error: unknown) => error instanceof ProjectLoadError && error.code === 'permission-denied' && error.collectionName === 'blueprints');
  const empty = restricted.authenticatedContext('new-user').firestore();
  assert.deepEqual(await loadOwnedProjects(empty as unknown as Firestore, 'new-user'), []);
  console.log('Permission failures remain explicit; new accounts do not perform unnecessary blueprint reads.');
} finally { await restricted.cleanup(); }

const legacyRules = `rules_version = '2'; service cloud.firestore { match /databases/{database}/documents { match /{collectionName}/{id} { allow read: if request.auth != null && resource.data.ownerId == request.auth.uid; } } }`;
const legacy = await initializeTestEnvironment({ projectId: 'demo-devmentor-legacy-optional-state', firestore: { ...firestore, rules: legacyRules } });
try {
  await legacy.clearFirestore();
  await legacy.withSecurityRulesDisabled(async (context) => {
    for (const name of ['projectWorkspaceState','aiConversations','repositoryScans']) {
      await setDoc(doc(context.firestore(),name,'user-a_existing'),{ownerId:'user-a',projectId:'existing',marker:'saved-state'});
      await setDoc(doc(context.firestore(),name,'user-b_existing'),{ownerId:'user-b',projectId:'existing',marker:'private-state'});
    }
  });
  const a=legacy.authenticatedContext('user-a').firestore();
  for (const name of ['projectWorkspaceState','aiConversations','repositoryScans'] as const) {
    await assertFails(getDoc(doc(a,name,'user-a_new')));
    assert.equal(await readOwnedProjectDocument(a as unknown as Firestore,name,'user-a','new'),null);
    assert.equal((await readOwnedProjectDocument(a as unknown as Firestore,name,'user-a','existing'))?.marker,'saved-state');
    await assert.rejects(readOwnedProjectDocument(a as unknown as Firestore,name,'user-b','existing'));
    assert.equal(await readOwnedProjectDocument(a as unknown as Firestore,name,'user-a',EMPTY_PROJECT_ID),null);
  }
  console.log('Optional-state reads pass with older owner-only rules: new projects are empty, saved state is retained, cross-account reads fail, and no-project scope is local.');
} finally { await legacy.cleanup(); }
