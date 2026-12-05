import type { IntakePlan, IntakeQuestion } from './projectIntake';
import type { QuestionId } from './discoveryEngine';

export const requiredDiscoveryTurns = 10;

export const discoveryTopics = {
  idea: 'Project idea', problem: 'Problem to solve', audience: 'Intended users', goal: 'Desired outcome',
  booking: 'Current booking process', current: 'Current workflow', journey: 'Main user journey',
  bookingFields: 'Booking information', feature: 'Launch priorities', roles: 'Roles and permissions',
  information: 'Information and integrations', constraints: 'Constraints', exceptions: 'Exceptions',
  success: 'First release success', future: 'Future features', permissions: 'Access boundaries',
  notification: 'Status updates', recovery: 'Recovery', mobile: 'Devices and accessibility',
  handoff: 'Handoff', privacy: 'Data retention', launchCheck: 'Launch checks', feedback: 'Feedback',
  visitor: 'Next action for visitors', team: 'Time-consuming work',
  repeatVisit: 'Returning users', ownership: 'Project ownership', sample: 'Launch content',
  import: 'Existing records', support: 'Customer support',
} as const;

export type IntakeTopic = keyof typeof discoveryTopics;
export type InterviewFacts = Partial<Record<IntakeTopic, string>>;

export const answerFields: Partial<Record<IntakeTopic, QuestionId>> = {
  problem: 'reason', current: 'workflow', journey: 'journey', roles: 'roles', permissions: 'permissions',
  information: 'data', bookingFields: 'data', constraints: 'constraints', exceptions: 'security',
  success: 'success', notification: 'notifications', mobile: 'platform',
};

const labels: Partial<Record<IntakeTopic, RegExp>> = {
  problem: /(?:problem|pain point)\s*(?::|is)\s*([^.!\n]+)/i,
  audience: /(?:audience|users)\s*(?::|are)\s*([^.!\n]+)/i,
  goal: /(?:goal|desired outcome)\s*(?::|is)\s*([^.!\n]+)/i,
  current: /(?:currently|today|right now|current (?:process|workflow)\s*:)[ ,]+([^.!\n]+)/i,
  journey: /(?:main (?:flow|workflow|journey)|user journey|journey)\s*(?::|is)\s*([^.!\n]+)/i,
  roles: /(?:roles|user roles)\s*:\s*([^.!\n]+)/i,
  permissions: /(?:permissions|business rules)\s*:\s*([^.!\n]+)/i,
  information: /(?:data|information|integrations|fields)\s*:\s*([^.!\n]+)/i,
  bookingFields: /(?:booking|request) (?:details|fields)\s*:\s*([^.!\n]+)/i,
  constraints: /(?:constraints?|limits?)\s*:\s*([^.!\n]+)|\b(no (?:payments|accounts|budget)|(?:launch|ready) (?:by|in) [^.!\n]+)/i,
  exceptions: /(?:exceptions?|edge cases?)\s*:\s*([^.!\n]+)/i,
  success: /(?:success means|success criteria\s*:|done when)\s*([^.!\n]+)/i,
};

export function extractIntakeFacts(text: string): InterviewFacts {
  const facts: InterviewFacts = {};
  for (const [id, pattern] of Object.entries(labels)) {
    const result = text.match(pattern);
    const value = (result?.[1] || result?.[2])?.trim();
    if (value) facts[id as IntakeTopic] = value;
  }
  const currentBooking = text.match(/[^.!\n]*(?:whats\s*app|online calendar|phone or email|booking form)[^.!\n]*/i)?.[0]?.trim();
  if (currentBooking && /\b(?:currently|today|already|at the moment|right now|(?:staff|team|we) (?:use|confirm|take|handle|accept))\b/i.test(currentBooking)) {
    facts.booking = currentBooking;
    facts.current ||= currentBooking;
  }
  if (!facts.permissions) {
    const rule = text.match(/\b(?:only (?:staff|admins?|owners?|managers?) (?:can|may)|(?:staff|admins?|owners?|managers?) (?:must|can) approve)[^.!\n]*/i)?.[0];
    if (rule) facts.permissions = rule;
  }
  const sequence = text.split(/[.!\n]+/).find((part) => /\b(?:first|starts? by)\b.+\bthen\b|→|->/i.test(part));
  if (sequence && !facts.journey) facts.journey = sequence.trim();
  return facts;
}

export function nextIntakeQuestion(plan: IntakePlan): IntakeQuestion | null {
  if (new Set(plan.seen.filter((id) => Object.hasOwn(discoveryTopics, id))).size >= requiredDiscoveryTurns) return null;
  const all = [plan.goal, plan.facts?.booking, ...plan.history.map((entry) => entry.answer)].join(' ');
  const booking = /\b(book|booking|schedule|reserve)\b/i.test(all) && /\b(demo|class|lesson|coaching|students)\b/i.test(all);
  const portfolio = /\bportfolio\b/i.test(all);
  const team = /internal (tool|app|dashboard)|for (my|our) team|employee tool/i.test(all);
  const focus = booking ? 'a demo class' : portfolio ? 'your work' : 'the main task';
  const questions: Array<[IntakeTopic, string, string[]?, string?]> = [
    ['booking', 'How do students book with you today?', ['WhatsApp', 'Phone or email', 'Online calendar'], 'With WhatsApp, your team confirms each booking. A calendar lets students choose a time themselves.'],
    ['bookingFields', 'What information does your staff need before they can confirm a seat?', ['Name and contact details', 'Name, class and preferred time']],
    ['goal', 'What should someone be able to do with it?'],
    ['visitor', 'What would you like a visitor to do after viewing your work?', ['Contact me', 'Download my résumé', 'Explore more work']],
    ['team', 'Which task takes your team the most time today?'],
    ['audience', 'Who will use it most often?'],
    ['problem', booking ? 'What is the hardest part of arranging a demo class today?' : 'What problem should this solve for the people using it?'],
    ['current', plan.bookingMethod ? 'After a booking request arrives, what does your team do before confirming it?' : `How do people handle ${focus} today?`],
    ['journey', booking ? 'Walk me through what a student should do to request a demo, from start to finish.' : `What should someone do first when they arrive to work on ${focus}, and what comes next?`],
    ['feature', 'What’s the one thing that needs to work on day one?'],
    ['roles', booking ? 'Who should be allowed to confirm, cancel or change bookings?' : 'Who can manage things, and what can other users do?', ['One type of user', 'Different permissions']],
    ['information', plan.facts?.bookingFields ? 'Besides those booking details, what else should the project keep or get from another service?' : 'What information should the project collect, keep or get from another service?'],
    ['constraints', 'Are there limits we should plan around, such as a deadline, budget or device?'],
    ['exceptions', booking ? 'What should happen if a class is full or a student cancels?' : 'What should happen if someone can’t finish the main task?'],
    ['success', 'What could someone do in the first release that would tell you it’s ready?'],
    ['future', 'What can wait until after launch?'],
    ['permissions', 'Is there any information that should be visible only to certain people?'],
    ['notification', 'When should people get an update, if any?'],
    ['recovery', 'If someone makes a mistake, what should they be able to undo or correct?'],
    ['mobile', 'Where will people use it most, and what should work well on that device?'],
    ['handoff', 'At what point does one person need to pass work to someone else?'],
    ['privacy', 'How long should the information be kept, and who can remove it?'],
    ['launchCheck', 'Who could try the first release before launch, and what would you ask them to check?'],
    ['feedback', 'How should people tell you when something is confusing or missing?'],
    ['repeatVisit', 'When someone comes back a week later, what should be waiting for them?'],
    ['ownership', 'Who will keep the project up to date after launch?'],
    ['sample', 'What content or example should people see on their very first visit?'],
    ['import', 'Is there anything from your current process you want to bring into the new project?'],
    ['support', 'If someone needs help outside the project, who should they contact?'],
  ];
  const missing = ([id]: typeof questions[number]) => {
    if (plan.seen.includes(id) || plan.facts?.[id]) return false;
    if (id === 'booking') return Boolean(booking && !plan.bookingMethod && !/instant book|booking form|self.serve calendar/i.test(all));
    if (id === 'bookingFields') return Boolean(booking && plan.bookingMethod && !plan.facts?.information);
    if (id === 'goal') return /^(?:(?:a |an )?(?:website|app|site|tool)|help me decide)$/i.test(plan.goal);
    if (id === 'visitor') return portfolio && !/contact|hire|résumé|resume/i.test(all);
    if (id === 'team') return team && !plan.facts?.problem;
    if (id === 'audience') return !plan.audience;
    if (id === 'feature') return !plan.items.some((item) => item.approved && item.section === 'first');
    return true;
  };
  const next = questions.find(missing);
  return next ? { id: next[0], text: next[1], replies: next[2] || [], help: next[3] } : null;
}
