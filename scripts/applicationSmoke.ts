import { assertJsonObject } from '../server/requestValidation';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { screenRegistry, screenAliases, resolveScreenId } from '../src/navigation/screenRegistry';
import { normalizeProject, normalizeProjects } from '../src/utils/normalizeProject';
import { generateCustomBlueprint } from '../src/utils/blueprintGenerator';
import { parseFeaturePlan } from '../src/utils/featurePlan';
import { sanitizeForFirestore } from '../src/firebase/serialization';
import { isRepositoryReport } from '../src/utils/repositoryStorage';

// One resolver and one distinct component per canonical screen. Legacy IDs are
// explicit aliases, rather than duplicate route implementations or fallbacks.
const entries = Object.entries(screenRegistry);
assert.equal(new Set(entries.map(([, screen]) => screen.component)).size, entries.length);
for (const [id] of entries) assert.equal(resolveScreenId(id), id);
for (const [alias, target] of Object.entries(screenAliases)) assert.equal(resolveScreenId(alias), target);
for (const invalid of [undefined, null, 'missing', '__proto__', 'constructor']) assert.equal(resolveScreenId(invalid), null);
const registrySource = readFileSync('src/navigation/screenRegistry.ts', 'utf8');
const appSource = readFileSync('src/App.tsx', 'utf8');
for (const [, id, component] of registrySource.matchAll(/^  (\w+): \{ component: (\w+)/gm)) {
  const body = appSource.split(`case '${id}':`)[1]?.split("case '")[0];
  assert.ok(body, `No render case for ${id}`);
  assert.match(body, new RegExp(`<${component}\\b`), `${id} renders the wrong component`);
}
for (const [, name] of registrySource.matchAll(/import\('\.\.\/components\/screens\/(\w+)'\)/g)) {
  assert.ok(existsSync(`src/components/screens/${name}.tsx`), `Missing dynamic screen: ${name}`);
  assert.match(readFileSync(`src/components/screens/${name}.tsx`, 'utf8'), new RegExp(`export (?:const|function) ${name}\\b`));
}

const original = generateCustomBlueprint('Regression project', 'Track campus issues', 'junior_coder', 'web_app', 'react_vite_tailwind');
const normalized = normalizeProject(original)!;
for (const [index, page] of original.blueprint.pages.entries()) for (const [key, value] of Object.entries(page)) assert.deepEqual(normalized.blueprint.pages[index][key as keyof typeof page], value);
assert.equal(normalizeProject({ ...original, ownerId: 'other-user' }, 'current-user'), null);
assert.equal(normalizeProjects([original, original], 'current-user').length, 1);
assert.equal(normalizeProject({ blueprint: {} }), null);
const legacy = normalizeProject({ id: 'legacy', blueprint: { overview: null, pages: [null, {}, {}], frontend: {}, roadmap: [{ tasks: null }], deployment: null } });
assert.ok(legacy);
assert.deepEqual(legacy.blueprint.frontend.componentTree, []);
assert.deepEqual(legacy.blueprint.roadmap[0].tasks, []);
assert.equal(new Set(legacy.blueprint.pages.map((page) => page.id)).size, 2);
assert.equal(typeof legacy.blueprint.overview.recommendedStack.frontend, 'string');
assert.deepEqual(legacy.blueprint.deployment.primaryPlatform.setupSteps, []);
assert.equal(isRepositoryReport({ findings: null }), false);

for (const answer of ['null', '{}', '{"feature":"x","affectedAreas":null}', 'not json']) assert.throws(() => parseFeaturePlan(answer), /incomplete feature plan/);
const plan = { feature: 'Dark mode', why: 'Readable appearance', affectedAreas: ['Settings'], likelyFiles: [], implementationSteps: ['Save theme'], securityImpact: 'No new permissions', databaseImpact: 'User preference', testing: ['Reload'], difficulty: 'Beginner', definitionOfDone: 'Theme persists', verification: ['Switch themes'] };
assert.deepEqual(parseFeaturePlan(JSON.stringify(plan)), plan);

// Optional AI metadata and learning quiz scores used to make Firestore reject
// an entire message/progress write. Preserve special Firestore sentinel objects.
class Sentinel {}
const sentinel = new Sentinel();
assert.deepEqual(sanitizeForFirestore({ messages: [{ role: 'user', text: 'Hello', mode: undefined }], quizScore: undefined, stamp: sentinel }), { messages: [{ role: 'user', text: 'Hello' }], stamp: sentinel });
console.log(`Application regression checks passed: ${entries.length} canonical screens, ${Object.keys(screenAliases).length} aliases, import targets, corrupt data, ownership, feature plans and Firestore serialization.`);

for (const invalid of [null, [], 1, 'text']) assert.throws(() => assertJsonObject(invalid), (error: unknown) => error instanceof Error && 'statusCode' in error && error.statusCode === 400);
assert.doesNotThrow(() => assertJsonObject({message:'hello'}));
