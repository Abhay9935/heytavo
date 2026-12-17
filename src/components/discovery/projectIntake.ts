import { describesBusiness } from "./discoveryFacts";
import { newDiscovery, type DiscoveryDraft } from './discoveryEngine';
import { isBuildTool, type BuildTool } from '../../project/buildTool';
import { classBooking, answerFields, discoveryTopics, extractIntakeFacts, nextIntakeQuestion, requiredDiscoveryTurns, type InterviewFacts, type IntakeTopic } from './intakeQuestions';

export type PlanSection = 'first' | 'later' | 'open';
export type BookingPreview = 'whatsapp' | 'calendar' | 'form';
export interface PlanItem {
  id: string;
  text: string;
  section: PlanSection;
  approved: boolean;
  source?: 'tavo';
  topic?: IntakeTopic;
  preview?: BookingPreview;
}
export interface IntakeQuestion {
  id: string;
  text: string;
  replies: string[];
  help?: string;
}
interface IntakeMessage {
  question: string;
  answer: string;
  questionId?: string;
  note?: string;
}
export interface IntakePlan {
  goal: string;
  audience: string;
  items: PlanItem[];
  history: IntakeMessage[];
  question: IntakeQuestion | null;
  seen: string[];
  stage: 'chat' | 'review' | 'brief' | 'tool';
  facts?: InterviewFacts;
  tool?: BuildTool;
  reviewed?: boolean;
  withoutAI?: boolean;
  bookingMethod?: string;
}

export const firstQuestion: IntakeQuestion = {
  id: 'idea',
  text: 'What would you like to build?',
  replies: ['Website', 'App', 'Help me decide'],
};

const bookingOptions: Record<BookingPreview, string> = {
  whatsapp: 'Book on WhatsApp',
  calendar: 'Choose a time online',
  form: 'Request a demo by form',
};

const subject = (text: string) => text.replace(/\s+/g, ' ').trim();
const itemKey = (text: string) => subject(text).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function putItem(items: PlanItem[], item: PlanItem) {
  const match = items.find((value) => value.id === item.id || itemKey(value.text) === itemKey(item.text));
  if (!match) return [...items, item];
  return items.map((value) => value === match ? { ...item, id: match.id } : value);
}

const splitItems = (text: string) => text.split(/\s*(?:[,;\n]|\band\b)\s*/i)
  .map((value) => value.trim().replace(/[.!]$/, ''))
  .filter(Boolean)
  .slice(0, 8);

function listItems(text: string, section: 'first' | 'later') {
  return splitItems(text).map((value): PlanItem => ({
    id: `${section}-${itemKey(value).replace(/ /g, '-').slice(0, 70)}`,
    section, text: value, approved: true,
  }));
}

export function startIntake(draft: DiscoveryDraft = newDiscovery(), saved = false): IntakePlan {
  if (draft.intake) {
    const plan = draft.intake;
    if (!saved && !plan.reviewed && !canReview(plan)
      && (plan.stage !== 'chat' || !plan.question || plan.seen.includes(plan.question.id))) {
      return { ...plan, stage: 'chat', question: nextIntakeQuestion(plan) };
    }
    return plan;
  }
  const { idea, goal, users, features, future, journey } = draft.answers;
  const items = [...listItems(features || '', 'first'), ...listItems(future || '', 'later')];
  const plan: IntakePlan = {
    goal: goal || idea || '', audience: users || '', items,
    facts: { ...(goal && { goal }), ...(journey && { journey }) },
    history: idea ? [{ question: firstQuestion.text, answer: idea, questionId: 'idea' }] : [],
    seen: idea ? ['idea'] : [], question: firstQuestion, stage: 'chat',
  };
  if (!idea) return plan;
  return saved ? { ...plan, question: null, stage: 'review' } : { ...plan, question: nextIntakeQuestion(plan) };
}



function previewFor(text: string): BookingPreview | undefined {
  if (/\bwhats\s*app\b/i.test(text)) return 'whatsapp';
  if (/instant book|calendar|online (booking|schedule)|self.serve|choose.*time/i.test(text)) return 'calendar';
  if (/form/i.test(text)) return 'form';
}

const responseText = (text: string) => text.trim().replace(/^[.\s]+|[.\s]+$/g, '');

function scopedStatements(text: string) {
  const explicitScope = text.match(/(?:^|[.!;\n]\s*|\bmust\s+)(?:(?:agreed|core|launch|must.have) features?\s*:|features?\s*:|include\b)\s*(.+?)(?=\s*(?:[.!\n]|;\s*(?:later|phase)|\b(?:save for later|defer)\b|\blater\b|$))/i)?.[1];
  const later = text.match(/\b(?:save for later|later|phase two|defer)\s*[:,-]?\s+([^. !][^.!\n]*)/i)?.[1];
  return { explicitScope, later };
}

function readIdea(text: string, plan: IntakePlan): IntakePlan {
  const audience = text.match(/\b(?:audience\s*(?::|is)\s*|(?:website|site|app|tool|portal|dashboard|platform)\s+for\s+)([^;,.\n]+?)(?=\s+(?:to|who|with|that)\s|[;,.\n]|$)/i)?.[1]
    || text.match(/\b(?:want|help|let) ([\w -]{2,60}?) (?:to |)(?:book|browse|track|manage|find|see)\b/i)?.[1]
    || text.match(/\b(?:where|so that)\s+([\w -]{2,55}?)\s+can\b/i)?.[1]
    || (/\bstudents\b/i.test(text) ? 'Students' : '');
  const { explicitScope, later } = scopedStatements(text);
  const opening = text.split(/[.!\n]/)[0];
  const actions = opening.match(/\b(?:website|site|app|tool|portal|dashboard|platform)\s+for\s+[^.;]+?\s+to\s+([^.;]+)/i)?.[1];
  const description = opening.match(/\b(?:website|site|app|tool|portal|dashboard|platform)\b.{0,80}?(?<!build )\b(?:with|needs)\s+([^.;]+)/i)?.[1];
  // In “where clients can … with my salon”, the suffix names the business.
  const actionClause = opening.match(/\b(?:where|so that)\s+[^.;]+?\s+can\s+(.+?)(?=\s+with\s+(?:my|our|the)\s+|$)/i)?.[1];
  const first = explicitScope || actions || actionClause ||
    (description && !/^(?:my|our|the)\s/i.test(description) ? description : '');
  const scoped = actionClause && first === actionClause
    ? [{ id: 'feature', text: actionClause, approved: true, section: 'first' as const }]
    : listItems(first, 'first');
  let items = [...scoped, ...listItems(later || '', 'later')]
    .reduce(putItem, plan.items);
  if (/\binstant book/i.test(text)) {
    const exclusive = /one (?:customer|student|person|booking)(?: allowed)? (?:per|for each) (?:time )?slot|only one booking/i.test(text);
    items = items.filter((item) => !/instant book|one .* per slot/i.test(item.text));
    items = putItem(items, { id: 'booking-method', text: exclusive ? 'Confirm bookings instantly, with one customer per slot' : 'Confirm bookings instantly', section: 'first', approved: true, preview: 'calendar' });
  }
  if (classBooking(text) && /\bdemo\b/i.test(text) && !/\binstant book/i.test(text) && !items.some((item) => item.approved && /\b(?:book|request)\b.*\bdemo\b/i.test(item.text))) items = putItem(items, { id: 'demo', text: 'Let students request a demo class', section: 'first', approved: true });
  const goal = plan.facts?.goal || text.split(/[.!\n]/)[0] || text;
  return { ...plan, goal: subject(goal), audience: subject(plan.facts?.audience ||
    (describesBusiness(audience) ? '' : audience) || plan.audience), items };
}

export function discoveryCount(plan: IntakePlan) {
  return new Set(plan.seen.filter((id) => Object.hasOwn(discoveryTopics, id))).size;
}

export function canReview(plan: IntakePlan, saved = false) {
  const facts = plan.facts;
  const complete = plan.goal && plan.audience && plan.items.some(item => item.approved && item.section === 'first')
    && facts?.journey && facts.success && facts.constraints && facts.exceptions
    && (facts.roles || facts.permissions) && (facts.information || facts.bookingFields);
  return saved || Boolean(complete) || discoveryCount(plan) >= requiredDiscoveryTurns;
}

export function localTurn(plan: IntakePlan, answer: string, defer = false): IntakePlan {
  const question = plan.question;
  if (!question || plan.seen.includes(question.id)) return plan;
  const id = question.id as IntakeTopic;
  const value = responseText(answer);
  const facts = { ...plan.facts, ...(!defer && extractIntakeFacts(value)) };
  let next: IntakePlan = appendIntakeMessage({
    ...plan, facts, seen: Object.hasOwn(discoveryTopics, id) ? [...plan.seen, id] : plan.seen,
  }, { question: question.text, answer, questionId: id });
  if (defer) {
    next.items = putItem(next.items, { id: `deferred-${id}`, section: 'open', text: question.text, approved: false, topic: id });
  } else if (id === 'idea' || id === 'goal') {
    next = readIdea(value, next);
  } else if (id === 'audience') {
    next.audience = value;
  } else if (id === 'feature' || id === 'visitor' || question.id === 'refine') {
    const feature = id === 'visitor' && value === 'Contact me' ? 'Make it easy for visitors to contact me' : value;
    next.items = putItem(next.items, { id: question.id === 'refine' ? `first-${itemKey(feature).replace(/ /g, '-').slice(0, 70)}` : id, text: feature, section: 'first', approved: true });
  } else if (id === 'future') {
    if (!/^(?:none|nothing|no future)(?:[.!]|$)/i.test(value)) next.items = listItems(value, 'later').reduce(putItem, next.items);
  } else {
    next.facts = { ...facts, [id]: value };
    if (id === 'team' && !facts.problem) next.facts.problem = value;
  }
  if (!defer && id !== 'idea' && id !== 'goal') {
    const { explicitScope, later } = scopedStatements(value);
    next.items = [...listItems(explicitScope || '', 'first'), ...listItems(later || '', 'later')].reduce(putItem, next.items);
  }
  if (!defer && (id === 'booking' || (facts.booking && classBooking(next.goal))) && !next.bookingMethod) {
    const method = id === 'booking' ? value : facts.booking || '';
    const preview = previewFor(method);
    next.bookingMethod = method;
    if (!next.items.some((item) => item.id === 'booking-method')) {
      next.items = putItem(next.items, { id: 'booking-method', text: preview ? bookingOptions[preview] : `Keep ${method} for requests`, section: 'first', approved: false, source: 'tavo', preview });
    }
  }
  const nextQuestion = canReview(next) ? null : nextIntakeQuestion(next);
  return { ...next, question: nextQuestion, stage: nextQuestion ? 'chat' : 'review' };
}

export function editPlanItem(plan: IntakePlan, item: PlanItem, text: string, section = item.section): IntakePlan {
  if (item.id === 'goal') return { ...plan, goal: subject(text), facts: { ...plan.facts, goal: subject(text) } };
  if (item.id === 'audience') return { ...plan, audience: subject(text), facts: { ...plan.facts, audience: subject(text) } };
  if (!item.topic || ['feature', 'visitor', 'future'].includes(item.topic)) return reviseItem(plan, item, text, section);
  if (item.id.startsWith('fact-')) return { ...plan, facts: { ...plan.facts, [item.topic]: subject(text) } };
  if (item.section === 'open' && section !== 'open') return {
    ...plan, items: plan.items.filter((candidate) => candidate.id !== item.id),
    ...(item.topic === 'idea' || item.topic === 'goal' ? { goal: subject(text) }
      : item.topic === 'audience' ? { audience: subject(text) }
      : { facts: { ...plan.facts, [item.topic]: subject(text) } }),
  };
  return reviseItem(plan, item, text, section);
}

export function approveItem(plan: IntakePlan, id: string) {
  return { ...plan, items: plan.items.map((item) => item.id === id ? { ...item, approved: true, section: item.section === 'open' ? 'first' as const : item.section } : item) };
}

export function reviseItem(plan: IntakePlan, item: PlanItem, text: string, section = item.section) {
  const preview = item.id === 'booking-method' ? previewFor(text) : undefined;
  const value = /^WhatsApp$|^Online calendar$|^Calendar$|^Form$/i.test(text.trim()) && preview ? bookingOptions[preview] : subject(text);
  return { ...plan, items: putItem(plan.items, { ...item, text: value, section, preview, approved: section !== 'open' }) };
}

export function alternateItem(item: PlanItem, message: string): PlanItem | null {
  const preview = previewFor(message);
  if (item.id === 'booking-method') {
    if (/\binstant book/i.test(message)) {
      const exclusive = /one (customer|person|student|booking) per (time )?slot/i.test(message);
      return { ...item, text: exclusive ? 'Confirm bookings instantly, with one customer per slot' : 'Confirm bookings instantly', preview: 'calendar', approved: false };
    }
    const choice = preview || (item.preview === 'whatsapp' ? 'calendar' : 'whatsapp');
    return { ...item, text: bookingOptions[choice], preview: choice, approved: false };
  }
  const replacement = message.match(/(?:instead|change to|replace (?:it |this )?with|use|make (?:it|this))\s+(.+)/i)?.[1];
  if (!replacement || /\?$/.test(replacement)) return null;
  return { ...item, text: responseText(replacement), approved: false };
}

export const sections: Record<PlanSection, string> = { first: 'Build first', later: 'Save for later', open: 'Still to decide' };

export function visibleIntakeFacts(plan: IntakePlan): [IntakeTopic, string][] {
  const facts = plan.facts || {};
  const current = facts.current && itemKey(facts.current);
  return (Object.entries(facts) as [IntakeTopic, string][]).filter(([id, text]) =>
    !['idea', 'goal', 'audience'].includes(id)
    && (id !== 'booking' || !current || !itemKey(text).includes(current)));
}

export function briefSections(plan: IntakePlan) {
  return [
    ...visibleIntakeFacts(plan).map(([id, value]) => ({ title: discoveryTopics[id], items: [value] })),
    { title: 'Agreed features', items: plan.items.filter((item) => item.section === 'first' && item.approved).map((item) => item.text) },
    { title: 'Deferred ideas', items: plan.items.filter((item) => item.section === 'later').map((item) => item.approved ? item.text : `${item.text} (suggested)`) },
    { title: 'Open decisions', items: [...plan.items.filter((item) => item.section === 'open' || !item.approved).map((item) => item.text), ...(plan.question && plan.question.id !== 'idea' ? [plan.question.text] : [])] },
  ].filter((part) => part.items.length);
}

export function briefText(plan: IntakePlan) {
  return ['Project brief', `Goal\n${plan.goal}`, plan.audience && `Audience\n${plan.audience}`, ...briefSections(plan).map(({ title, items }) => `${title}\n${items.map((item) => `• ${item}`).join('\n')}`)].filter(Boolean).join('\n\n');
}

export function draftWithIntake(draft: DiscoveryDraft, plan: IntakePlan): DiscoveryDraft {
  const features = plan.items.filter((item) => item.section === 'first' && item.approved);
  const later = plan.items.filter((item) => item.section === 'later' && item.approved);
  const booking = features.find((item) => item.id === 'booking-method');
  const answers = { ...draft.answers };
  for (const [id, value] of Object.entries(plan.facts || {})) {
    const field = answerFields[id as IntakeTopic];
    if (field) answers[field] = value;
  }
  return {
    ...draft, intake: plan,
    answers: {
      ...answers,
      ...(plan.goal ? { idea: plan.history.find((entry) => entry.questionId === 'idea' && entry.answer !== 'Decide later')?.answer || plan.goal, goal: plan.goal } : {}),
      ...(plan.audience ? { users: plan.audience } : {}),
      features: features.map((item) => item.text.replace(/[,;\n]/g, ' ')).join('\n'),
      future: later.map((item) => item.text.replace(/[,;\n]/g, ' ')).join('\n'),
      ...(booking && !answers.journey ? { journey: booking.text } : {}),
    },
  };
}

const boundedText = (value: unknown, limit = 4000): value is string =>
  typeof value === 'string' && Boolean(value.trim()) && value.length <= limit;
const record = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === 'object' && !Array.isArray(value));
const isQuestion = (value: unknown): value is IntakeQuestion =>
  record(value) && boundedText(value.id, 90) && boundedText(value.text, 280)
  && Array.isArray(value.replies) && value.replies.length <= 4
  && value.replies.every((reply) => boundedText(reply, 85))
  && (value.help === undefined || boundedText(value.help, 450));
const isItem = (value: unknown): value is PlanItem =>
  record(value) && boundedText(value.id, 90) && boundedText(value.text) && typeof value.approved === 'boolean'
  && (value.section === 'first' || value.section === 'later' || value.section === 'open')
  && (value.source === undefined || value.source === 'tavo')
  && (value.topic === undefined || (typeof value.topic === 'string' && Object.hasOwn(discoveryTopics, value.topic)))
  && (value.preview === undefined || value.preview === 'whatsapp' || value.preview === 'calendar' || value.preview === 'form');

export function isIntakePlan(value: unknown): value is IntakePlan {
  return record(value) && typeof value.goal === 'string' && value.goal.length <= 4000
    && typeof value.audience === 'string' && value.audience.length <= 4000
    && Array.isArray(value.items) && value.items.length <= 40 && value.items.every(isItem)
    && Array.isArray(value.history) && value.history.length <= 60
    && value.history.every((entry) => record(entry) && boundedText(entry.question, 4000) && boundedText(entry.answer)
      && (entry.note === undefined || boundedText(entry.note, 600)))
    && (value.question === null || isQuestion(value.question))
    && (value.withoutAI === undefined || typeof value.withoutAI === 'boolean')
    && Array.isArray(value.seen) && value.seen.length <= 60 && value.seen.every((id) => boundedText(id, 90))
    && (value.stage === 'chat' || value.stage === 'review' || value.stage === 'brief' || value.stage === 'tool')
    && (value.facts === undefined || (record(value.facts)
      && Object.entries(value.facts).every(([id, fact]) => Object.hasOwn(discoveryTopics, id) && boundedText(fact))))
    && (value.tool === undefined || isBuildTool(value.tool))
    && (value.reviewed === undefined || typeof value.reviewed === 'boolean')
    && (value.bookingMethod === undefined || boundedText(value.bookingMethod));
}

export interface IntakeSuggestion {
  question: IntakeQuestion | null;
  changes: Array<Pick<PlanItem, 'text' | 'section'>>;
  replacement: string | null;
  note?: string;
  facts?: InterviewFacts;
}

export function validateSuggestion(value: unknown): IntakeSuggestion | null {
  if (!record(value) || !Array.isArray(value.changes) || value.changes.length > 4) return null;
  // AI Logic may serialize absent optional text as null or an empty string.
  const optionalText = (field: unknown) => field === null || (typeof field === 'string' && !field.trim()) ? undefined : field;
  const question = record(value.question) ? { ...value.question, help: optionalText(value.question.help) } : value.question;
  if (question !== null && !isQuestion(question)) return null;
  if (value.replacement !== null && !boundedText(value.replacement, 400)) return null;
  const note = optionalText(value.note);
  if (note !== undefined && !boundedText(note, 450)) return null;
  const changes: IntakeSuggestion['changes'] = [];
  for (const change of value.changes) {
    if (!record(change) || !boundedText(change.text, 240) || (change.section !== 'first' && change.section !== 'later' && change.section !== 'open')) return null;
    changes.push({ text: change.text.trim(), section: change.section });
  }
  const facts = record(value.facts) ? Object.fromEntries(Object.entries(value.facts)
    .filter(([id, text]) => Object.hasOwn(discoveryTopics, id) && boundedText(text, 800))) as InterviewFacts : undefined;
  return {
    facts, changes, replacement: value.replacement, note,
    question: question && {
      ...question, text: question.text.trim(),
      replies: [...new Set(question.replies.map((reply) => reply.trim()))],
    },
  };
}

export function mergeSuggestion(local: IntakePlan, suggestion: IntakeSuggestion, answer = ''): IntakePlan {
  let items = local.items;
  for (const change of suggestion.changes) {
    const key = itemKey(change.text);
    if (items.length >= 40 || !key || items.some((item) => itemKey(item.text) === key)) continue;
    items = putItem(items, { ...change, id: `suggested-${key.replace(/ /g, '-').slice(0, 65)}`, approved: false, source: 'tavo' });
  }
  const facts = { ...local.facts };
  for (const [id, evidence] of Object.entries(suggestion.facts || {})) {
    if (answer.toLowerCase().includes(evidence.toLowerCase()) && !facts[id as IntakeTopic]) facts[id as IntakeTopic] = evidence;
  }
  const updated = {
    ...local, items, facts, audience: local.audience || (facts.audience && !describesBusiness(facts.audience) ? facts.audience : ''),
    goal: local.facts?.goal ? local.goal : facts.goal || local.goal,
  };
  const ready = local.stage === 'chat' && canReview(updated);
  const next = ready ? null : local.stage === 'chat' ? nextIntakeQuestion(updated) : local.question;
  const question = suggestion.question;
  const repeated = question && local.history.some((entry) => itemKey(entry.question) === itemKey(question.text));
  return {
    ...updated,
    stage: ready ? 'review' : updated.stage,
    question: next && !next.replies.length && question && question.id === next.id && !repeated
      ? { ...next, text: question.text, replies: question.replies, help: question.help || next.help }
      : next,
  };
}

export function appendIntakeMessage(plan: IntakePlan, entry: IntakeMessage): IntakePlan {
  return { ...plan, history: [...plan.history.slice(-59), entry] };
}
