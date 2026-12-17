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

export function classBooking(text: string) {
  return /\b(book|booking|schedule|reserve)\b/i.test(text) &&
    /\b(demo class|demo lesson|coaching|classes|class|lesson|tutoring)\b/i.test(text) &&
    !/\b(equipment|equipment rental|lab gear|cameras?|classrooms?|study rooms?)\b/i.test(text);
}

export const interviewHints: Partial<Record<IntakeTopic, [string, string]>> = {
  idea: ['Tell us who it’s for and what they need to do. You can paste a full brief.', 'I’m building … for … so they can …'],
  goal: ['This sets the first outcome in your blueprint.', 'People should be able to …'],
  audience: ['Your answer shapes the screens, language and permissions.', 'The main users are …'],
  problem: ['A concrete pain point helps decide what to build first.', 'Today, people struggle with …'],
  current: ['We’ll use this to see which steps to keep or replace.', 'Right now we use …'],
  journey: ['These actions become the first path to test.', 'First … then … finally …'],
  feature: ['We’ll put this in the first release. You can add other ideas later.', 'The first action should be …'],
  roles: ['This defines who can view and change each record.', 'Only … can …'],
  information: ['Name the fields or tools. Leave out real customer details and passwords.', 'We need to keep …'],
  bookingFields: ['List field names only. Leave out real contact details.', 'To confirm a seat, staff need …'],
  constraints: ['Your limits help narrow the tools and launch scope.', 'Budget, deadline or device requirements …'],
  exceptions: ['This gives you a second test for when the usual path breaks.', 'If that happens, the app should …'],
  success: ['Choose something another person can verify in a test.', 'It’s ready when …'],
  future: ['These ideas stay in your backlog, outside the first build.', 'After launch, we could add …'],
};

export function nextIntakeQuestion(plan: IntakePlan): IntakeQuestion | null {
  if (new Set(plan.seen.filter((id) => Object.hasOwn(discoveryTopics, id))).size >= requiredDiscoveryTurns) return null;
  const all = [plan.goal, plan.facts?.booking, ...plan.history.map((entry) => entry.answer)].join(' ');
  const booking = classBooking(all);
  const equipment = /\b(equipment|lab gear|camera)\b/i.test(all) && /book|reserv/i.test(all);
  const appointment = !booking && !equipment && /\b(salon|appointments?|barber|spa|table reservations?|restaurant bookings?)\b/i.test(all);
  const shop = /\b(online store|shop|checkout|cart)\b/i.test(all);
  const edge = equipment ? 'Two requests overlap for the same equipment. Who decides which one gets approved?'
    : appointment ? 'If two clients choose the same time, how many can be confirmed and who decides?'
    : shop ? 'What should happen if two shoppers order the last item?'
    : /\bportfolio\b/i.test(all) ? 'What should visitors see if they open a link to unpublished work?' : '';
  const portfolio = /\bportfolio\b/i.test(all);
  const team = /internal (tool|app|dashboard)|for (my|our) team|employee tool/i.test(all);
  const focus = equipment ? 'equipment reservations' : appointment ? 'appointments' : shop ? 'orders' : booking ? 'a demo class' : portfolio ? 'your work' : 'the main task';
  const action = plan.items.find(item => item.section === 'first' && item.approved)?.text;
  const target = action && action.length < 110 ? '“' + action + '”' : '';
  const recoveryChoices = equipment ? ['Staff choose one request', 'First approved request wins']
    : appointment ? ['One client per time slot', 'One client per staff member', 'Staff confirm manually']
    : shop ? ['First completed order wins', 'Offer a waitlist']
    : portfolio ? ['Show a private page notice', 'Return to the public gallery'] : [];
  const journeyChoices = equipment ? ['Choose equipment → request a time → staff approve']
    : appointment ? ['Choose a service → pick a time → confirm']
    : shop ? ['Browse → add to cart → check out']
    : portfolio ? ['View work → read case study → contact me'] : [];
  const questions: Array<[IntakeTopic, string, string[]?, string?]> = [
    ...(/\b(?:clinic|salon|restaurant|studio|agency|shop|store)\b/i.test(all) && !booking
      ? [['audience', 'Who will use this site, and who will manage it?', ['Visitors and staff', 'Customers and managers']] as [IntakeTopic, string, string[]]] : []),
    ['booking', 'How do students book with you today?', ['WhatsApp', 'Phone or email', 'Online calendar'], 'With WhatsApp, your team confirms each booking. A calendar lets students choose a time themselves.'],
    ['bookingFields', 'What information does your staff need before they can confirm a seat?', ['Name and contact details', 'Name, class and preferred time']],
    ...(edge ? [['exceptions', edge, recoveryChoices] as [IntakeTopic, string, string[]]] : []),
    ['goal', 'What should someone be able to do with it?'],
    ['visitor', 'What would you like a visitor to do after viewing your work?', ['Contact me', 'Download my résumé', 'Explore more work']],
    ['team', 'Which task takes your team the most time today?'],
    ['audience', 'Who will use it most often?'],
    ['feature', 'What’s the one thing that needs to work on day one?'],
    ['journey', booking ? 'Walk me through what a student should do to request a demo, from start to finish.' : `What steps should someone follow for ${focus}, from start to finish?`, journeyChoices],
    ['success', target ? 'How would you verify the result of ' + target + ' in a quick test?' : 'What could someone do in the first release that would tell you it’s ready?'],
    ['exceptions', booking ? 'What should happen if a class is full or a student cancels?' : target ? 'If someone gets stuck during ' + target + ', how should they recover?' : 'What should happen if someone can’t finish the main task?'],
    ['roles', booking ? 'Who should be allowed to confirm, cancel or change bookings?' : 'Who can manage things, and what can other users do?', ['Everyone has the same access', 'Only staff can make changes']],
    ['information', plan.facts?.bookingFields ? 'Besides those booking details, what else should the project keep or get from another service?' : 'What information should the project collect, keep or get from another service?'],
    ['constraints', 'Are there limits we should plan around, such as a deadline, budget or device?', ['Free tools only', 'Must work on phones']],
    ['problem', booking ? 'What is the hardest part of arranging a demo class today?' : 'What problem should this solve for the people using it?'],
    ['current', plan.bookingMethod ? 'After a booking request arrives, what does your team do before confirming it?' : `How do people handle ${focus} today?`],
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
    if (id === 'roles' && plan.facts?.permissions) return false;
    if (id === 'information' && plan.facts?.bookingFields) return false;
    if (id === 'audience') return !plan.audience;
    if (id === 'feature') return !plan.items.some((item) => item.approved && item.section === 'first');
    return true;
  };
  const next = questions.find(missing);
  return next ? { id: next[0], text: next[1], replies: next[2] || [], help: next[3] || interviewHints[next[0]]?.join(' ') } : null;
}
