import assert from 'node:assert/strict';
import { newDiscovery } from '../src/components/discovery/discoveryEngine';
import { canReview, discoveryCount, draftWithIntake, localTurn, mergeSuggestion, startIntake, validateSuggestion, type IntakePlan } from '../src/components/discovery/projectIntake';
import { projectFromDiscovery } from '../src/components/discovery/discoveryProject';
import { approveDecision, buildRecommendation, currentMilestone, milestoneList, openDecisions, promptFor, readJourney, recordOutcome, refreshPrompt, withJourney } from '../src/project/projectJourney';

import { inferredBuildContext, mentionedTool, recommendBuildTool, toolInstructions } from '../src/project/buildTool';
import { parseDiscovery } from '../src/components/discovery/discoveryStorage';

function finish(plan: IntakePlan) {
  for (let turn = 0; plan.question && turn < 10; turn += 1) plan = localTurn(plan, 'Decide later', true);
  assert.equal(discoveryCount(plan), 10);
  assert.ok(canReview(plan));
  return { ...plan, reviewed: true };
}

const draft = newDiscovery();
const plan = localTurn(startIntake(draft), 'Build a coaching website for students to book a demo class. Include instant booking.');
let project = projectFromDiscovery(draftWithIntake(draft, finish(plan)), 'fixture-owner');
const question = openDecisions(project).find((item) => item.id.startsWith('capacity-'));
assert.equal(question?.text, 'How many customers can book the same time slot?');
assert.ok(question);
const proposal = { featureId: question.id, question: question.text, proposed: 'One customer per slot' };
project = withJourney(project, { ...readJourney(project), pending: { [question.id]: proposal } });
assert.match(openDecisions(project).find((item) => item.id === question.id)?.text || '', /One customer per slot/);
assert.doesNotMatch(project.blueprint.productPlan!.requirements.mustHaveFeatures[0].name, /One customer per slot/);
project = approveDecision(project, proposal);
assert.ok(!openDecisions(project).some((item) => item.id === question.id));
const [picker, confirmation] = milestoneList(project);
assert.equal(currentMilestone(project)?.id, picker.id);
project = recordOutcome(project, picker, 'The slot picker did not open.', false);
assert.equal(readJourney(project).checkpoint?.issue, 'The slot picker did not open.');
project = recordOutcome(project, picker, 'Selected 10 AM and checked that disabled slots cannot be selected.', true);
assert.equal(currentMilestone(project)?.id, confirmation.id);
assert.equal(readJourney(project).attempts[picker.id].length, 2);
assert.equal(readJourney(project).checkpoint?.issue, '');
assert.match(promptFor(project, confirmation).text, /Exactly one succeeds/);
assert.doesNotMatch(promptFor(project, picker).text, /Exactly one succeeds/);
const prompt = promptFor(project, confirmation);
project = withJourney(project, { ...readJourney(project), prompts: { [confirmation.id]: { ...prompt, text: 'Keep this edit' } } });
assert.equal(currentMilestone(project)?.id, confirmation.id);
project = approveDecision(project, { featureId: confirmation.featureId, question: 'When should a receipt arrive?', proposed: 'Confirm bookings instantly, with one customer per slot and send an email receipt' });
assert.notEqual(readJourney(project).prompts[confirmation.id].source, promptFor(project, milestoneList(project)[1]).source);
assert.equal(readJourney(project).prompts[confirmation.id].text, 'Keep this edit');
assert.match(project.blueprint.geminiData.discovery.intake.items[0].text, /email receipt/);

assert.equal(validateSuggestion({ question: { id: 'item', text: 'Question?', replies: [1, 2] }, changes: [], replacement: null }), null);
assert.ok(validateSuggestion({ question: null, changes: [{ section: 'open', text: 'Confirm the policy' }], replacement: null }));
const detailed = 'Build a coaching website for students to book a demo class. Today, staff confirm seats through WhatsApp. Roles: students and staff. Success means staff can confirm a demo on a phone. I will use Cursor with an existing codebase.';
const started = localTurn(startIntake(draft), detailed);
assert.equal(started.question?.id, 'bookingFields');
assert.equal(started.facts?.roles, 'students and staff');
assert.equal(started.facts?.success, 'staff can confirm a demo on a phone');
assert.equal(started.items.find((item) => item.id === 'booking-method')?.approved, false);
assert.ok(!canReview(started));
assert.equal(discoveryCount(started), 1);
assert.equal(discoveryCount(localTurn({ ...started, question: { ...started.question!, id: 'idea' } }, detailed)), 1);
const backedUp = draftWithIntake(draft, localTurn(started, 'Decide later', true));
assert.ok(backedUp.intake?.items.some((item) => item.id === 'deferred-bookingFields'));
assert.equal(startIntake(parseDiscovery(JSON.stringify(backedUp))!).question?.id, backedUp.intake?.question?.id);
const local = localTurn(started, 'We need the class and phone number.');
const extracted = mergeSuggestion(local, { question: null, changes: [], replacement: null, facts: {
  permissions: 'Owners can delete all records', information: 'class and phone number',
} }, 'We need the class and phone number.');
assert.notEqual(extracted.facts?.permissions, 'Owners can delete all records');
assert.equal(extracted.facts?.information, 'class and phone number');
assert.equal(mentionedTool(detailed), 'Cursor');
assert.equal(inferredBuildContext(detailed), 'existing');
assert.equal(recommendBuildTool(detailed, 'beginner', 'new').name, 'Lovable');
assert.match(toolInstructions({ name: 'ChatGPT', context: 'new' }), /entry file/);
assert.match(toolInstructions({ name: 'My builder', context: 'unknown' }), /plain-text specification/);
const approved = finish(extracted);
const toolA = withJourney(projectFromDiscovery(draftWithIntake(draft, approved), 'fixture-owner'), { ...readJourney(project), buildTool: { name: 'Cursor', context: 'existing' } });
const toolB = withJourney(toolA, { ...readJourney(toolA), buildTool: { name: 'Lovable', context: 'existing' } });
assert.deepEqual(toolA.blueprint.productPlan?.requirements, toolB.blueprint.productPlan?.requirements);
assert.match(promptFor(toolA).text, /Inspect the existing repository/);
assert.match(promptFor(toolB).text, /loading, success, and error states/);
assert.match(promptFor(toolB).text, /Open decisions/);
const demo = milestoneList(toolA).find((item) => /demo/i.test(item.title));
assert.ok(demo);
assert.match(buildRecommendation(toolA, demo)?.evidence || '', /WhatsApp/);
assert.deepEqual(refreshPrompt('Base\n\nMy notes', 'Base', 'New'), { text: 'New\n\nMy notes', previousEdits: undefined });
assert.deepEqual(refreshPrompt('My conflicting rewrite', 'Base', 'New'), { text: 'New', previousEdits: 'My conflicting rewrite' });
console.log('Project journey smoke passed: approval gating, shared intake and blueprint, dependency and attempts, two prompts, source changes, and validated AI response.');
