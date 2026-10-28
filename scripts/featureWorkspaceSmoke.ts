import assert from "node:assert/strict";
import { implementationProjects } from "./implementationFixtures";
import {
  newFeatureDraft,
  featureQuestions,
  answerFeature,
  parseFeatureWorkspace,
  parseFeatureDraft,
  featureKind,
} from "../src/features/planning/featureDiscovery";
import { featureSchema } from "../src/features/planning/featureSchema";
import { planFeature } from "../src/features/planning/featurePlanner";
import {
  approveFeature,
  saveFeatureRecord,
  reconcileApprovedFeatures,
} from "../src/features/planning/featureIntegration";
import {
  featurePrompt,
  featureDebugPrompt,
} from "../src/features/planning/featurePrompts";
import {
  getProductPlan,
  applyProductPlan,
  completeBuildTask,
} from "../src/project/productPlan";
import { normalizeProject } from "../src/utils/normalizeProject";
import { sanitizeForFirestore } from "../src/firebase/serialization";
import { isProductPlan } from "../src/project/validateProductPlan";
const project = implementationProjects()[1];
const scenarios = [
  [
    "resume",
    "Users upload a PDF resume, AI analyzes it, gives a score and improvement suggestions",
  ],
  ["chat", "Add real-time chat"],
  ["subscription", "Add monthly payment subscriptions"],
  ["upload", "Add PDF and DOCX file upload"],
  ["search", "Search and filter saved study notes"],
  ["notifications", "Add a notification system"],
  ["admin", "Add an admin dashboard"],
  ["recommendations", "Add a recommendation engine"],
  ["booking", "Add a booking system"],
  ["authentication", "Add authentication with Google"],
  ["appearance", "Add dark mode"],
] as const;
function resolved(request: string) {
  let draft = newFeatureDraft(request);
  let questions = featureQuestions(project, draft);
  for (let i = 0; questions.length && i < 5; i++) {
    draft = answerFeature(draft, questions[0], questions[0].options[0]);
    questions = featureQuestions(project, draft);
  }
  assert.equal(questions.length, 0);
  return draft;
}
const results = scenarios.map(([kind, request]) => {
  const draft = resolved(request),
    before = JSON.stringify(project),
    plan = planFeature(project, draft);
  assert.equal(plan.kind, kind);
  assert.equal(JSON.stringify(project), before, "Planning is read-only");
  assert.ok(plan.tasks.length >= 6);
  assert.ok(plan.tests.length >= 4);
  assert.ok(plan.components.length);
  assert.ok(plan.flow.length >= 4);
  assert.ok(plan.security.length);
  assert.ok(
    plan.files.every((f) => ["proposed", "responsibility"].includes(f.basis)),
  );
  assert.ok(
    plan.tasks.every(
      (t) =>
        t.goal &&
        t.why &&
        t.prompt &&
        t.definitionOfDone.length &&
        t.tests.length,
    ),
  );
  assert.ok(plan.decisions.every((d) => !/^DevMentor/.test(d.selected.name)));
  const source = getProductPlan(project);
  for (const d of source.decisions)
    assert.equal(
      plan.decisions.find((item) => item.category === d.category)?.selected.id,
      d.selected.id,
      "Existing stack preserved",
    );
  const prompts = ["coding", "design", "ui"].map((job) =>
    featurePrompt(project, plan, job as "coding" | "design" | "ui"),
  );
  assert.equal(new Set(prompts).size, 3);
  assert.ok(
    prompts.every(
      (p) =>
        p.includes(project.title) &&
        p.includes(request) &&
        p.includes("CURRENT APPROVED STACK"),
    ),
  );
  const approved = approveFeature(project, draft);
  assert.equal(approved.id, project.id);
  assert.equal(approved.ownerId, project.ownerId);
  assert.equal(
    approveFeature(approved, draft),
    approved,
    "Approval retry is idempotent",
  );
  assert.ok(approved.blueprint.pages.some((p) => p.path === plan.page.path));
  assert.ok(
    plan.endpoints.every((e) =>
      approved.blueprint.backend.endpoints.some(
        (a) => a.path === e.path && a.method === e.method,
      ),
    ),
  );
  assert.ok(
    plan.tables.every((t) =>
      approved.blueprint.database.tables.some((a) => a.name === t.name),
    ),
  );
  assert.ok(approved.blueprint.roadmap.some((p) => p.id === draft.id));
  assert.ok(
    getProductPlan(approved).tasks.some((t) => t.id === plan.tasks[0].id),
  );
  assert.ok(isProductPlan(approved.blueprint.productPlan));
  assert.ok(
    normalizeProject(sanitizeForFirestore(approved), "audit-user")?.blueprint
      .featureWorkspace?.records.length,
  );
  assert.ok(Buffer.byteLength(JSON.stringify(approved.blueprint)) < 950000);
  return { draft, plan, approved };
});
assert.equal(
  new Set(results.map((p) => p.plan.files.map((f) => f.path).join("|"))).size,
  scenarios.length,
  "Feature files differ structurally",
);
assert.equal(
  new Set(results.map((p) => p.plan.endpoints.map((e) => e.path).join("|")))
    .size >= 8,
  true,
  "Different operation contracts",
);
assert.ok(results[1].plan.tables.some((t) => t.name === "messages"));
const chatSql = featureSchema(
  project,
  results[1].plan.tables,
  "supabase",
  "chat",
);
assert.ok(
  chatSql.indexOf('CREATE TABLE IF NOT EXISTS "conversation_members"') <
    chatSql.indexOf("CREATE POLICY"),
  "Create all referenced entities before membership policies",
);
assert.ok(
  chatSql.includes("user_id::text = auth.uid()::text"),
  "Read policies accept existing UUID or text identity fields",
);
const nested = structuredClone(project);
nested.blueprint.frontend.componentTree.push({
  id: "kept_layout",
  name: "Existing layout",
  type: "layout",
  description: "Preserved",
  children: [
    {
      id: "kept_widget",
      name: results[0].plan.components[0],
      type: "widget",
      description: "Existing nested implementation",
    },
  ],
});
const nestedApproved = approveFeature(nested, results[0].draft);
assert.ok(
  !nestedApproved.blueprint.frontend.componentTree.some(
    (c) => c.name === results[0].plan.components[0],
  ),
  "Reuse component responsibilities already nested in the tree",
);
assert.deepEqual(
  nestedApproved.blueprint.frontend.componentTree.find(
    (c) => c.id === "kept_layout",
  ),
  nested.blueprint.frontend.componentTree.find((c) => c.id === "kept_layout"),
);

assert.ok(results[2].plan.endpoints.some((e) => e.path.endsWith("/webhook")));
assert.equal(
  results[4].plan.tables.length,
  0,
  "Search does not invent storage",
);
assert.ok(results[8].plan.tests.some((t) => t.id === "race"));
const noQuestions = newFeatureDraft(
  "Analyze PDF resumes against specific job descriptions and save analysis history",
);
assert.equal(
  featureQuestions(project, noQuestions).length,
  0,
  "Already stated requirements are not asked again",
);
const draft = results[0].draft,
  staged = saveFeatureRecord(project, {
    version: 1,
    draft,
    status: "draft",
    title: "Resume draft",
  });
assert.deepEqual(staged.blueprint.pages, project.blueprint.pages);
assert.deepEqual(staged.blueprint.database, project.blueprint.database);
assert.deepEqual(staged.blueprint.roadmap, project.blueprint.roadmap);
const approved = results[0].approved,
  task = results[0].plan.tasks[0],
  completed = completeBuildTask(approved, task.id, true);
assert.ok(planFeature(completed, draft).tasks[0].completed);
const record = completed.blueprint.featureWorkspace!.records[0];
const switched = reconcileApprovedFeatures(
  saveFeatureRecord(completed, {
    ...record,
    draft: { ...record.draft, tools: { coding: "cursor" } },
  }),
);
const changedPrompt = featurePrompt(
  switched,
  planFeature(switched, switched.blueprint.featureWorkspace!.records[0].draft),
);
assert.ok(changedPrompt.includes("Work interactively in the editor"));
assert.ok(
  planFeature(switched, record.draft).tasks[0].completed,
  "A helper switch does not erase implementation progress",
);
const firestore = applyProductPlan(
  completed,
  getProductPlan(completed).requirements,
  { ...getProductPlan(completed).selections, database: "firestore" },
);
assert.equal(firestore.blueprint.database.databaseEngine, "Firebase Firestore");
assert.ok(
  firestore.blueprint.database.tables.some((t) => t.name === "resume_analyses"),
  "Tool regeneration keeps feature contracts",
);
assert.ok(
  planFeature(firestore, draft).schema.includes("allow write: if false"),
);
assert.ok(!planFeature(firestore, draft).schema.includes("CREATE TABLE"));
assert.ok(
  featurePrompt(firestore, planFeature(firestore, draft)).includes(
    "Firebase Auth",
  ),
);
assert.equal(
  new Set(firestore.blueprint.roadmap.flatMap((p) => p.tasks.map((t) => t.id)))
    .size,
  firestore.blueprint.roadmap.flatMap((p) => p.tasks).length,
  "Tool changes never duplicate feature roadmap tasks",
);
const multi = approveFeature(approved, results[1].draft);
assert.ok(
  multi.blueprint.database.tables.some((t) => t.name === "resume_analyses"),
);
assert.ok(multi.blueprint.database.tables.some((t) => t.name === "messages"));
assert.equal(multi.blueprint.featureWorkspace?.records.length, 2);
const debug = featureDebugPrompt(
  completed,
  planFeature(completed, draft),
  "POST returns 503",
  "Current upload handler",
  task.id,
);
for (const token of [
  "CURRENT TASK",
  "EXISTING IMPLEMENTATION",
  "OBSERVED ERROR",
  "COMPLETED FEATURE TASKS",
  "POST returns 503",
  "Current upload handler",
  task.id,
])
  assert.ok(debug.includes(token));
assert.ok(
  featureDebugPrompt(
    completed,
    planFeature(completed, draft),
    "e".repeat(4000),
    "i".repeat(8000),
    task.id,
  ).length <= 24000,
  "Mentor handoff respects the live question size limit",
);
assert.equal(
  parseFeatureWorkspace({
    version: 1,
    records: [
      { version: 1, draft, status: "approved", title: "one" },
      { version: 1, draft, status: "approved", title: "duplicate" },
    ],
  }).records.length,
  1,
  "Duplicate persisted IDs cannot duplicate tasks",
);
const observed = planFeature(project, draft, [
  "src/components/Sidebar.tsx",
  "../secret",
  ".env",
  "/etc/passwd",
]);
assert.ok(
  observed.files.some(
    (f) =>
      f.basis === "scan observation" && f.path === "src/components/Sidebar.tsx",
  ),
);
assert.ok(
  !observed.files.some(
    (f) =>
      f.path === "../secret" || f.path === ".env" || f.path === "/etc/passwd",
  ),
);
assert.equal(parseFeatureDraft({ request: 3 }), null);
assert.equal(
  parseFeatureWorkspace({
    version: 1,
    records: [null, {}, { draft: {}, status: "approved" }],
  }).records.length,
  0,
);
const legacy = structuredClone(project);
legacy.blueprint.roadmap.push({
  id: "adaptive_features",
  phaseNumber: 99,
  phaseName: "Accepted Feature Work",
  summary: "Previous feature",
  estimatedHoursTotal: 1,
  tasks: [
    {
      id: "feature_legacy",
      title: "Feature: Legacy",
      description: "Saved older plan",
      completed: true,
      estimatedHours: 1,
      criticalBeginnerPitfall: "Review",
      deliverable: "Existing outcome",
      source: "User Added Feature",
    },
  ],
});
const adapted = approveFeature(legacy, draft);
assert.ok(
  adapted.blueprint.roadmap.find((p) => p.id === "adaptive_features")?.tasks[0]
    .completed,
  "Old feature records remain intact",
);
console.log(
  "Feature workspace checks passed: 11 kinds, adaptive questions, read-only planning/draft saves, approval idempotency, shared architecture/tasks, current-stack preservation, context-specific tools/prompts/tests, schema/rules, roadmap progress, provider-change propagation, legacy/invalid records, path evidence and document budgets. No production account or database was modified.",
);
