import { appendIntakeMessage, isIntakePlan, reviseItem } from '../components/discovery/projectIntake';
import { requirementId } from './requirements';
import { getProductPlan, applyProductPlan } from './productPlan';
import type { Project, ScreenId } from '../types/blueprint';
import type { ProductFeature } from '../types/projectRequirements';

export type Attempt = { outcome: string; checkedAt: string; status: 'attempted' | 'verified' };
export type SavedPrompt = { text: string; source: string };
export type PendingDecision = { featureId: string; question: string; proposed: string };
export interface JourneyRecord {
  attempts: Record<string, Attempt[]>;
  prompts: Record<string, SavedPrompt>;
  pending: Record<string, PendingDecision>;
  checkpoint?: { milestoneId: string; lastCompleted: string; issue: string; next: string };
}
export interface Milestone {
  id: string;
  featureId: string;
  title: string;
  result: string;
  dependsOn?: string;
  checks: string[];
  next: string;
  legacyComplete: boolean;
}
const object = (value: unknown): value is Record<string, unknown> => Boolean(value && typeof value === 'object' && !Array.isArray(value));

export function readJourney(project: Project): JourneyRecord {
  const value: unknown = project.blueprint.geminiData?.clientJourney;
  const data = object(value) ? value : {};
  const attempts = object(data.attempts) ? Object.fromEntries(Object.entries(data.attempts).flatMap(([key, rows]) => Array.isArray(rows)
    ? [[key, rows.filter((row): row is Attempt => object(row) && typeof row.outcome === 'string' && typeof row.checkedAt === 'string' && (row.status === 'attempted' || row.status === 'verified')).slice(-10)]]
    : [])) : {};
  const prompts = object(data.prompts) ? Object.fromEntries(Object.entries(data.prompts).filter((entry): entry is [string, SavedPrompt] =>
    object(entry[1]) && typeof entry[1].text === 'string' && typeof entry[1].source === 'string')) : {};
  const pending = object(data.pending) ? Object.fromEntries(Object.entries(data.pending).filter((entry): entry is [string, PendingDecision] =>
    object(entry[1]) && typeof entry[1].featureId === 'string' && typeof entry[1].question === 'string' && typeof entry[1].proposed === 'string')) : {};
  const checkpoint = data.checkpoint;
  return { attempts, prompts, pending, ...(object(checkpoint) && typeof checkpoint.milestoneId === 'string' && typeof checkpoint.lastCompleted === 'string' && typeof checkpoint.issue === 'string' && typeof checkpoint.next === 'string'
    ? { checkpoint: { milestoneId: checkpoint.milestoneId, lastCompleted: checkpoint.lastCompleted, issue: checkpoint.issue, next: checkpoint.next } } : {}) };
}

export function withJourney(project: Project, value: JourneyRecord): Project {
  return { ...project, blueprint: { ...project.blueprint, geminiData: { ...project.blueprint.geminiData, clientJourney: value } } };
}

export function milestoneList(project: Project): Milestone[] {
  const plan = getProductPlan(project);
  const fromIntake = isIntakePlan(project.blueprint.geminiData?.discovery?.intake);
  return plan.requirements.mustHaveFeatures.flatMap((feature) => {
    const spec = plan.features.find((detail) => detail.id === feature.id);
    const task = plan.tasks.find((detail) => detail.id === `product_${feature.id}`);
    if (/instant book|bookings instantly|one (customer|person|student|booking) per (time )?slot/i.test(feature.name)) {
      const slot = `${feature.id}-slot-picker`;
      const exclusive = /one (customer|person|student|booking) per (time )?slot|only one booking/i.test(feature.name);
      return [{
        id: slot, featureId: feature.id, title: 'Choose a booking slot', result: 'Customers can see and select an available time.',
        checks: ['A customer can select an available time.', 'A time marked unavailable cannot be selected.'],
        next: 'Open the booking page and select one available time. Record which time you selected.',
        legacyComplete: false,
      }, {
        id: `${feature.id}-confirmation`, featureId: feature.id, title: 'Confirm the booking', result: feature.name,
        dependsOn: slot, checks: exclusive
          ? ['Two customers select the same slot. Submit both bookings at the same time. Exactly one succeeds; the other sees that the slot is unavailable.',
            'The successful customer gets a confirmation and the slot can no longer be booked.']
          : ['The customer gets a confirmation for a successful booking.', 'Simultaneous submissions never exceed the agreed capacity.'],
        next: 'Use the existing slot picker to submit the selected time to the booking confirmation action. Verify the availability check and the booking write succeed together.',
        legacyComplete: false,
      }];
    }
    return [{
      id: feature.id, featureId: feature.id, title: feature.name, result: spec?.what || feature.outcome,
      checks: spec?.doneWhen.length ? spec.doneWhen : [feature.outcome],
      next: `Try the smallest complete path for “${feature.name}” as a ${plan.requirements.targetUsers[0] || 'customer'} and record the observed result.`,
      legacyComplete: !fromIntake && Boolean(task?.completed),
    }];
  });
}

export function milestoneStatus(state: JourneyRecord, milestone: Milestone) {
  const last = state.attempts[milestone.id]?.at(-1);
  return last?.status || (milestone.legacyComplete ? 'previously completed' : 'suggested');
}

export function currentMilestone(project: Project) {
  const state = readJourney(project);
  const milestones = milestoneList(project);
  const complete = (milestone: Milestone) => ['verified', 'previously completed'].includes(milestoneStatus(state, milestone));
  const ready = (milestone: Milestone) => !complete(milestone) && milestones.every((prerequisite) => prerequisite.id !== milestone.dependsOn || complete(prerequisite));
  return milestones.find((milestone) => milestone.id === state.checkpoint?.milestoneId && ready(milestone)) || milestones.find(ready);
}

export function recordOutcome(project: Project, milestone: Milestone, outcome: string, verified: boolean): Project {
  const state = readJourney(project);
  const recorded = { outcome: outcome.trim(), checkedAt: new Date().toISOString(), status: verified ? 'verified' as const : 'attempted' as const };
  const attempts = { ...state.attempts, [milestone.id]: [...(state.attempts[milestone.id] || []).slice(-9), recorded] };
  const saved = withJourney(project, { ...state, attempts });
  const next = currentMilestone(saved);
  return withJourney(saved, { ...state, attempts, checkpoint: {
    milestoneId: (verified ? next?.id : milestone.id) || milestone.id,
    lastCompleted: verified ? milestone.title : state.checkpoint?.lastCompleted || '',
    issue: verified ? '' : recorded.outcome, next: next?.next || 'Review the verified results.',
  } });
}

export function openDecisions(project: Project) {
  const intake = project.blueprint.geminiData?.discovery?.intake;
  const state = readJourney(project);
  const deferred = isIntakePlan(intake) ? [
    ...intake.items.filter((item) => item.section === 'open' || !item.approved).map((item) => ({ id: item.id, text: item.text, suggested: item.section !== 'open' })),
    ...(intake.question ? [{ id: `question-${intake.question.id}`, text: intake.question.text, suggested: false }] : []),
  ] : [];
  const capacity = getProductPlan(project, false).requirements.mustHaveFeatures
    .filter((feature) => /instant book|bookings instantly/i.test(feature.name) && !/ per (?:time )?slot|capacity/i.test(feature.name))
    .map((feature) => ({ id: `capacity-${feature.id}`, text: 'How many customers can book the same time slot?', suggested: false }));
  const result = new Map([...deferred, ...capacity].filter((item) => !state.pending[item.id]?.proposed.startsWith('Resolved: ')).map((item) => [item.id, item]));
  Object.values(state.pending).filter((item) => !item.proposed.startsWith('Resolved: '))
    .forEach((item) => result.set(item.featureId, { id: item.featureId, text: item.proposed, suggested: true }));
  return [...result.values()];
}

export function approveDecision(project: Project, item: PendingDecision): Project {
  const plan = getProductPlan(project, false);
  const requirements = plan.requirements;
  const featureId = item.featureId.replace(/^capacity-/, '');
  const existing = requirements.mustHaveFeatures.find((feature) => feature.id === featureId);
  const text = item.featureId.startsWith('capacity-') && existing ? `${existing.name}. Slot capacity: ${item.proposed}` : item.proposed;
  const feature: ProductFeature = { id: featureId, name: text, outcome: text, priority: 'must', origin: 'requested' };
  const updated = applyProductPlan(project, { ...requirements, mustHaveFeatures: existing
    ? requirements.mustHaveFeatures.map((current) => current.id === featureId ? feature : current)
    : [...requirements.mustHaveFeatures, feature] }, plan.selections);
  const discovery = updated.blueprint.geminiData?.discovery;
  const previous: unknown = discovery?.intake;
  if (isIntakePlan(previous)) {
    const matching = previous.items.find((value) => value.id === item.featureId || `feature_${requirementId(value.id)}` === featureId);
    const next = matching ? reviseItem(previous, matching, text, 'first') : {
      ...previous, items: [...previous.items, { id: featureId.replace(/^feature_/, ''), text, section: 'first' as const, approved: true }],
      question: item.featureId === `question-${previous.question?.id}` ? null : previous.question,
    };
    const intake = appendIntakeMessage(next, { question: item.question, answer: text });
    updated.blueprint = { ...updated.blueprint, geminiData: { ...updated.blueprint.geminiData, discovery: { ...discovery, intake } } };
  }
  const state = readJourney(updated);
  const attempts = { ...state.attempts };
  milestoneList(project).filter((milestone) => milestone.featureId === featureId).forEach((milestone) => { delete attempts[milestone.id]; });
  const pending = { ...state.pending };
  if (existing && featureId === item.featureId) delete pending[item.featureId];
  else pending[item.featureId] = { ...item, proposed: `Resolved: ${item.proposed}` };
  return withJourney(updated, { ...state, attempts, pending, checkpoint: undefined });
}

export function promptFor(project: Project, milestone?: Milestone) {
  const plan = getProductPlan(project, false);
  const r = plan.requirements;
  const features = milestone ? r.mustHaveFeatures.filter((feature) => feature.id === milestone.featureId) : r.mustHaveFeatures;
  const milestones = milestoneList(project);
  const dependency = milestone ? milestones.find((item) => item.id === milestone.dependsOn) : undefined;
  const checks = milestone?.checks || milestones.flatMap((item) => item.checks);
  const stack = plan.decisions.filter((decision) => ['frontend', 'backend', 'database'].includes(decision.category)).map((decision) => decision.selected.name).join(', ');
  const list = (items: string[]) => items.map((item) => `- ${item}`).join('\n');
  const inputs = {
    goal: r.primaryGoal || project.appIdea, users: r.targetUsers, features: features.map(({ id, name }) => [id, name]),
    stack, constraints: r.technicalConstraints, dependency: dependency?.result, checks,
  };
  const text = [
    `${milestone ? 'Implement one milestone' : 'Implement the first release'} for ${project.title}`,
    `Goal: ${inputs.goal}`, inputs.users.length ? `Users: ${inputs.users.join(', ')}` : 'Users: confirm the intended user if it affects the implementation.',
    `Confirmed scope:\n${list(features.map((feature) => feature.name))}`,
    milestone ? `Milestone: ${milestone.title}\nExpected result: ${milestone.result}` : '',
    inputs.dependency ? `Dependency: ${inputs.dependency} Reuse the existing implementation if it works.` : '',
    `Stack: Inspect the existing repository and preserve its established stack. If this is a new repository, the planned stack is ${stack || 'undecided'}.`,
    inputs.constraints.length ? `Constraints:\n${list(inputs.constraints)}` : '',
    checks.length ? `Acceptance checks:\n${list([...new Set(checks)])}` : '',
    'Inspect the relevant files and scripts before changing code. Ask one focused question if a missing decision affects the work. Implement the smallest complete slice. Report the files changed, checks you actually ran, and anything still unverified.',
  ].filter(Boolean).join('\n\n');
  return { text, source: JSON.stringify(inputs) };
}

export function projectLink(project: Project, screen: ScreenId, item?: string) {
  const params = new URLSearchParams({ screen, project: project.id });
  if (item) params.set('item', item);
  return `?${params}`;
}
