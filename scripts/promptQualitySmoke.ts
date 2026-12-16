import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { implementationProjects } from './implementationFixtures';
import { implementationGuide } from '../src/project/implementationGuide';
import { applyProductPlan, getProductPlan } from '../src/project/productPlan';
import { projectPrompt, guidedPrompt } from '../src/project/promptBrief';
import { defaultMentorModel, mentorBrief, mentorModels } from '../src/project/mentorModels';

const [portfolio, learning, shop] = implementationProjects();
for (const area of ['backend', 'database', 'authentication', 'ai'] as const) {
  const excluded = implementationGuide(portfolio, area);
  assert.equal(excluded.prompts.length, 1);
  assert.match(excluded.prompts[0].text, /outside the approved release/);
  assert.doesNotMatch(excluded.prompts[0].text, /IMPLEMENTATION|Suggested paths/);
}
const plan = getProductPlan(shop);
const page = plan.pages[0];
const screen = implementationGuide(shop, 'frontend').prompts[1].text;
for (const field of [page.route, page.buttons[0].label, page.fields[0], '390px', 'keyboard', 'retry']) {
  assert.ok(screen.includes(field), field);
}
const operations = implementationGuide(shop, 'backend').prompts;
const create = operations.find(prompt => prompt.title === 'POST /api/orders')!;
assert.match(create.text, /two competing checkouts/);
assert.match(create.text, /Input —/);
assert.match(create.text, /Success —/);
assert.match(create.text, /zero writes/);
assert.doesNotMatch(create.text, /GET \/api\/profiles/);
assert.match(operations.find(prompt => prompt.title === 'GET /api/orders')!.text, /read leaves data unchanged/);
const schema = implementationGuide(shop, 'database').prompts.find(prompt => prompt.title === 'Model orders')!;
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
assert.doesNotMatch(brief + implementationGuide(privateProject, 'database').prompts[0].text, /PRIVATE_OWNER_ID|PRIVATE_ROW/);

// Exercise the real Firebase request builder, with only the SDK and App Check
// replaced by controlled fixtures. No credentials or real provider calls.
const calls: Array<{ model: string; parts: string[]; systemInstruction: string }> = [];
const state = { calls, status: 200, verified: true, finish: 'STOP', text: 'A specific, complete project prompt. '.repeat(5) };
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
const rewrite = await ai.refineWithGemini(create.text, defaultMentorModel);
assert.equal(rewrite.text, state.text.trim());
assert.equal(JSON.parse(calls.at(-1)!.parts[0]).draft, create.text);
state.status = 429;
const before = calls.length;
await assert.rejects(ai.askCloudMentor({ project: shop, message: 'Test', model: defaultMentorModel }), /rejected/);
assert.equal(calls.length, before + 1, 'A rate limit never triggers another request');
state.status = 200;
state.finish = 'MAX_TOKENS';
await assert.rejects(ai.refineWithGemini('Original', defaultMentorModel), /Incomplete/);
state.verified = false;
const count = calls.length;
await assert.rejects(ai.refineWithGemini('Original', defaultMentorModel), /Missing verification/);
await assert.rejects(ai.refineWithGemini('Original', 'unapproved'), /Unsupported model/);
assert.equal(calls.length, count);
console.log('Scoped prompts, guide contracts, model selection, privacy, quota and verification checks passed with a controlled SDK.');
