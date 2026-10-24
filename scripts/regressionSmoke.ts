import assert from 'node:assert/strict';
import { generateBlueprintWithGemini } from '../server/geminiService.ts';
import { fallbackAnswer } from '../server/assistantHandler.ts';
import { generateCustomBlueprint, transformGeminiResponseToBlueprint } from '../src/utils/blueprintGenerator.ts';
import { createClientUuid } from '../src/utils/clientId.ts';
import { specializeProject } from '../src/utils/projectSpecializer.ts';

async function testMissingAiKeyFailsSafely() {
  const originalGemini = process.env.GEMINI_API_KEY;
  const originalMentor = process.env.MENTOR_AI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  delete process.env.MENTOR_AI_API_KEY;
  try {
    await assert.rejects(
      () => generateBlueprintWithGemini({
        title: 'Regression Project',
        idea: 'A student project feedback application with Google sign-in and realtime updates.',
        needsLogin: true,
        needsAI: true,
        needsRealtime: true,
      }),
      (error: any) => error?.statusCode === 503 && /not configured/i.test(String(error?.message || '')),
      'blueprint generation must fail safely when no server-side AI key is configured',
    );
  } finally {
    if (originalGemini) process.env.GEMINI_API_KEY = originalGemini;
    if (originalMentor) process.env.MENTOR_AI_API_KEY = originalMentor;
  }
}

function testMalformedGeminiNormalization() {
  const raw: any = {
    projectName: 'Fuzz',
    summary: 'Malformed nested data regression fixture',
    targetUsers: [null, { bad: true }, 'Student'],
    coreFeatures: [null, 'Feedback'],
    pages: [null, { name: 123, purpose: 'Home', type: 'unknown', keyComponents: [null, 'Hero'] }],
    frontend: { framework: 'React', components: [null, 'Header'], starterHooks: [null, { name: null }] },
    backend: { responsibilities: [null, 'Validate requests'], apis: [null, { method: 'TRACE', path: '/x', summary: 'x', authRequired: true, responsePayload: '{}' }] },
    database: { collections: [null, { name: 'items', fields: [null, { name: null, type: null }] }], relationships: [null, { from: 123, to: null, type: 'many' }] },
    authentication: { methods: [null, 'Google'] },
    uiux: { colorPalette: [null, { role: null, hex: null }], layout: [null, 'grid'], accessibility: [null, 'keyboard'] },
    aiTools: [null, { name: 'Gemini', category: 'unknown', beginnerFriendliness: 99 }],
    prompts: [null, { category: 'unknown', title: 'Prompt' }],
    roadmap: [null, { tasks: [null, { title: null }] }],
    security: [null, { category: 'Secrets' }],
    testing: [null, { type: 'Unknown', steps: [null, 'step'] }],
    deployment: [null, { name: 'Cloud Run', setupSteps: [null, 'deploy'], bestPractices: [null, 'safe'] }],
  };

  const blueprint = transformGeminiResponseToBlueprint(raw, {
    title: 'Fuzz',
    idea: 'test',
    experienceLevel: 'junior_coder',
    targetPlatform: 'fullstack_saas',
    techStackPreference: 'react_vite_tailwind',
  });

  assert.equal(blueprint.pages[0]?.type, 'public');
  assert.equal(blueprint.backend.endpoints[0]?.method, 'GET');
  assert.equal(blueprint.database.relationships[0]?.type, '1:N');
  assert.equal(blueprint.aiTools[0]?.beginnerFriendliness, 5);
  assert.ok(blueprint.frontend.starterHooks[0]?.name);
  assert.ok(blueprint.uiux.colorPalette[0]?.hex);
  assert.ok(JSON.stringify(blueprint).length < 250_000, 'normalized blueprint should remain compact');
}

function testLanSafeClientUuid() {
  const fakeCrypto = {
    getRandomValues<T extends ArrayBufferView | null>(array: T): T {
      if (array instanceof Uint8Array) {
        for (let index = 0; index < array.length; index += 1) array[index] = index + 1;
      }
      return array;
    },
  } as Crypto;
  const uuid = createClientUuid(fakeCrypto);
  assert.match(uuid, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
}

function guidedProject(title: string, idea: string, experienceLevel: 'absolute_beginner' | 'junior_coder' = 'junior_coder') {
  const base = generateCustomBlueprint(title, idea, experienceLevel, 'fullstack_saas', 'react_vite_tailwind');
  return specializeProject({ ...base, needsAI: true, needsLogin: true });
}

function testProjectSpecificBuildGuidance() {
  const campus = guidedProject('Campus Reporter', 'Students report broken Wi-Fi, long canteen queues and campus safety problems. AI groups duplicates and prioritizes issues.');
  const study = guidedProject('StudyPilot', 'Students learn programming through guided lessons, quizzes, revision plans and coding practice.');
  const shop = guidedProject('ShopFlow', 'Customers browse products, create orders and track purchases while admins manage inventory.');
  const beginner = guidedProject('Beginner Campus Reporter', 'Students report campus problems.', 'absolute_beginner');

  for (const project of [campus, study, shop, beginner]) {
    const guidance = project.blueprint.buildGuidance;
    assert.ok(guidance?.phases.length, `${project.title} must have Build With DevMentor guidance`);
    assert.equal(guidance!.version, 3, 'current build guidance schema must be regenerated');
    const steps = guidance!.phases.flatMap((phase) => phase.steps);
    assert.ok(steps.length >= 10, `${project.title} must have actionable guided steps`);
    assert.ok(steps.every((step) => Boolean(step.roadmapTaskId)), 'every Build With DevMentor step must link to a roadmap task');
    const roadmapIds = new Set(project.blueprint.roadmap.flatMap((phase) => phase.tasks.map((task) => task.id)));
    assert.ok(steps.every((step) => roadmapIds.has(step.roadmapTaskId!)), 'all generated roadmap links must resolve');
    assert.ok(project.blueprint.roadmap.some((phase) => phase.tasks.some((task) => task.source === 'Build Guidance')), 'unmatched guidance steps must become truthful Build Guidance roadmap tasks');
    assert.ok(steps.every((step) => step.prompt.includes(project.title)), 'every generated prompt must contain active project context');
    assert.ok(steps.every((step) => step.prompt.length > 250), 'major steps must contain complete copyable prompts');
    assert.ok(steps.every((step) => step.status !== 'verified'), 'generated planning must never claim verified implementation');
    assert.ok(steps.filter((step) => step.suggestedPaths).every((step) => step.where.some((location) => /suggested/i.test(location))), 'unverified file paths must be labeled as suggested');
    assert.ok(!steps.some((step) => /AIza[0-9A-Za-z_-]{20,}|sk-[A-Za-z0-9]{16,}/.test(step.prompt)), 'generated prompts must not contain secret values');
    assert.ok(guidance!.phases.some((phase) => phase.id === 'frontend' && phase.steps.length > 0));
    assert.ok(guidance!.phases.some((phase) => phase.id === 'backend' && phase.steps.length > 0));
    assert.ok(guidance!.phases.some((phase) => phase.id === 'database' && phase.steps.length > 0));
    assert.ok(guidance!.phases.some((phase) => phase.id === 'integration' && phase.steps.some((step) => step.id === 'integration_backend_database')));
    assert.ok(guidance!.phases.some((phase) => phase.id === 'ai' && phase.steps.length > 0));
  }

  const campusText = JSON.stringify(campus.blueprint.buildGuidance);
  const studyText = JSON.stringify(study.blueprint.buildGuidance);
  const shopText = JSON.stringify(shop.blueprint.buildGuidance);
  assert.match(campusText, /issues|campus/i);
  assert.match(studyText, /learning_items|learning-items|StudyPilot/i);
  assert.match(shopText, /products|ShopFlow/i);
  assert.notEqual(campusText, studyText, 'frontend/backend/database guidance must differ by project');
  assert.notEqual(studyText, shopText, 'project prompts must not be generic duplicates');

  const beginnerSetup = beginner.blueprint.buildGuidance!.phases.find((phase) => phase.id === 'setup')!.steps[0];
  const normalSetup = campus.blueprint.buildGuidance!.phases.find((phase) => phase.id === 'setup')!.steps[0];
  assert.ok(beginnerSetup.how.length > normalSetup.how.length, 'absolute beginner guidance must be more explicit');

  const frontendMentor = fallbackAnswer('Give me the frontend prompt.', campus, 'guided');
  const backendMentor = fallbackAnswer('Which AI tool should I use for the backend?', campus, 'guided');
  const nextMentor = fallbackAnswer('What should I build next?', campus, 'guided');
  assert.match(frontendMentor, /PROJECT-SPECIFIC REQUIREMENTS|PROMPT/);
  assert.match(frontendMentor, /Campus Reporter/);
  assert.match(backendMentor, /BEST FOR/);
  assert.match(nextMentor, /WHAT[\s\S]*WHY[\s\S]*WHERE[\s\S]*HOW/);
}

await testMissingAiKeyFailsSafely();
testMalformedGeminiNormalization();
testLanSafeClientUuid();
testProjectSpecificBuildGuidance();
console.log('Regression smoke tests passed.');
