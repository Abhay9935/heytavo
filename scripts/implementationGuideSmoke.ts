import { newDiscovery } from '../src/components/discovery/discoveryEngine';
import { projectFromDiscovery } from '../src/components/discovery/discoveryProject';

import assert from "node:assert/strict";
import { implementationProjects } from "./implementationFixtures";
import {
  implementationGuide,
  implementationAreas,
} from "../src/project/implementationGuide";
import {
  planningBlueprint,
  applyProductPlan,
  completeBuildTask,
  getProductPlan,
} from "../src/project/productPlan";
import { normalizeProject } from "../src/utils/normalizeProject";
import { sanitizeForFirestore } from "../src/firebase/serialization";
const projects = implementationProjects();
for (const project of projects) {
  const original = JSON.stringify(project),
    plan = getProductPlan(project);
  for (const area of implementationAreas) {
    const guide = implementationGuide(project, area, plan);
    assert.equal(guide.title.length > 0, true);
    assert.ok(guide.facts.length);
    assert.ok(guide.tests.length >= 2);
    assert.equal(guide.prompts.length, 1, `${project.title}: one complete prompt for ${area}`);
    assert.ok(guide.troubleshooting.every((i) => i.check && i.problem));
    assert.ok(guide.done.length);
    assert.ok(
      guide.prompts.every(
        (p) =>
          p.text.includes(project.title) &&
          p.text.includes(plan.requirements.primaryGoal),
      ),
    );
    assert.equal(
      new Set(guide.prompts.map((p) => p.text)).size,
      guide.prompts.length,
    );
    if (guide.inScope) {
      assert.ok(
        guide.steps.length,
        `${project.title}: ${area} has build steps`,
      );
      assert.ok(guide.files.length);
    } else {
      assert.equal(guide.steps.length, 0);
      assert.equal(guide.files.length, 0);
    }
    assert.ok(
      guide.decisions.every((d) => !/^DevMentor/i.test(d.selected.name)),
    );
  }
  const ui = implementationGuide(project, "uiux", plan);
  assert.equal(ui.steps.length, 8);
  assert.equal(
    ui.details.filter((d) => d.title.startsWith("Page design")).length,
    plan.pages.length,
  );
  assert.ok(
    ui.details.filter((d) => d.title.startsWith("Design system")).length >= 7,
  );
  assert.equal(
    JSON.stringify(project),
    original,
    "Opening guides is read-only",
  );
  assert.ok(
    Buffer.byteLength(JSON.stringify(project.blueprint)) < 900000,
    "Persisted blueprint stays within its document budget",
  );
  assert.ok(normalizeProject(sanitizeForFirestore(project), "audit-user"));
}
const portfolio = projects[0];
for (const area of [
  "backend",
  "database",
  "authentication",
  "ai",
  "integrations",
] as const)
  assert.equal(
    implementationGuide(portfolio, area).inScope,
    false,
    `Portfolio does not invent ${area}`,
  );
assert.ok(
  implementationGuide(portfolio, "frontend").files.some((f) =>
    f.path.endsWith(".astro"),
  ),
  "Static portfolio gets real Astro file conventions",
);
assert.ok(
  new Set(projects.map((p) => implementationGuide(p, "uiux").selected)).size >
    1,
  "Design choices differ",
);
assert.ok(
  new Set(projects.map((p) => implementationGuide(p, "frontend").selected))
    .size > 1,
  "Frontend differs",
);
assert.ok(
  new Set(
    projects
      .filter((p) => p.needsAI)
      .map(
        (p) =>
          getProductPlan(p).decisions.find((d) => d.category === "ai")?.selected
            .id,
      ),
  ).size > 1,
  "AI workload affects provider selection",
);
const source = projects[1],
  sourcePlan = getProductPlan(source);
const changed = applyProductPlan(source, sourcePlan.requirements, {
  ...sourcePlan.selections,
  database: "firestore",
});
for (const area of [
  "database",
  "backend",
  "authentication",
  "ai",
  "security",
  "deployment",
] as const) {
  const guide = implementationGuide(changed, area);
  assert.ok(guide.prompts[0].text.includes("Firestore"));
  assert.ok(guide.prompts[0].text.includes("Firebase Auth"));
}
assert.ok(
  implementationGuide(changed, "database").files.some(
    (f) => f.path === "firestore.rules",
  ),
);
assert.ok(
  !implementationGuide(changed, "database").files.some((f) =>
    f.path.endsWith(".sql"),
  ),
  "Firestore never receives SQL migrations",
);
assert.ok(
  implementationGuide(changed, "authentication").selected.includes(
    "Firebase Auth",
  ),
);
assert.ok(
  implementationGuide(changed, "deployment").selected.includes("Firebase"),
);
const switched = applyProductPlan(
  changed,
  getProductPlan(changed).requirements,
  {
    ...getProductPlan(changed).selections,
    database: "neon",
    backend: "fastapi",
    authentication: "clerk",
    deployment: "render",
    design: "framer-design",
  },
);
assert.ok(
  implementationGuide(switched, "uiux").steps.some((s) =>
    s.explanation.includes("Framer"),
  ),
  "Framer changes the handoff workflow",
);
assert.ok(
  implementationGuide(switched, "backend").files.some(
    (f) => f.path === "app/routes.py",
  ),
);
assert.ok(
  !implementationGuide(switched, "database").files.some(
    (f) => f.path === "firestore.rules",
  ),
);
assert.ok(
  implementationGuide(switched, "frontend").prompts[0].text.includes(
    "Neon PostgreSQL",
  ),
);
const designDone = completeBuildTask(source, "product_design", true);
assert.equal(implementationGuide(designDone, "uiux").tasks[0].completed, true);
assert.ok(
  designDone.blueprint.roadmap
    .flatMap((p) => p.tasks)
    .find((t) => t.id === "product_design")?.completed,
);
const old = structuredClone(changed);
delete old.blueprint.productPlan;
const legacyJSON = JSON.stringify(old);
assert.equal(implementationGuide(old, "database").selected, "Firestore");
assert.ok(
  implementationGuide(old, "frontend").details.some((d) =>
    d.facts?.some(([k, v]) => k === "Framework" && v === "React + Vite"),
  ),
);
assert.equal(JSON.stringify(old), legacyJSON);
assert.equal(
  getProductPlan(projects[6]).requirements.userSkillLevel,
  "advanced",
);
console.log(
  "Implementation guide checks passed: 7 project types × 10 areas, project/page-specific design and prompts, 8 design steps, excluded capabilities, selected-stack files, Firestore/Neon/FastAPI/Framer propagation, progress/roadmap, read-only legacy adaptation and document budgets.",
);

assert.equal(
  getProductPlan(projects[6]).decisions.find(
    (d) => d.category === "authentication",
  )?.selected.id,
  "auth0",
  "Explicit enterprise SSO wins over database vendor convenience",
);
assert.ok(
  implementationGuide(projects[2], "integrations").details.some((d) =>
    /payment|checkout/i.test(d.description || d.title),
  ),
  "Commerce includes payment integration contracts",
);
assert.ok(
  implementationGuide(projects[4], "integrations").steps.some((s) =>
    /live updates|realtime/i.test(s.explanation),
  ),
  "Collaboration includes scoped live subscription work",
);
assert.ok(
  new Set(
    projects.map((p) =>
      implementationGuide(p, "frontend")
        .files.map((f) => f.path)
        .join("|"),
    ),
  ).size >= 5,
  "Domain-specific page files differ, not just heading labels",
);

function sample(idea: string, features: string) {
  const draft = newDiscovery();
  draft.details.title = idea;
  draft.answers = { idea, features, users: 'Visitors and staff', accounts: 'No login' };
  return projectFromDiscovery(draft, 'audit-user');
}
const clinic = sample('Clinic appointment requests', 'Choose a doctor and request a time');
const courses = sample('Online learning platform', 'Lessons, practice and progress');
const shop = sample('Handmade goods shop', 'Cart and checkout');
const oldClinic = applyProductPlan(clinic, { ...getProductPlan(clinic).requirements, domain: 'education' });
const stored = JSON.stringify(oldClinic);
assert.ok(oldClinic.blueprint.pages.some(page => page.path === '/dashboard'));
for (const project of [clinic, oldClinic, courses, shop, courses, oldClinic, clinic]) {
  const blueprint = planningBlueprint(project);
  if (project === shop || project === courses) {
    assert.equal(blueprint, project.blueprint);
    if (project === courses) assert.ok(blueprint.pages.some(page => page.path === '/learn'));
    continue;
  }
  assert.ok(!blueprint.pages.some(page => page.path === '/dashboard'));
  const request = blueprint.productPlan?.pages.find(page => page.route === '/appointments');
  assert.ok(request && request.acceptanceCriteria.some(text => text.includes('Pending staff review')));
  assert.doesNotMatch(request.states.success, /confirmed booking/i);
}
assert.equal(JSON.stringify(oldClinic), stored);
const edited = structuredClone(oldClinic);
edited.blueprint.pages[0].purpose = 'Keep this custom purpose';
assert.equal(planningBlueprint(edited).pages[0].purpose, 'Keep this custom purpose');
const longPlan = structuredClone(getProductPlan(clinic));
const firstTask = implementationGuide(clinic, 'frontend', longPlan).tasks[0];
assert.ok(firstTask);
firstTask.implementation = Array.from({ length: 15 }, (_, i) => 'Instruction ' + i);
longPlan.tasks.push({ ...firstTask, id: 'another-task', implementation: ['Another instruction'] });
const steps = implementationGuide(clinic, 'frontend', longPlan).steps;
assert.deepEqual(steps.find(step => step.taskId === firstTask.id)?.instructions, firstTask.implementation);
assert.deepEqual(steps.find(step => step.taskId === 'another-task')?.instructions, ['Another instruction']);

const storedPlan = oldClinic.blueprint.productPlan!;
const checkpoint = storedPlan.tasks[0];
const marked = completeBuildTask(oldClinic, checkpoint.id, true);
assert.deepEqual(marked.blueprint.productPlan, {
  ...storedPlan,
  tasks: storedPlan.tasks.map(task => task.id === checkpoint.id ? { ...task, completed: true } : task),
});
assert.equal(getProductPlan(marked).tasks.find(task => task.id === checkpoint.id)?.completed, true);
assert.equal(JSON.stringify(oldClinic), stored);
