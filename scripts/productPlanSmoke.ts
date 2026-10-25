import assert from "node:assert/strict";
import {
  answerQuestion,
  newDiscovery,
  nextQuestion,
  isResolved,
  questionRecommendation,
  discoveryQuestions,
  discoveryProgress,
} from "../src/components/discovery/discoveryEngine";
import { requirementsFromDiscovery } from "../src/project/requirements";
import {
  applyProductPlan,
  createProductPlan,
  getProductPlan,
  completeBuildTask,
  productEnvironment,
} from "../src/project/productPlan";
import {
  marketTools,
  recommendTools,
  relevantCategories,
} from "../src/project/toolCatalog";
import { projectFromDiscovery } from "../src/components/discovery/discoveryProject";
import { normalizeProject } from "../src/utils/normalizeProject";
import { sanitizeForFirestore } from "../src/firebase/serialization";
import { isProductPlan } from "../src/project/validateProductPlan";
import { generateCustomBlueprint } from "../src/utils/blueprintGenerator";

function scenario(
  idea: string,
  features: string,
  extra: Record<string, string> = {},
) {
  const draft = newDiscovery();
  draft.answers = {
    idea,
    goal: `Make ${idea} useful for its intended audience`,
    users: "Students",
    journey: "Choose a goal → complete the main action → review the outcome",
    features,
    priorities: "Keep the core features we discussed",
    roles: "Members and workspace owners",
    permissions:
      "Members own their records; owners administer only their workspace",
    data: "Profiles and saved work",
    accounts: "Email/password",
    ai: "No AI",
    experience: "Beginner",
    scope: "Personal project",
    constraints: "Free tier first; solo builder",
    success: "The primary journey is saved, private and works on mobile",
    ...extra,
  };
  return draft;
}
const cases = [
  scenario(
    "A free placement learning platform for college students",
    "Learn technical skills, practice interviews, save progress",
    {
      ai: "AI assistant",
      ai_context: "Career goals, skill history and completed practice",
      personalization: "Year and career goal",
      payments: "No payments for now",
    },
  ),
  scenario(
    "Online store for local crafts",
    "Browse products, checkout, manage inventory",
    {
      users: "Customers and sellers",
      roles: "Customers, sellers and administrators",
      payments: "One-time checkout",
    },
  ),
  scenario(
    "Task management for a team",
    "Task board, assignments, milestones",
    { users: "Team members", realtime: "Collaboration" },
  ),
  scenario(
    "Personal developer portfolio",
    "Selected work, about me, contact links",
    {
      users: "Potential clients",
      data: "No saved data",
      accounts: "No login",
      roles: "One primary user role",
    },
  ),
  scenario(
    "Document research assistant",
    "Upload papers, search evidence, save cited findings",
    {
      users: "Researchers",
      ai: "Search/RAG",
      ai_context: "Only uploaded papers, with citations",
      uploads: "Private documents and notes",
    },
  ),
  scenario(
    "Shared collaboration workspace",
    "Shared documents, discussions, presence",
    { realtime: "Realtime collaboration" },
  ),
  scenario(
    "Internal enterprise case management",
    "Assigned cases, status changes, audit trail",
    {
      users: "Employees",
      roles: "Agents and administrators",
      constraints: "AWS infrastructure, SSO, privacy requirements",
      scope: "Production product",
      experience: "Advanced",
    },
  ),
];
const plans = cases.map((draft) =>
  createProductPlan(requirementsFromDiscovery(draft)),
);
assert.equal(plans[0].requirements.payments.enabled, false);
assert.ok(!plans[0].decisions.some((d) => d.category === "payments"));
assert.equal(
  new Set(plans.slice(0, 5).map((p) => p.dashboard.layout)).size,
  5,
  "Domains have different dashboard structures",
);
assert.ok(plans[1].dashboard.widgets.some((w) => w.kind === "kanban"));
assert.ok(plans[3].dashboard.widgets.some((w) => w.kind === "content"));
assert.ok(plans[4].dashboard.widgets.some((w) => w.kind === "ai"));
assert.ok(
  new Set(
    plans
      .map(
        (p) => p.decisions.find((d) => d.category === "ai")?.selected.provider,
      )
      .filter(Boolean),
  ).size > 1,
  "AI providers depend on the actual workload",
);
for (const plan of plans) {
  assert.ok(
    isProductPlan(plan),
    "Generated plans pass persisted-data validation",
  );
  assert.deepEqual(
    plan.decisions.map((d) => d.category).sort(),
    relevantCategories(plan.requirements).sort(),
  );
  for (const d of plan.decisions) {
    assert.ok(
      d.alternatives.length >= 2,
      `${d.category} includes at least two alternatives`,
    );
    assert.ok(d.reason.includes(plan.requirements.userSkillLevel));
    assert.ok(!/DevMentor|Mentor AI/.test(d.selected.name));
  }
  assert.ok(
    plan.pages.every(
      (p) =>
        p.buttons.every((b) => b.action && b.result) &&
        p.states.error &&
        p.acceptanceCriteria.length,
    ),
  );
  assert.ok(
    plan.features.every(
      (f) => f.testing.length && f.security && f.doneWhen.length,
    ),
  );
  assert.ok(
    plan.tasks.some((t) => t.id.startsWith("product_feature_")),
    "Each approved feature has a granular implementation task",
  );
  assert.equal(new Set(plan.tasks.map((t) => t.id)).size, plan.tasks.length);
}
let p = projectFromDiscovery(cases[0], "owner");
const completed = completeBuildTask(p, "product_ai", true);
assert.equal(
  completed.blueprint.productPlan!.tasks.find((t) => t.id === "product_ai")!
    .completed,
  true,
);
assert.equal(
  completed.blueprint.roadmap
    .flatMap((p) => p.tasks)
    .find((t) => t.id === "product_ai")!.completed,
  true,
);
const changed = applyProductPlan(completed, plans[0].requirements, {
  database: "neon",
  authentication: "clerk",
  backend: "fastapi",
  ai: "openai",
  deployment: "render",
});
assert.equal(changed.id, p.id);
assert.equal(changed.ownerId, p.ownerId);
assert.equal(changed.blueprint.database.databaseEngine, "PostgreSQL (Neon)");
assert.equal(changed.blueprint.overview.recommendedStack.auth, "Clerk");
assert.equal(changed.blueprint.backend.backendFramework, "FastAPI");
assert.equal(changed.blueprint.deployment.primaryPlatform.name, "Render");
assert.ok(
  changed.blueprint.promptGenerator.every(
    (prompt) =>
      prompt.promptContent.includes("OpenAI API") &&
      prompt.promptContent.includes("Neon PostgreSQL") &&
      prompt.promptContent.includes("Clerk"),
  ),
);
assert.ok(
  changed.blueprint.security.some((control) =>
    control.doThis.includes("Clerk"),
  ),
);
const env = productEnvironment(changed.blueprint.productPlan!);
assert.ok(
  env.some((v) => v.name === "OPENAI_API_KEY" && v.scope === "server_secret"),
);
assert.ok(
  !env.some((v) => /FIREBASE|GEMINI|SUPABASE/.test(v.name)),
  JSON.stringify({
    tools: changed.blueprint.productPlan!.decisions.map((d) => [
      d.category,
      d.selected.id,
    ]),
    configurationNames: env.map((v) => v.name),
  }),
);
assert.equal(
  changed.blueprint.productPlan!.tasks.find((t) => t.id === "product_ai")!
    .completed,
  false,
  "Tool changes reset stale completion claims",
);
const restored = normalizeProject(sanitizeForFirestore(changed), "owner")!;
assert.ok(isProductPlan(restored.blueprint.productPlan));
assert.deepEqual(
  restored.blueprint.productPlan!.selections,
  changed.blueprint.productPlan!.selections,
);
const bad = normalizeProject(
  {
    ...changed,
    blueprint: {
      ...changed.blueprint,
      productPlan: { version: 1, requirements: { version: 1 }, tasks: [null] },
    },
  },
  "owner",
)!;
assert.equal(
  bad.blueprint.productPlan,
  undefined,
  "Malformed optional plans cannot crash existing project loading",
);
assert.ok(getProductPlan(bad).tasks.length);
const legacy = generateCustomBlueprint(
  "Old project",
  "A basic task tracker",
  "junior_coder",
  "web_app",
  "react_vite_tailwind",
);
const snapshot = JSON.stringify(legacy);
assert.ok(getProductPlan(legacy).pages.length);
assert.equal(
  JSON.stringify(legacy),
  snapshot,
  "Viewing an existing project never rewrites it",
);
for (const draft of cases) {
  const project = projectFromDiscovery(draft, "owner");
  assert.ok(
    Buffer.byteLength(JSON.stringify(project.blueprint)) < 900000,
    "Shared plans fit Firestore document size",
  );
}
let ambiguous = answerQuestion(
  newDiscovery(),
  "idea",
  "Build a website for students",
);
ambiguous = answerQuestion(ambiguous, "users", "Students");
assert.ok(discoveryQuestions(ambiguous).some((q) => q.id === "users_context"));
ambiguous = answerQuestion(
  ambiguous,
  "users_context",
  "College students preparing for placements",
);
assert.ok(
  discoveryQuestions(ambiguous).some((q) => q.id === "personalization"),
);
const known = { ...ambiguous, knownSkill: "advanced" as const };
assert.ok(
  isResolved(known, "experience"),
  "Saved experience avoids asking again",
);
const uncertain = answerQuestion(ambiguous, "journey", "I'm not sure");
assert.equal(
  isResolved(uncertain, "journey"),
  false,
  "Critical unknown requirements are not counted as complete",
);
const recommendation = questionRecommendation(
  uncertain,
  discoveryQuestions(uncertain).find((q) => q.id === "journey")!,
);
assert.ok(recommendation.answer && !/not sure/i.test(recommendation.answer));
const negative = scenario(
  "A free learning platform. I do not need payments or AI.",
  "Guided lessons, save progress",
);
delete negative.answers.payments;
delete negative.answers.ai;
const n = requirementsFromDiscovery(negative);
assert.equal(n.payments.enabled, false);
assert.equal(n.aiRequirements.length, 0);
assert.ok(marketTools.length >= 65);
console.log(
  "Product plan checks passed: seven product profiles, five dashboard structures, role-specific widgets, relevant market tools and alternatives, shared contracts, granular prompts, tool propagation, task persistence, malformed/legacy loading, critical completeness, saved skill and document budgets.",
);

const explicitProvider=scenario('Study website for students to chat with Gemini','Explain notes, save progress',{ai:'Gemini assistant'});
const providerRequirements=requirementsFromDiscovery(explicitProvider);
assert.equal(recommendTools(providerRequirements).find(d=>d.category==='ai')!.selected.id,'gemini','Honor explicit provider requests rather than always selecting a default');
assert.equal(recommendTools(providerRequirements,{ai:'openai'}).find(d=>d.category==='ai')!.selected.id,'openai','An explicit tool change overrides an earlier vendor hint');
