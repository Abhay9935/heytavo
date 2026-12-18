import { promptFor } from '../src/project/projectJourney';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { newDiscovery } from '../src/components/discovery/discoveryEngine';
import { projectFromDiscovery } from '../src/components/discovery/discoveryProject';
import { classifyProduct } from '../src/project/requirements';
import { implementationProjects } from './implementationFixtures';
import { implementationGuide } from '../src/project/implementationGuide';
import { applyProductPlan, getProductPlan, planningBlueprint } from '../src/project/productPlan';
import { projectPrompt, guidedPrompt } from '../src/project/promptBrief';
import { aiToolLabel } from '../src/project/aiToolLabel';
import { defaultMentorModel, mentorBrief, mentorModels } from '../src/project/mentorModels';

assert.equal(aiToolLabel('Gemini / Google AI Studio'), 'Tavo AI / Google AI Studio');
assert.equal(aiToolLabel('Gemini API'), 'Google AI API');
assert.equal(aiToolLabel('Firebase Authentication + Gemini Code Assist'), 'Firebase Authentication + Google coding assistant');
assert.deepEqual(Object.values(mentorModels), ['Tavo AI Flow', 'Tavo AI Atlas', 'Tavo AI Swift']);
assert.equal(aiToolLabel('Gemini 4 Hydrogen'), 'Tavo AI Atlas');
assert.equal(aiToolLabel('Tavo AI 3.8 Flash'), 'Tavo AI Flow');
assert.equal(aiToolLabel('gemini-3.5-flash-lite'), 'Tavo AI Swift');
assert.equal(aiToolLabel('HeyTavo 3.8 Flash'), 'Tavo AI Flow');
assert.equal(aiToolLabel('Tabo AI'), 'Tavo AI');
assert.equal(aiToolLabel('Tabo AI Atlas'), 'Tavo AI Atlas');
assert.equal(aiToolLabel('Tabo AI Integration Prompt'), 'Tavo AI Integration Prompt');
const [portfolio, learning, shop] = implementationProjects();
for (const area of ['backend', 'database', 'authentication', 'ai'] as const) {
  const excluded = implementationGuide(portfolio, area);
  assert.equal(excluded.prompts.length, 1);
  assert.match(excluded.prompts[0].text, /outside the approved release/);
  assert.doesNotMatch(excluded.prompts[0].text, /IMPLEMENTATION|Suggested paths/);
}
const campus = newDiscovery();
campus.details.title = 'Campus equipment bookings';
campus.answers = {
  idea: 'Build a simple campus equipment booking web app. Students reserve lab equipment and staff approve requests.',
  features: 'Equipment availability, slot selection, staff approval, booking status',
  users: 'Students and lab staff', roles: 'Students and lab staff',
  permissions: 'Students see their own requests. Staff decide requests for their own lab.',
  journey: 'Choose equipment and time → submit request → staff approve or decline → view status',
  accounts: 'Email/password', data: 'Equipment, time slots, reservations', constraints: 'Free tier only',
};
const equipment = projectFromDiscovery(campus, 'fixture');
const equipmentPlan = getProductPlan(equipment);
assert.equal(equipmentPlan.requirements.domain, 'booking');
assert.equal(classifyProduct('Study and practice quizzes for students'), 'education');
assert.notEqual(classifyProduct('Students track rent and shared expenses'), 'education');
assert.notEqual(classifyProduct('Lab equipment inventory only, no bookings'), 'booking');
assert.equal(classifyProduct('Book a study room for two hours'), 'booking');
const older = applyProductPlan(equipment, { ...equipmentPlan.requirements, domain: 'education' }, equipmentPlan.selections);
assert.ok(older.blueprint.productPlan?.pages.some(page => page.name === 'Learning dashboard'));
older.blueprint.roadmap[0].tasks[0].completed = true;
for (const target of [equipment, older]) {
  const before = JSON.stringify(target);
  const routes = planningBlueprint(target).pages;
  assert.ok(routes.some(page => page.path === '/availability' && page.name === 'Equipment availability'));
  assert.ok(routes.some(page => page.path === '/reservations' && page.type === 'protected'));
  assert.ok(routes.some(page => page.path === '/approvals' && page.actionsAvailable?.includes('Approve')));
  assert.ok(!routes.some(page => ['/dashboard', '/progress'].includes(page.path)));
  const screens = implementationGuide(target, 'frontend').prompts;
  const api = implementationGuide(target, 'backend').prompts;
  const tables = implementationGuide(target, 'database').prompts;
  assert.match(screens[0].text, /refresh availability/);
  assert.match(screens[0].text, /lab staff · sign-in required/i);
  const createBooking = api[0].text.split('POST /api/reservations · ')[1];
  assert.match(createBooking, /pending request/);
  assert.doesNotMatch(createBooking.split('Input — ')[1].split('\n')[0], /status|owner_id/);
  assert.match(api[0].text, /Recheck overlap atomically/);
  const records = tables[0].text;
  assert.match(records, /reservations.resource_id → resources.id/);
  assert.match(records, /two simultaneous reservations/);
  assert.doesNotMatch([...screens, ...api, ...tables].map(p => p.text).join(' ') + mentorBrief(target, 'What next?'),
    /Learning dashboard|learning_goals|learning_sessions/);
  assert.equal(JSON.stringify(target), before);
}
assert.equal(getProductPlan(older).tasks[0].completed, true);
const customized = structuredClone(older);
const customRoute = { ...older.blueprint.pages[0], id: 'page_local', name: 'Lab hours', path: '/hours' };
customized.blueprint.pages.push(customRoute);
assert.deepEqual(planningBlueprint(customized).pages.find(p => p.path === '/hours'), customRoute);
delete customized.blueprint.productPlan;
assert.ok(planningBlueprint(customized).pages.some(p => p.path === '/availability'));
assert.equal(planningBlueprint(learning), learning.blueprint);
const plan = getProductPlan(shop);
const page = plan.pages[0];
const screen = implementationGuide(shop, 'frontend').prompts[0].text;
for (const field of [page.route, page.buttons[0].label, page.fields[0], '390px', 'keyboard', 'retry']) {
  assert.ok(screen.includes(field), field);
}
const operations = implementationGuide(shop, 'backend').prompts;
const [create] = operations;
for (const endpoint of planningBlueprint(shop).backend.endpoints) {
  assert.ok(create.text.includes(endpoint.method + ' ' + endpoint.path));
}
for (const route of plan.pages) assert.ok(screen.includes(route.route));
assert.match(create.text, /two competing checkouts/);
assert.match(create.text, /Input —/);
assert.match(create.text, /Success —/);
assert.match(create.text, /zero writes/);
assert.match(create.text, /GET \/api\/orders/);
assert.match(create.text, /read leaves data unchanged/);
const schema = implementationGuide(shop, 'database').prompts[0];
const master = promptFor(shop).text;
for (const table of planningBlueprint(shop).database.tables) {
  assert.ok(schema.text.includes(table.name + ' ('));
  assert.ok(master.includes(table.name + ' ('));
}
for (const part of [page.route, page.buttons[0].label, 'POST /api/orders', 'Verification', 'exact commands']) assert.ok(master.includes(part), part);
assert.doesNotMatch(promptFor(portfolio).text, /Proposed API boundaries|Records and relationships/);
assert.match(schema.text, /orders \(id/);
assert.match(schema.text, /row-level security/);
assert.match(schema.text, /rollback/);
const firestore = applyProductPlan(learning, getProductPlan(learning).requirements, { database: 'firestore' });
const documents = implementationGuide(firestore, 'database').prompts[0].text;
assert.match(documents, /Firestore emulator/);
assert.doesNotMatch(documents, /row-level security|competing checkouts/);
const booking = structuredClone(plan);
booking.requirements.idea = 'Reserve campus equipment for a time slot';
const custom = projectPrompt(shop, booking, 'backend', {
  tool: 'Codex', goal: 'Support a reservation request', constraints: 'Keep legacy IDs', format: 'A unified diff',
});
for (const value of ['simultaneous reservations', 'Keep legacy IDs', 'A unified diff']) assert.ok(custom.includes(value));
const task = plan.tasks.find(task => task.phase === 'database')!;
assert.match(guidedPrompt(shop, plan, task), /DATA MODEL/);
assert.equal(guidedPrompt(shop, plan, { ...task, id: 'custom', prompt: 'Original instructions' }), 'Original instructions');
const privateProject = structuredClone(shop);
privateProject.ownerId = 'PRIVATE_OWNER_ID';
privateProject.blueprint.database.tables[0].sampleRow = { secret: 'PRIVATE_ROW' };
const brief = mentorBrief(privateProject, 'Help me with checkout');
assert.match(brief, /Help me with checkout/);
assert.doesNotMatch(brief + promptFor(privateProject).text + implementationGuide(privateProject, 'database').prompts[0].text, /PRIVATE_OWNER_ID|PRIVATE_ROW/);

// Exercise the real Firebase request builder, with only the SDK and App Check
// replaced by controlled fixtures. No credentials or real provider calls.
const calls: Array<{ model: string; parts: string[]; systemInstruction: string }> = [];
const state = { calls, status: 200, verified: true, streams: 0, finish: 'STOP', text: 'A specific, complete project prompt. '.repeat(5) };
Object.assign(globalThis, { __PROMPT_SDK__: state });
const compiled = await build({
  entryPoints: ['src/firebase/aiLogicService.ts'], bundle: true, platform: 'node', format: 'esm', write: false,
  plugins: [{
    name: 'prompt-fixtures',
    setup(builder) {
      builder.onResolve({ filter: /^(firebase\/ai|\.\/appVerification|\.\/config)$/ }, args => ({ path: args.path, namespace: 'fixture' }));
      builder.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({
        contents: `
          const state = globalThis.__PROMPT_SDK__;
          export const app = {};
          export function verifyAppForAI(){ if(!state.verified) throw Error('Missing verification'); }
          export class GoogleAIBackend {}
          export function getAI(app, {backend}){ if (!(backend instanceof GoogleAIBackend)) throw Error('Wrong backend'); }
          export function getGenerativeModel(ai, {model,systemInstruction}) {
            return { async generateContent(parts) {
              state.calls.push({model, systemInstruction, parts});
              if(state.status !== 200) throw Object.assign(Error('rejected'), {status: state.status});
              return {response: {text: () => state.text, candidates: [{finishReason: state.finish}]}};
            }, async generateContentStream(parts, {signal}) {
              state.streams++;
              state.calls.push({model, systemInstruction, parts});
              if(state.status !== 200) throw Object.assign(Error('rejected'), {status: state.status});
              return {
                stream: (async function* () {
                  for (const text of ['', 'Check the', ' route.']) {
                    signal?.throwIfAborted();
                    yield {text: () => text};
                  }
                })(),
                response: Promise.resolve({text: () => 'Check the route.', candidates: [{finishReason: state.finish}]})
              };
            }};
          }`,
      }));
    },
  }],
});
const ai = await import('data:text/javascript;base64,' + Buffer.from(compiled.outputFiles[0].text).toString('base64'));
for (const model of Object.keys(mentorModels)) {
  const reply = await ai.askCloudMentor({ project: shop, message: 'Test cart', model, copilotMode: 'expert' });
  assert.equal(reply.model, model);
  assert.match(calls.at(-1)!.parts.join(' '), /Test cart/);
  assert.match(calls.at(-1)!.systemInstruction, /implementation-first/);
}
const previews: string[] = [];
const streamed = { project: shop, message: 'Review this route', model: defaultMentorModel, onPartial: (text: string) => previews.push(text) };
const streamedReply = await ai.askCloudMentor(streamed);
assert.deepEqual(previews, ['Check the', 'Check the route.']);
assert.equal(streamedReply.text, 'Check the route.');
assert.equal(state.streams, 1);
const controller = new AbortController();
await assert.rejects(ai.askCloudMentor({
  ...streamed, signal: controller.signal, onPartial: () => controller.abort(),
}), {name: 'AbortError'});
assert.equal(state.streams, 2, 'Cancelling a stream should not send another request');
const rewrite = await ai.refineWithGemini(create.text, defaultMentorModel);
assert.equal(rewrite.text, state.text.trim());
assert.equal(JSON.parse(calls.at(-1)!.parts[0]).draft, create.text);
state.status = 429;
const before = calls.length;
await assert.rejects(ai.askCloudMentor(streamed), /rejected/);
assert.equal(calls.length, before + 1, 'A rate limit never triggers another request');
state.status = 200;
state.finish = 'MAX_TOKENS';
await assert.rejects(ai.askCloudMentor(streamed), /Incomplete/);
await assert.rejects(ai.refineWithGemini('Original', defaultMentorModel), /Incomplete/);
state.verified = false;
const count = calls.length;
await assert.rejects(ai.askCloudMentor(streamed), /Missing verification/);
await assert.rejects(ai.refineWithGemini('Original', defaultMentorModel), /Missing verification/);
await assert.rejects(ai.refineWithGemini('Original', 'unapproved'), /Unsupported model/);
assert.equal(calls.length, count);
console.log('Scoped prompts, guide contracts, model selection, privacy, quota and verification checks passed with a controlled SDK.');
