import { newDiscovery, type DiscoveryDraft } from './discoveryEngine';

export type PlanSection = 'first' | 'later' | 'open';
export type BookingPreview = 'whatsapp' | 'calendar' | 'form';
export interface PlanItem {
  id: string;
  text: string;
  section: PlanSection;
  approved: boolean;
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
  note?: string;
}
export interface IntakePlan {
  goal: string;
  audience: string;
  items: PlanItem[];
  history: IntakeMessage[];
  question: IntakeQuestion | null;
  seen: string[];
  stage: 'chat' | 'review' | 'brief';
  bookingMethod?: string;
}

export const firstQuestion: IntakeQuestion = {
  id: 'idea',
  text: 'What would you like to build?',
  replies: ['Website', 'App', 'Help me decide'],
};

const bookingQuestion: IntakeQuestion = {
  id: 'booking',
  text: 'How do students book with you today?',
  replies: ['WhatsApp', 'Phone or email', 'Online calendar', 'Help me decide'],
  help: 'With WhatsApp, your team confirms each booking. With a calendar, students can choose an available time themselves.',
};

const visitorQuestion: IntakeQuestion = {
  id: 'visitor',
  text: 'What would you like a visitor to do after viewing your work?',
  replies: ['Contact me', 'Download my résumé', 'Explore more work'],
};

const teamQuestion: IntakeQuestion = {
  id: 'team',
  text: 'Which task takes your team the most time today?',
  replies: [],
};

const goalQuestion: IntakeQuestion = {
  id: 'goal',
  text: 'What should someone be able to do with it?',
  replies: [],
};

const audienceQuestion: IntakeQuestion = {
  id: 'audience',
  text: 'Who will use it most often?',
  replies: [],
};

const firstFeatureQuestion: IntakeQuestion = {
  id: 'feature',
  text: 'What’s the one thing that needs to work on day one?',
  replies: [],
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

export function startIntake(draft: DiscoveryDraft = newDiscovery()): IntakePlan {
  if (draft.intake) return draft.intake;
  const { idea, goal, users, features, future, journey } = draft.answers;
  const items = [
    ...listItems(features || '', 'first'),
    ...listItems(future || '', 'later'),
  ];
  if (journey && !features) items.push({ id: 'main-flow', text: journey, approved: true, section: 'first' });
  const plan: IntakePlan = {
    goal: goal || idea || '', audience: users || '', items, history: idea ? [{ question: firstQuestion.text, answer: idea }] : [],
    seen: [], question: firstQuestion, stage: 'chat',
  };
  return idea ? { ...plan, question: chooseQuestion(plan, idea), stage: items.length ? 'review' : 'chat' } : plan;
}

const isBooking = (text: string) => /\b(book|booking|schedule|reserve)\b/i.test(text) && /\b(demo|class|lesson|coaching|students)\b/i.test(text);
const isPortfolio = (text: string) => /\bportfolio\b/i.test(text);
const isInternal = (text: string) => /internal (tool|app|dashboard)|for (my|our) team|employee tool/i.test(text);
const isDetailed = (plan: IntakePlan) => Boolean(plan.audience && plan.items.some((item) => item.approved && item.section === 'first'));
const canAsk = (plan: IntakePlan, id: string) => !plan.seen.includes(id) && plan.seen.length < 5;

function chooseQuestion(plan: IntakePlan, idea: string) {
  const all = `${idea} ${plan.goal} ${plan.items.map((item) => item.text).join(' ')}`;
  if (isBooking(all) && !plan.bookingMethod && !/\b(whatsapp|online calendar|instant booking|booking form)\b/i.test(all) && canAsk(plan, 'booking')) return bookingQuestion;
  if (isDetailed(plan)) return null;
  if (isPortfolio(all) && canAsk(plan, 'visitor') && !/\b(contact|hire|ré[sz]umé|resume|email)\b/i.test(all)) return visitorQuestion;
  if (isInternal(all) && canAsk(plan, 'team') && !plan.items.some((item) => item.approved)) return teamQuestion;
  if (/^(?:(?:a |an )?(?:website|app|site|tool)|help me decide)$/i.test(plan.goal) && canAsk(plan, 'goal')) return goalQuestion;
  if (!plan.items.some((item) => item.approved && item.section === 'first') && canAsk(plan, 'feature')) return firstFeatureQuestion;
  if (!plan.audience && !isPortfolio(all) && canAsk(plan, 'audience')) return audienceQuestion;
  return null;
}

function previewFor(text: string): BookingPreview | undefined {
  if (/\bwhats\s*app\b/i.test(text)) return 'whatsapp';
  if (/instant book|calendar|online (booking|schedule)|self.serve|choose.*time/i.test(text)) return 'calendar';
  if (/form/i.test(text)) return 'form';
}

const responseText = (text: string) => text.trim().replace(/^[.\s]+|[.\s]+$/g, '');

function readIdea(text: string, plan: IntakePlan): IntakePlan {
  const audience = text.match(/\b(?:audience\s*(?::|is)\s*|(?:website|site|app|tool|portal|dashboard|platform)\s+for\s+)([^;,.\n]+?)(?=\s+(?:to|who|with|that)\s|[;,.\n]|$)/i)?.[1]
    || text.match(/\b(?:want|help|let) ([\w -]{2,60}?) (?:to |)(?:book|browse|track|manage|find|see)\b/i)?.[1]
    || (/\bstudents\b/i.test(text) ? 'Students' : '');
  const explicitScope = text.match(/\b(?:(?:must.have|agreed|core) features?\s*:|features?\s*:|(?:should |must )?include\b)\s*(.+?)(?=\s*(?:[.!\n]|;\s*(?:later|phase)|\b(?:save for later|defer)\b|\blater\b|$))/i)?.[1];
  const actions = text.match(/\b(?:website|site|app|tool|portal|dashboard|platform)\s+for\s+[^.;]+?\s+to\s+([^.;\n]+)/i)?.[1];
  const description = text.match(/\b(?:with|needs)\s+([^.;\n]+)/i)?.[1];
  const first = explicitScope || actions || description;
  const later = text.match(/\b(?:save for later|later|phase two|defer)\s*[:,-]?\s+([^.!\n]+)/i)?.[1];
  let items = [...listItems(first || '', 'first'), ...listItems(later || '', 'later')]
    .reduce(putItem, plan.items);
  if (/\binstant book/i.test(text)) {
    const exclusive = /one (?:customer|student|person|booking)(?: allowed)? (?:per|for each) (?:time )?slot|only one booking/i.test(text);
    items = items.filter((item) => !/instant book|one .* per slot/i.test(item.text));
    items = putItem(items, { id: 'booking-method', text: exclusive ? 'Confirm bookings instantly, with one customer per slot' : 'Confirm bookings instantly', section: 'first', approved: true, preview: 'calendar' });
  }
  if (isBooking(text) && !/\binstant book/i.test(text)) items = putItem(items, { id: 'demo', text: 'Let students request a demo class', section: 'first', approved: true });
  return { ...plan, goal: subject(text), audience: subject(audience || plan.audience), items };
}

export function localTurn(plan: IntakePlan, answer: string): IntakePlan {
  const question = plan.question;
  if (!question) return plan;
  const value = responseText(answer);
  let next: IntakePlan = { ...plan, seen: [...new Set([...plan.seen, question.id])], history: [...plan.history.slice(-59), { question: question.text, answer }] };
  if (question.id === 'idea' || question.id === 'goal') {
    next = readIdea(value, next);
  } else if (question.id === 'booking') {
    const preview = previewFor(value);
    const suggestion: PlanItem = preview
      ? { id: 'booking-method', text: bookingOptions[preview], section: 'first', approved: false, preview }
      : { id: 'booking-method', text: `Keep ${value} for demo class requests`, section: 'first', approved: false };
    next = { ...next, bookingMethod: value, items: putItem(next.items, suggestion) };
  } else if (question.id === 'audience') {
    next = { ...next, audience: value };
  } else {
    const text = question.id === 'visitor' && value === 'Contact me' ? 'Make it easy for visitors to contact me' : value;
    next = { ...next, items: putItem(next.items, { id: question.id === 'refine' ? `first-${itemKey(text).replace(/ /g, '-').slice(0, 70)}` : question.id, text, section: 'first', approved: true }) };
  }
  const nextQuestion = chooseQuestion(next, next.history[0]?.answer || '');
  return { ...next, question: nextQuestion, stage: nextQuestion ? 'chat' : 'review' };
}

export const canReview = (plan: IntakePlan) => Boolean(plan.goal && plan.items.length);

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

export function briefSections(plan: IntakePlan) {
  return [
    { title: 'Agreed features', items: plan.items.filter((item) => item.section === 'first' && item.approved).map((item) => item.text) },
    { title: 'Deferred ideas', items: plan.items.filter((item) => item.section === 'later').map((item) => item.approved ? item.text : `${item.text} (suggested)`) },
    { title: 'Open decisions', items: [...plan.items.filter((item) => item.section === 'open' || (item.section === 'first' && !item.approved)).map((item) => item.text), ...(plan.question && plan.question.id !== 'idea' ? [plan.question.text] : [])] },
  ].filter((part) => part.items.length);
}

export function briefText(plan: IntakePlan) {
  return ['Project brief', `Goal\n${plan.goal}`, plan.audience && `Audience\n${plan.audience}`, ...briefSections(plan).map(({ title, items }) => `${title}\n${items.map((item) => `• ${item}`).join('\n')}`)].filter(Boolean).join('\n\n');
}

export function draftWithIntake(draft: DiscoveryDraft, plan: IntakePlan): DiscoveryDraft {
  const features = plan.items.filter((item) => item.section === 'first' && item.approved);
  const later = plan.items.filter((item) => item.section === 'later' && item.approved);
  const booking = features.find((item) => item.id === 'booking-method');
  return {
    ...draft, intake: plan,
    answers: {
      ...draft.answers,
      ...(plan.goal ? { idea: plan.goal, goal: plan.goal } : {}),
      ...(plan.audience ? { users: plan.audience } : {}),
      features: features.map((item) => item.text.replace(/[,;\n]/g, ' ')).join('\n'),
      future: later.map((item) => item.text.replace(/[,;\n]/g, ' ')).join('\n'),
      ...(booking ? { journey: booking.text } : {}),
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
  && (value.preview === undefined || value.preview === 'whatsapp' || value.preview === 'calendar' || value.preview === 'form');

export function isIntakePlan(value: unknown): value is IntakePlan {
  return record(value) && typeof value.goal === 'string' && value.goal.length <= 4000
    && typeof value.audience === 'string' && value.audience.length <= 4000
    && Array.isArray(value.items) && value.items.length <= 40 && value.items.every(isItem)
    && Array.isArray(value.history) && value.history.length <= 60
    && value.history.every((entry) => record(entry) && boundedText(entry.question, 4000) && boundedText(entry.answer)
      && (entry.note === undefined || boundedText(entry.note, 600)))
    && (value.question === null || isQuestion(value.question))
    && Array.isArray(value.seen) && value.seen.length <= 60 && value.seen.every((id) => boundedText(id, 90))
    && (value.stage === 'chat' || value.stage === 'review' || value.stage === 'brief')
    && (value.bookingMethod === undefined || boundedText(value.bookingMethod));
}

export interface IntakeSuggestion {
  question: IntakeQuestion | null;
  changes: Array<Pick<PlanItem, 'text' | 'section'>>;
  replacement: string | null;
  note?: string;
}

export function validateSuggestion(value: unknown): IntakeSuggestion | null {
  if (!record(value) || !Array.isArray(value.changes) || value.changes.length > 4) return null;
  if (value.question !== null && !isQuestion(value.question)) return null;
  if (value.replacement !== null && !boundedText(value.replacement, 400)) return null;
  if (value.note !== undefined && !boundedText(value.note, 450)) return null;
  const changes: IntakeSuggestion['changes'] = [];
  for (const change of value.changes) {
    if (!record(change) || !boundedText(change.text, 240) || (change.section !== 'first' && change.section !== 'later' && change.section !== 'open')) return null;
    changes.push({ text: change.text.trim(), section: change.section });
  }
  const question = value.question;
  return {
    changes, replacement: value.replacement, note: value.note,
    question: question && {
      ...question, text: question.text.trim(),
      replies: [...new Set(question.replies.map((reply) => reply.trim()))],
    },
  };
}

export function mergeSuggestion(local: IntakePlan, suggestion: IntakeSuggestion): IntakePlan {
  let items = local.items;
  for (const change of suggestion.changes) {
    const key = itemKey(change.text);
    if (items.length >= 40 || !key || items.some((item) => itemKey(item.text) === key)) continue;
    items = putItem(items, { ...change, id: `suggested-${key.replace(/ /g, '-').slice(0, 65)}`, approved: false });
  }
  const question = suggestion.question;
  const prescribed = local.question && ['booking', 'visitor', 'team'].includes(local.question.id);
  const repeated = question && (local.seen.includes(question.id) || local.history.some((entry) => itemKey(entry.question) === itemKey(question.text)));
  const next = !local.question || prescribed || !question || repeated || question.id !== local.question.id ? local.question : question;
  return { ...local, items, question: next };
}

export function appendIntakeMessage(plan: IntakePlan, entry: IntakeMessage): IntakePlan {
  return { ...plan, history: [...plan.history.slice(-59), entry] };
}
