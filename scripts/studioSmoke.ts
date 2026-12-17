import assert from 'node:assert/strict';
import { newDiscovery } from '../src/components/discovery/discoveryEngine';
import { projectFromDiscovery } from '../src/components/discovery/discoveryProject';
import { startIntake, localTurn } from '../src/components/discovery/projectIntake';
import { isProductPlan } from '../src/project/validateProductPlan';
import { validPath, missingIds, validFiles } from '../src/studio/files';

assert(!validPath('../app.js'));
assert(!validPath('config/.env'));
assert(validPath('tests/integration.test.mjs'));
assert(
  !validFiles([
    { name: 'a', content: '', language: 'js' },
    { name: 'a', content: '', language: 'js' },
  ]),
);
assert.deepEqual(
  missingIds('<div id="view">', "document.querySelector('#view'); document.getElementById('app')"),
  ['app'],
);
const owner = localTurn(startIntake(newDiscovery()), 'I want to build a website for my studio.');
assert.equal(owner.audience, '');
assert.equal(owner.question?.id, 'audience');

const cases = [
  ['E-commerce website', 'Checkout', 'commerce', 'orders', '/cart'],
  ['Restaurant reservation system', 'Reserve a table', 'reservations', 'reservations', '/tables'],
  ['Student management application', 'Track attendance', 'student_records', 'students', '/students'],
  ['SaaS customer feedback platform', 'Review feedback', 'feedback', 'feedback', '/feedback'],
  ['Portfolio website', 'Present case studies', 'portfolio', '', '/work'],
] as const;
for (const [idea, features, domain, table, route] of cases) {
  const draft = newDiscovery();
  draft.answers = {
    idea,
    features,
    users: 'Visitors',
    experience: 'Beginner learning to code',
    accounts: table ? 'Staff login' : 'No login',
    data: table || 'No saved data',
    roles: 'Staff can review, accept, and decline requests.',
  };
  const b = projectFromDiscovery(draft, 'test').blueprint;
  const plan = b.productPlan!;
  assert(isProductPlan(plan));
  assert.equal(plan.requirements.domain, domain);
  assert.deepEqual(
    plan.requirements.userRoles.map((role) => role.name),
    ['Staff'],
  );
  assert(plan.requirements.userRoles[0].permissions.includes(draft.answers.roles!));
  const pages = b.pages.map((p) => p.path);
  const tables = b.database.tables.map((t) => t.name);
  const endpoints = b.backend.endpoints.map((e) => e.path);
  console.log(domain, pages, tables);
  assert(pages.includes(route), route);
  if (table) {
    assert(tables.includes(table));
    assert(endpoints.some((path) => path.includes(table)));
  } else assert.deepEqual(tables, []);
  assert(!tables.some((name) => /study|learning/.test(name)));
  assert(plan.tasks.length && plan.tasks.every((task) => task.tests.length > 0));
}
