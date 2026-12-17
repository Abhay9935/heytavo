import type { ApiEndpoint, DbTable, Project } from '../types/blueprint';
import type { BuildTask, PageSpecification, ProductPlan } from '../types/projectRequirements';
import type { ImplementationArea } from './implementationGuide';
import { currentMilestone, milestoneBrief } from './projectJourney';
import { planningBlueprint } from './productPlan';

export type PromptArea = ImplementationArea | 'architecture' | 'coding' | 'debug' | 'setup';
type Focus = { page: PageSpecification } | { endpoint: ApiEndpoint } | { table: DbTable };
type Options = {
  goal?: string;
  focus?: Focus;
  tool: string;
  files?: string[];
  constraints?: string;
  format?: string;
  checks?: string[];
  scope?: boolean;
};

const lines = (items: (string | false | undefined)[]) => [...new Set(items.filter(Boolean))].join('\n');
const section = (name: string, items: (string | false | undefined)[]) => {
  const body = lines(items);
  return body ? name + '\n' + body : '';
};
const clipped = (text?: string, length = 300) =>
  text && text.length > length ? text.slice(0, length) + '…' : text || '';

function route(page: PageSpecification) {
  const actions = page.buttons.map(button => /^Show the confirmed .* result/i.test(button.result)
    ? button.label : `${button.label} → ${button.result || button.action}`);
  return lines([
    `${page.route} · ${page.name} · ${page.role} · ${page.authRequired ? 'sign-in required' : 'public'}`,
    page.purpose,
    page.components.length > 0 && 'Components — ' + page.components.join(', '),
    page.fields.length > 0 && 'Inputs — ' + page.fields.join(', '),
    actions.length > 0 && 'Actions — ' + actions.join(' · '),
  ]);
}

function operation(endpoint: ApiEndpoint, detailed: boolean) {
  return lines([
    `${endpoint.method} ${endpoint.path} · ${endpoint.authRequired ? 'requires identity' : 'public'} · ${endpoint.summary}`,
    'Input — ' + clipped(endpoint.requestPayload || 'No body specified', 500),
    'Success — ' + clipped(endpoint.responsePayload || 'Confirm the response with the caller', 500),
    detailed && endpoint.commonErrors?.length > 0 && 'Errors — ' + endpoint.commonErrors.join(', '),
  ]);
}

function schema(table: DbTable) {
  const fields = table.fields.map(field => [
    field.name, field.type, field.isPrimary && 'primary key', field.isForeign && 'reference', field.isNullable && 'optional',
  ].filter(Boolean).join(' '));
  return `${table.name} (${fields.join(', ')})`;
}

const scopes: Record<PromptArea, [string, string, string]> = {
  frontend: ['frontend engineer',
    'Trace the main action from input through validation and state updates to visible feedback. Separate view state from fetched data. Reuse the design system, handle loading, empty, success and failure states, and keep input on retry. Prevent stale responses or double taps from changing the result.',
    'Demonstrate keyboard navigation, visible focus and legible errors at 390px and desktop widths. Simulate a failed load and retry. Assert the final displayed state.'],
  backend: ['backend engineer',
    'Trace caller → validation → authorization → domain operation → response. Define accepted fields, types, limits and status codes. Derive protected values from trusted state. Make paginated reads deterministic and repeated writes safe. Keep errors stable and logs free of private payloads.',
    'Show an example request and response with synthetic values. Test malformed input, access restrictions, duplicate writes and timeouts where applicable. Prove failed requests leave stored data unchanged.'],
  database: ['data engineer',
    'Start from the required reads and writes. Map each to a record key, allowed actor, validation rule and index. Explain the invariant each constraint protects. Plan a reversible rollout that preserves existing records.',
    'Test required fields, duplicates, concurrent updates and read-after-write with isolated fixtures. Verify queries use the intended indexes and demonstrate recovery without modifying production data.'],
  uiux: ['product designer',
    'Describe visual hierarchy, content order, spacing, typography and reusable component variants. Show the first action and its feedback in a mobile and desktop frame. Use realistic, concise labels and a clear recovery path.',
    'Walk through a first visit and a failed action. Check contrast, focus order, touch targets and long labels. Deliver annotated frames and interaction notes.'],
  architecture: ['software architect',
    'Map one user action across components, service boundaries and data ownership. Compare the simplest design with one alternative against the approved budget and stack. Define what stays out of scope.',
    'Give a dependency order, a failure path and a check at each boundary. Identify the first independently demonstrable milestone.'],
  coding: ['software engineer',
    'Trace the current behavior to its source. Implement one small end-to-end change, reusing existing APIs and components. Explain any interface change and keep unrelated behavior intact.',
    'Give a before-and-after example, a regression test that distinguishes the two and an observable check of the user journey.'],
  setup: ['build engineer',
    'Identify runtime versions, entry points, configuration names and package manager from repository evidence. Set up the smallest runnable application and document repeatable commands.',
    'Verify a clean install, development startup, type check and production build. Open the first route and check for runtime errors.'],
  debug: ['debugging engineer',
    'Separate observed evidence from hypotheses. Ask for a sanitized reproduction and expected result if missing. Trace the first mismatch, isolate its cause with a small test, then propose the narrowest fix.',
    'Show how the reproduction fails before the fix and succeeds after it. Check a nearby unaffected path and explain how to revert.'],
  authentication: ['identity engineer',
    'Trace sign-in, session restoration, route protection, account switching and sign-out. Enforce resource permissions independently of navigation guards.',
    'Test a signed-out visitor, an expired session and two accounts. Assert that switching identities clears private state and that public routes still work.'],
  integrations: ['integration engineer',
    'Map each caller to its operation and validated response. Set timeouts, retry only safe operations and isolate provider-specific errors. Keep credentials on the server.',
    'Test success, malformed responses, unavailable dependencies and replayed events with controlled fixtures. Prove recovery cannot duplicate side effects.'],
  ai: ['AI application engineer',
    'Define allowed context, output schema, token limits and consent. Treat model output as untrusted. Validate every field before use and preserve drafts on provider failure.',
    'Use a representative example, an ambiguous request and unavailable or over-quota responses. Specify a measurable quality check and an honest fallback.'],
  testing: ['test engineer',
    'Prioritize the highest-impact workflow. Define fixtures, preconditions and assertions at the unit, integration and end-to-end levels. Keep tests deterministic and isolate external providers.',
    'List the exact actions and observable results for a successful attempt, an invalid input and a recoverable failure. Show commands and distinguish executed checks from planned ones.'],
  security: ['application security reviewer',
    'Review authorization, validation and secret handling in the supplied code. Map sensitive data to its allowed readers and writers. Prioritize concrete issues by impact and point to the relevant evidence.',
    'Provide a minimal remediation and a defensive regression check for each confirmed issue. Separate observations from items needing more evidence.'],
  deployment: ['release engineer',
    'Prepare a release plan covering build artifacts, runtime compatibility, browser and server configuration names, environment boundaries and rollback. Keep production unchanged.',
    'Give a staging smoke test, expected response, failure signals and rollback trigger. Include a post-rollback data compatibility check.'],
};

// Keep this projection read-only so earlier projects get the new briefs without
// replacing saved edits or duplicating the entire blueprint in every prompt.
export function projectPrompt(project: Project, plan: ProductPlan, area: PromptArea, options: Options) {
  const r = plan.requirements;
  const { backend, database } = planningBlueprint(project);
  const { focus, tool } = options;
  const selected = (category: string) => plan.decisions.find(item => item.category === category)?.selected;
  const [role, approach, proof] = scopes[area];
  const page = focus && 'page' in focus ? focus.page : plan.pages.find(p => p.route !== '/login') || plan.pages[0];
  const endpoint = focus && 'endpoint' in focus ? focus.endpoint : undefined;
  const table = focus && 'table' in focus ? focus.table : undefined;
  const action = page?.buttons[0];
  const data = r.dataRequirements.length > 0;
  const hasBackend = !!selected('backend');
  const identity = r.authentication.required;
  const scope: Partial<Record<PromptArea, boolean>> = {
    database: data, backend: hasBackend, authentication: identity, ai: !!r.aiRequirements.length,
    integrations: hasBackend || r.uploads.enabled || r.payments.online || r.notifications.enabled,
  };
  const inScope = options.scope ?? scope[area] ?? true;
  const permissions = new Map<string, string[]>();
  for (const user of r.userRoles) {
    const rule = user.permissions.join(', ');
    permissions.set(rule, [...(permissions.get(rule) || []), user.name]);
  }
  const constraints = [...r.technicalConstraints, options.constraints || ""].filter(Boolean);
  if (!constraints.some(item => /free tier/i.test(item))) constraints.unshift(r.budget);
  const context = lines([
    `Project — ${project.title}`,
    r.idea !== r.primaryGoal && r.idea,
    'Outcome — ' + r.primaryGoal,
    'Audience — ' + r.targetUsers.join(', '),
    'Release scope — ' + r.mustHaveFeatures.map(f => f.name).join(', '),
    r.futureFeatures.length > 0 && 'Deferred — ' + r.futureFeatures.map(f => f.name).join(', '),
    r.coreUserJourney.length > 0 && 'Journey — ' + r.coreUserJourney.map(step => step.label).join(' → '),
    ...Array.from(permissions, ([rule, roles]) => roles.join(', ') + (rule ? ' — ' + rule : '')),
    'Constraints — ' + [r.platform.kind, ...constraints].join(' · '),
  ]);
  const stack = 'SELECTED STACK\n' + plan.decisions
    .filter(d => !['management', 'coding'].includes(d.category))
    .map(d => d.selected.name).join(' · ');
  if (!inScope) return [
    `Review why ${area} is outside the approved release for ${project.title}.`, context, stack,
    options.scope === undefined && options.goal && 'Evaluate this request as a proposed change — ' + options.goal,
    'Keep the release within its current scope. Explain how the main workflow works without this capability, how to verify that, and which new requirement would justify revisiting it. Do not add infrastructure or change code.',
  ].filter(Boolean).join('\n\n');

  const ui = area === 'frontend' || area === 'uiux';
  const api = area === 'backend' || area === 'integrations';
  const db = area === 'database';
  const engine = selected('database')?.id;
  const routes = plan.pages.map(p => p.route).join(', ');
  const tables = table ? [table] : database.tables;
  const operations = endpoint ? [endpoint] : backend.endpoints;
  const reading = endpoint?.method === 'GET';
  const relevantOps = table ? backend.endpoints.filter(e => e.path.split('/').includes(table.name))
    : focus && ui && r.domain === 'booking' ? backend.endpoints.filter(e =>
      e.method === 'GET' && ['/api/reservations', '/api/resources'].includes(e.path) ||
      page?.route === '/availability' && e.method === 'POST' && e.path === '/api/reservations' ||
      page?.route === '/approvals' && e.method === 'PATCH' && e.path === '/api/reservations/:id')
    : backend.endpoints;
  const entity = table || (endpoint ? tables.find(t => endpoint.path.split('/').includes(t.name)) : undefined);
  const mutable = entity?.fields.find(field => !field.isPrimary && !field.isForeign && !/(_id|_at)$/.test(field.name));
  const selectedFields = entity?.fields.filter(f => !f.isNullable && !f.isPrimary && !f.isForeign) || [];
  const firstField = selectedFields.find(field => !/(_id|_at)$/.test(field.name));
  const operationScope = [r.idea, r.primaryGoal, ...r.mustHaveFeatures.map(f => f.name)].join(' ');
  const capacityCase = r.domain === 'booking' || /book(ing)?|reserv(e|ation)|appointment/i.test(operationScope) && /slot|reserv|equipment|availability|appointment/i.test(operationScope);
  const orderCase = /checkout|place (an )?order|inventory/i.test(operationScope);
  const relevantEntity = entity?.name || endpoint?.path || '';
  const relevantPage = focus && 'page' in focus ? [page?.name, page?.purpose, ...page.buttons.map(b => b.label)].join(' ') : '';
  const reservation = r.domain === 'booking' && (!relevantEntity || /reservations/.test(relevantEntity));
  const scenario = reservation && endpoint?.method === 'POST' && endpoint.summary.includes('pending request')
    ? 'Request resource EQ-07 from 10:00 to 11:00 UTC. Return a pending request. Retry with the same request ID and verify only one request exists. Reject an end before the start and any client-supplied approval, with zero writes.'
    : reservation && endpoint?.method !== 'DELETE'
    ? 'For resource EQ-07, race two simultaneous reservations for 10:00–11:00 and 10:30–11:30 UTC on the same day. Check availability and commit the decision atomically. Only one can be confirmed. The loser gets a conflict. A new slot starting at 11:00 after a 10:00–11:00 booking must succeed.'
    : capacityCase && endpoint?.method !== 'DELETE' && (!relevantEntity || /reserv|booking|slot|equipment|appointment/i.test(relevantEntity))
    ? 'For a time slot, confirm the capacity and time zone before coding. With one place remaining, simulate two simultaneous reservations. Verify the capacity cannot be exceeded and the unsuccessful user sees a recoverable conflict.'
    : orderCase && (!relevantEntity || /cart|order|product|catalog|inventory|payment/i.test(relevantEntity))
      && (!relevantPage || /cart|order|product|checkout|inventory/i.test(relevantPage))
      ? 'Use a fixture with one unit left. Simulate two competing checkouts. Confirm stock never goes negative, only the accepted order proceeds, and the other customer can revise their cart.'
      : '';
  const task = options.goal?.trim() || `Deliver the ${area} work for ${project.title}.`;
  const contracts = [
    ui && section('SCREEN BEHAVIOR', [
      `Design — ${r.designPreferences.style} · ${r.designPreferences.theme} · ${r.designPreferences.navigation}`,
      ...(focus && page ? [page] : plan.pages).map(route),
    ]),
    api && section('API CONTRACTS', operations.length ? operations.map(e => operation(e, !!endpoint)) : [
      'No endpoint is specified. Trace the first user action and propose the minimum contract. Confirm it before changing a public interface.',
    ]),
    db && section('DATA MODEL', [
      ...tables.map(schema),
      reservation && 'Store times in UTC. Treat starts_at as inclusive and ends_at as exclusive. Reject empty or reversed intervals. An index on resource_id and time accelerates lookups but cannot by itself prevent overlapping bookings.',
      reservation && engine === 'supabase' && 'Evaluate a partial PostgreSQL exclusion constraint on the resource and time range for confirmed bookings. Check extension support and existing overlaps before migration.',
      reservation && engine === 'firestore' && 'Design a transaction using shared resource or slot documents so concurrent conflicting writes contend on the same document.',
      ...database.relationships.filter(link => !table || [link.fromTable, link.toTable].includes(table.name))
        .map(link => `${link.fromTable}.${link.fromField} → ${link.toTable}.${link.toField} (${link.type})`),
      ...r.dataRequirements.map(d => `${d.name} — ${d.private ? 'private' : 'public'} · ${d.owner} · ${d.retention}`),
      engine === 'firestore' ? 'Use document paths, explicit Security Rules and composite indexes. Check allowed and denied reads and writes with the Firestore emulator. Plan an idempotent backfill for existing documents.'
        : engine === 'mongodb' ? 'Use document validators and indexes. Explain embedding versus references and show how to reverse a staged backfill.'
        : 'Use versioned migrations with a rollback plan, foreign keys, uniqueness and nullability constraints. Tie each index to a filter and sort order.' +
          (engine === 'supabase' ? ' Include row-level security policies for every exposed table.' : ''),
    ]),
    !ui && routes && 'Planned routes — ' + routes,
    !api && hasBackend && relevantOps.length > 0 && 'Service boundaries — ' + relevantOps.map(e => e.method + ' ' + e.path).join(', '),
    api && entity && schema(entity),
    r.domain === 'booking' && !identity && plan.pages.some(p => p.route === '/approvals') &&
      'Open decision — confirm how a trusted reviewer is identified. Do not implement a public approval action.',
    !db && data && tables.length > 0 && 'Records — ' + tables.map(t => t.name).join(', '),
    area === 'ai' && section('AI BEHAVIOR', r.aiRequirements.map(a => `${a.capability} — ${a.output}. ${a.validation}. ${a.fallback}`)),
    options.files?.length && 'Suggested paths to verify against the repository — ' + options.files.join(', '),
  ].filter(Boolean).join('\n\n');
  const active = !focus && (ui || api || db || ['coding', 'debug', 'testing', 'deployment'].includes(area))
    ? currentMilestone(project) : undefined;
  const criteria = section('ACCEPTANCE CHECKS', [
    ui && page && action && `On ${page.route}, as ${page.role}, choose “${action.label}”. Show how the user can tell the action worked. Check the outcome against this goal — ${page.userGoal}`,
    ui && page?.route === '/availability' && 'Select EQ-07 and a time, then have another user take that slot before submit. Preserve the selection, refresh availability and offer another time without showing a false confirmation.',
    ui && page?.fields[0] && `Enter a valid value for “${page.fields[0]}”. Simulate a temporary failure. On retry the value must remain intact and no duplicate action may occur.`,
    endpoint && (reading
      ? `For GET ${endpoint.path}, test the first page, an empty result and an invalid filter. Assert that the read leaves data unchanged.`
      : `Repeat ${endpoint.method} ${endpoint.path} with the same input. Assert only the intended state change occurs.`),
    table && `Create a valid ${table.name} fixture and attempt an invalid update${mutable ? ' to ' + mutable.name : ''}. Read it again and compare every protected field with the original.`,
    endpoint && !reading && firstField && endpoint.requestPayload?.includes(firstField.name) &&
      `Submit a malformed ${firstField.name}. Verify a field-level validation error and zero writes.`,
    (db || (api && !reading) || area === 'testing' || area === 'coding') && scenario,
    (api || db) && identity && 'Use two identities with different permissions. Confirm a denied operation discloses no private data and changes no record.',
    ...(options.checks ?? (focus ? [] : r.successCriteria)).slice(0, 5),
    reading ? 'Verify the returned shape, visibility rules and stable ordering across reads.' : proof,
  ]);
  return [
    `Act as ${/^[aeiou]/.test(role) ? 'an' : 'a'} ${role} working in ${tool}.\n\nTASK\n${task}`, context, stack,
    'Treat these plans as proposed contracts. Check them against the available source. Flag conflicts and missing decisions before implementing dependent changes.',
    contracts,
    active && 'Current workflow context · apply only the checks relevant to this task\n' + milestoneBrief(project, active),
    section('IMPLEMENTATION', [
      area === 'uiux' || /^(v0|Lovable|Bolt|Figma|Framer)$/i.test(tool)
        ? 'Work from the user flow and design tokens. Label sample data and show what still needs connection to real services.'
        : /^(ChatGPT|Claude|Ta[bv]o AI|Gemini|HeyTavo)$/i.test(tool)
        ? 'If source is missing, ask only for the relevant file or interface and label any example as proposed.'
        : 'Inspect the repository instructions and relevant entry points first. Reuse existing modules and preserve unrelated work.',
      approach,
      !data && 'Keep this workflow free of persistent application data.',
      !identity && 'Preserve public access. Do not introduce accounts.',
      'Keep credentials out of client code and examples. Confirm deployment and any paid services separately.',
    ]),
    criteria,
    section('DELIVERABLE', [
      options.format?.trim() || (area === 'uiux' ? 'Return an annotated screen specification and handoff checklist.' : 'Give the scoped changes by file, key decisions and exact verification commands.'),
      `Explain at ${r.userSkillLevel} level. Distinguish observed results from unrun checks. List remaining risks and assumptions.`,
    ]),
  ].filter(Boolean).join('\n\n');
}

export function guidedPrompt(project: Project, plan: ProductPlan, task: BuildTask) {
  if (!/^product_(setup|frontend|backend|database|integration|authentication|testing|security|deployment|ai|feature_.+)$/.test(task.id)) return task.prompt;
  const area = task.id.startsWith('product_feature_') ? 'coding' :
    task.phase === 'integration' ? 'integrations' : task.phase === 'debugging' ? 'debug' :
    task.phase === 'overview' ? 'architecture' : task.phase;
  return projectPrompt(project, plan, area, {
    tool: plan.decisions.find(item => item.category === 'coding')?.selected.name || 'your coding assistant',
    goal: lines([task.title, task.goal, ...task.implementation]),
    checks: task.tests,
    files: task.filesToCreate,
  });
}
