import assert from 'node:assert/strict';
import {
  acknowledgement,
  answerQuestion,
  discover,
  discoveryProgress,
  discoveryQuestions,
  isAnswered,
  newDiscovery,
  nextQuestion,
  type DiscoveryDraft,
  type QuestionId,
} from '../src/components/discovery/discoveryEngine';
import {
  discoveryRequest,
  projectFromDiscovery,
  validGeneratedBlueprint,
} from '../src/components/discovery/discoveryProject';
import { parseDiscovery } from '../src/components/discovery/discoveryStorage';
import { normalizeProject } from '../src/utils/normalizeProject';
import { sanitizeForFirestore } from '../src/firebase/serialization';

const defaults: Partial<Record<QuestionId, string>> = {
  goal: 'Help people achieve their main goal',
  users: 'People using this product',
  features: 'Create useful content, view details, search',
  workflow: 'Guided lessons and saved progress',
  platform: 'Website',
  accounts: 'Google',
  ai: 'AI assistant',
  data: 'Profiles and saved progress',
  realtime: 'Live notifications',
  payments: 'No payments for now',
  security: 'Private to each user; allow deletion',
  experience: 'Beginner',
  deployment: 'Not sure',
  users_context: 'College students',
  personalization: 'Course, year and subject',
  reason: 'Scattered notes and spreadsheets',
  journey: 'Choose a goal → complete the main action → review the result',
  roles: 'One primary user role',
  permissions: 'Each person manages only their own saved work',
  priorities: 'Keep the core features we discussed',
  future: 'Nothing else for now',
  scope: 'Personal project',
  constraints: 'Free tier first; solo builder',
  ai_context: 'The user’s explicit goal and authorized content',
  uploads: 'Private documents and notes',
  notifications: 'In-app updates for important changes',
  design: 'Professional and minimal',
  success: 'The core journey works on mobile, with recovery from invalid input',
};
function complete(idea: string, overrides: Partial<Record<QuestionId, string>> = {}) {
  let draft = answerQuestion(newDiscovery(), 'idea', idea);
  const asked: QuestionId[] = ['idea'];
  let count = 0;
  while (nextQuestion(draft)) {
    const q = nextQuestion(draft)!;
    assert.ok(count++ < 40, 'Adaptive flow terminates');
    asked.push(q.id);
    draft = answerQuestion(draft, q.id, overrides[q.id] || defaults[q.id] || 'Not sure');
  }
  assert.equal(discoveryProgress(draft), 100);
  return { draft, asked };
}
for (const idea of ['Personal developer portfolio', 'Simple landing page']) {
  const { draft, asked } = complete(idea, {
    features: 'Public story, project work, contact links',
  });
  assert.ok(asked.length <= 7, `${idea} stays short`);
  for (const id of ['accounts', 'ai', 'data', 'payments', 'realtime', 'workflow'])
    assert.ok(!asked.includes(id as QuestionId), `${idea} does not ask ${id}`);
  const p = projectFromDiscovery(draft, 'owner');
  assert.equal(p.needsLogin, false);
  assert.equal(p.needsAI, false);
  assert.equal(p.blueprint.database.tables.length, 0);
  assert.equal(p.blueprint.backend.endpoints.length, 0);
  assert.ok(
    !p.blueprint.buildGuidance!.phases.some((ph) =>
      ['database', 'authentication', 'backend'].includes(ph.id),
    ),
  );
  assert.equal(p.blueprint.buildGuidance!.environmentVariables.length, 0);
}
const study = complete('AI study assistant for college students', {
  features: 'Course-note Q&A, quizzes, progress tracking',
  workflow: 'Upload course notes and save learning progress',
  ai: 'Search/RAG, explanations, quizzes',
});
assert.ok(
  study.asked.includes('ai') &&
    study.asked.includes('accounts') &&
    study.asked.includes('workflow'),
);
assert.ok(!study.asked.includes('payments'));
assert.equal(discover(study.draft).users, 'college students');
assert.equal(discover(study.draft).uploads, true);
const delivery = complete('Food delivery application', {
  users: 'Customers, restaurants & delivery partners',
  features: 'Browse menus, place orders, restaurant dashboard',
  workflow: 'Delivery with maps, live order tracking and notifications',
  realtime: 'Order tracking, driver location & notifications',
  payments: 'One-time checkout',
  data: 'Profiles, restaurants, menus, orders & delivery locations',
});
for (const id of ['users', 'workflow', 'payments', 'security'])
  assert.ok(delivery.asked.includes(id as QuestionId));
assert.equal(discover(delivery.draft).needsPayments, true);
assert.equal(discover(delivery.draft).needsRealtime, true);
assert.ok(
  !delivery.asked.includes('realtime'),
  'Do not repeat the already specified tracking requirements',
);
assert.equal(discover(delivery.draft).notifications, true);
const saas = complete('SaaS feedback platform', {
  users: 'Teams in separate organizations',
  features: 'Feedback board, project workspaces, admin dashboard',
  data: 'Organizations, projects, feedback & votes',
  payments: 'Subscriptions',
  ai: 'No AI',
});
assert.ok(saas.asked.includes('payments'));
assert.equal(discover(saas.draft).database, 'PostgreSQL (Supabase)');
const interview = complete('AI interview preparation website', {
  workflow: 'Voice and text, AI evaluation, saved sessions',
});
assert.ok(interview.asked.includes('workflow') && interview.asked.includes('security'));
// Explicit decisions override inferred features, including no-login and no-AI.
let changed = answerQuestion(study.draft, 'accounts', 'No login');
changed = answerQuestion(changed, 'ai', 'No AI');
changed = answerQuestion(changed, 'data', 'No saved data');
assert.equal(discover(changed).needsLogin, false);
assert.equal(discover(changed).aiRequired, false);
assert.equal(discover(changed).savesData, false);
const multipleMethods = answerQuestion(
  study.draft,
  'accounts',
  'Google, GitHub and email/password',
);
assert.deepEqual(discover(multipleMethods).authMethods, ['Google', 'Email/password', 'GitHub']);
const delegatedLiveUpdates = answerQuestion(delivery.draft, 'realtime', '', true);
assert.equal(
  discover(delegatedLiveUpdates).needsRealtime,
  true,
  'Skipping keeps relevant earlier requirements',
);
changed = answerQuestion(delivery.draft, 'idea', 'Simple landing page');
assert.ok(!discoveryQuestions(changed).some((q) => q.id === 'payments' || q.id === 'realtime'));
assert.equal(changed.answers.workflow, undefined);
let skip = answerQuestion(newDiscovery(), 'idea', 'Simple landing page');
skip = answerQuestion(skip, 'goal', '', true);
assert.ok(isAnswered(skip, 'goal'));
assert.match(acknowledgement(skip, 'goal'), /recommend/);
assert.ok(parseDiscovery(JSON.stringify(study.draft)));
assert.deepEqual(parseDiscovery(JSON.stringify(study.draft))?.answers, study.draft.answers);
assert.equal(parseDiscovery('{broken'), null);
assert.equal(parseDiscovery(JSON.stringify({ version: 1, id: 'bad', answers: {} })), null);
assert.equal(
  parseDiscovery(JSON.stringify({ ...study.draft, answers: { idea: 123 } }))?.answers.idea,
  undefined,
);
for (const { draft } of [study, delivery, saas, interview]) {
  const p = projectFromDiscovery(draft, 'owner');
  assert.equal(p.id, draft.id);
  assert.equal(p.ownerId, 'owner');
  assert.equal(projectFromDiscovery(draft, 'owner').id, p.id, 'Retries reuse the final project ID');
  assert.equal(p.blueprint.promptGenerator.length, p.blueprint.productPlan!.tasks.length);
  assert.ok(p.blueprint.promptGenerator.length >= 8);
  assert.ok(
    p.blueprint.promptGenerator.every((prompt) =>
      prompt.promptContent.includes(draft.answers.idea!),
    ),
  );
  assert.match(p.blueprint.overview.mentorNoteForBeginner, /local, deterministic/);
  assert.equal(
    normalizeProject(sanitizeForFirestore(p), 'owner')?.id,
    p.id,
    'Existing project loader shape stays compatible',
  );
  assert.ok(
    p.blueprint
      .buildGuidance!.phases.flatMap((ph) => ph.steps)
      .every((step) => discover(draft).features.every(feature => step.prompt.includes(feature))),
    'Guidance prompts contain the actual feature brief',
  );
  const req = discoveryRequest(draft);
  assert.equal(req.needsAI, p.needsAI);
  assert.equal(req.needsLogin, p.needsLogin);
}
assert.notEqual(
  projectFromDiscovery(study.draft, 'owner').blueprint.promptGenerator[0].promptContent,
  projectFromDiscovery(delivery.draft, 'owner').blueprint.promptGenerator[0].promptContent,
);
assert.ok(
  projectFromDiscovery(delivery.draft, 'owner').blueprint.database.tables.some(
    (t) => t.name === 'orders',
  ),
);
assert.ok(
  projectFromDiscovery(saas.draft, 'owner').blueprint.database.tables.some(
    (t) => t.name === 'organizations',
  ),
);
assert.equal(validGeneratedBlueprint({}), false);
assert.equal(
  validGeneratedBlueprint({ summary: 'Valid summary', pages: [{ name: 'Study workspace' }] }),
  true,
);
console.log(
  'Discovery checks passed: five requested project types plus interview, adaptive scope, explicit overrides, skip/edit, corrupt draft recovery, personalized prompts, idempotent IDs and existing project compatibility.',
);

// Review/output regressions: preserve a rich brief instead of asking it again.
const richIdea =
  'I want a website for college students to upload notes, chat with Gemini, save progress, log in with Google, and deploy on Firebase. No payments.';
const rich = complete(richIdea);
const richUnderstanding = discover(rich.draft);
assert.equal(richUnderstanding.users, 'college students');
assert.equal(
  richUnderstanding.needsPayments,
  false,
  'A negative payment statement is not a checkout requirement',
);
assert.equal(richUnderstanding.uploads, true);
for (const area of ['accounts', 'ai', 'data', 'deployment', 'features'])
  assert.ok(!rich.asked.includes(area as QuestionId), `Rich brief already resolves ${area}`);
const richProject = projectFromDiscovery(rich.draft, 'owner');
const contentTable = richProject.blueprint.database.tables.find(
  (table) => table.name === 'study_content',
)!;
assert.ok(contentTable.fields.some((field) => field.name === 'subject'));
assert.ok(contentTable.fields.some((field) => field.name === 'storagePath'));
assert.ok(
  richProject.blueprint.database.relationships.some(
    (relation) => relation.fromTable === 'study_sessions' && relation.toTable === 'study_content',
  ),
);
assert.ok(
  !richProject.blueprint.pages.some((page) => page.name === 'Practice'),
  'Do not invent a quiz feature for a notes-and-chat brief',
);
assert.ok(!richProject.blueprint.database.tables.some((table) => table.name === 'payments'));
assert.ok(
  discoveryRequest(rich.draft).discoveryPlan.tables.some((table) => table.name === 'study_content'),
);
const orderProject = projectFromDiscovery(delivery.draft, 'owner');
assert.ok(
  orderProject.blueprint.database.tables
    .find((table) => table.name === 'order_items')!
    .fields.some((field) => field.name === 'unitPriceMinorUnits'),
);
assert.ok(
  orderProject.blueprint.backend.endpoints.some(
    (endpoint) => endpoint.path === '/api/orders' && endpoint.method === 'POST',
  ),
);
assert.match(
  orderProject.blueprint.promptGenerator.find((prompt) =>
    /Database/.test(prompt.title),
  )!.promptContent,
  /unitPriceMinorUnits/,
);
const tenantProject = projectFromDiscovery(saas.draft, 'owner');
assert.ok(
  tenantProject.blueprint.database.tables
    .find((table) => table.name === 'memberships')!
    .fields.some((field) => field.name === 'role'),
);
assert.ok(tenantProject.blueprint.testing.some((test) => test.id === 'tenant_isolation'));
assert.ok(
  tenantProject.blueprint.promptGenerator.every((prompt) =>
    prompt.promptContent.includes('Teams in separate organizations'),
  ),
);
for (const project of [richProject, orderProject, tenantProject])
  assert.ok(
    Buffer.byteLength(JSON.stringify(project.blueprint)) < 900000,
    'Proposed output fits the existing Firestore document budget',
  );
console.log(
  'Review/output checks passed: rich-brief extraction, negative requirements, domain fields, relationship contracts, mutation APIs, tenant isolation, approved AI request and schema-specific prompts.',
);
const cashProject = projectFromDiscovery(answerQuestion(delivery.draft, 'payments', 'Pay on delivery'), 'owner');
assert.ok(!cashProject.blueprint.database.tables.find(table => table.name === 'payments')!.fields.some(field => field.name === 'providerPaymentId'));
assert.ok(!cashProject.blueprint.backend.endpoints.some(endpoint => endpoint.path === '/api/billing/webhook'));
assert.ok(orderProject.blueprint.backend.endpoints.some(endpoint => endpoint.path === '/api/billing/webhook' && endpoint.authRequired === false));
assert.ok(JSON.stringify(discoveryRequest(delivery.draft).discoveryPlan).length < 24000, 'Approved domain proposal reaches the AI request without truncation');
