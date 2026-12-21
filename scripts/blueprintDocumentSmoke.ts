import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { initializeApp, deleteApp } from 'firebase/app';
import { doc, getFirestore, writeBatch } from 'firebase/firestore';
import { newDiscovery } from '../src/components/discovery/discoveryEngine';
import { draftWithIntake, localTurn, startIntake } from '../src/components/discovery/projectIntake';
import { projectFromDiscovery } from '../src/components/discovery/discoveryProject';
import { BlueprintSizeError, decodeBlueprint, encodeBlueprint } from '../src/firebase/blueprintDocument';
import { sanitizeForFirestore } from '../src/firebase/serialization';
import { readJourney, withJourney } from '../src/project/projectJourney';

const size = (value: unknown) => Buffer.byteLength(JSON.stringify(value));
const idea = 'A long project ' + 'where users share notes about music and videos. '.repeat(79);
assert.ok(idea.length <= 4000);
const draft = newDiscovery();
let plan = localTurn(startIntake(draft), idea);
for (let n = 0; plan.question && n < 10; n++) plan = localTurn(plan, 'Decide later', true);
const tool = { name: 'Codex', context: 'new' as const };
const project = projectFromDiscovery(draftWithIntake(draft, { ...plan, stage: 'brief', reviewed: true, tool }), 'fixture');
const { blueprint } = withJourney(project, { ...readJourney(project), buildTool: tool });
assert.ok(size(blueprint) > 900_000, 'Reproduce the old client-side size rejection');
const encoded = await encodeBlueprint(blueprint);
assert.ok(size(encoded) <= 850_000);
const decoded = await decodeBlueprint({ ...encoded, ownerId: 'fixture', projectId: project.id });
assert.equal(decoded.ownerId, 'fixture');
assert.equal(decoded.projectId, project.id);
for (const [key, value] of Object.entries(blueprint)) {
  if (value !== undefined) assert.deepEqual(decoded[key === 'aiTools' ? 'tools' : key], sanitizeForFirestore(value), key);
}
const legacy = { ...blueprint, geminiData: { version: 1 } };
assert.deepEqual(await decodeBlueprint(legacy), legacy);
const small = projectFromDiscovery(newDiscovery(), 'fixture').blueprint;
const normal = await encodeBlueprint(small);
assert.ok(Array.isArray(normal.promptGenerator));
assert.equal(typeof normal.productPlan, 'object');
const nested = { ...small, geminiData: { answers: [['first', '第二'], ['last', '🚀']] } };
const stored = await encodeBlueprint(nested);
assert.deepEqual((await decodeBlueprint(stored)).geminiData, nested.geminiData);
await assert.rejects(decodeBlueprint({ ...stored, geminiData: stored.geminiData + '!' }));
await assert.rejects(encodeBlueprint({ ...small, geminiData: { random: randomBytes(900000).toString('base64') } }), BlueprintSizeError);

// Construct real SDK mutations without contacting any Firebase service.
const app = initializeApp({ projectId: 'demo-blueprint-storage' }, 'blueprint-storage');
try {
  const db = getFirestore(app);
  for (const data of [normal, encoded, stored]) {
    const ref = doc(db, 'blueprints', 'bp_' + project.id);
    writeBatch(db).set(ref, data);
    writeBatch(db).set(ref, data, { mergeFields: Object.keys(data) });
  }
} finally {
  await deleteApp(app);
}
console.log('Blueprint storage passed for detailed intake, old documents, nested arrays, SDK writes and size limits.');
