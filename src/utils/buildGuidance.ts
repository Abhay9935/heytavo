import type {
  ApiEndpoint,
  BuildGuidance,
  BuildGuidancePhase,
  BuildGuidancePhaseId,
  BuildGuidanceStep,
  BuildToolRecommendation,
  DbTable,
  Project,
  RoadmapPhase,
  RoadmapTask,
  RoutePage,
  ScreenId,
} from '../types/blueprint';

const clean = (value: unknown) => String(value ?? '').trim();
const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'feature';
const pascal = (value: string) => value.replace(/[^a-zA-Z0-9]+(.)/g, (_, char: string) => char.toUpperCase()).replace(/^./, (char) => char.toUpperCase());

const tool = (name: string, bestFor: string, reason: string, difficulty: BuildToolRecommendation['difficulty'], whereToUse: string, inputRequired: string[], expectedOutput: string[], alternative?: string): BuildToolRecommendation => ({
  name,
  bestFor,
  reason,
  difficulty,
  whereToUse,
  inputRequired,
  expectedOutput,
  alternative,
  pricingNote: 'Provider limits and pricing can change. Check the current provider plan before relying on a free tier.',
});

const tools = {
  planning: tool('Mentor AI', 'Project-aware planning and beginner guidance', 'Mentor AI already receives this project blueprint and can explain tradeoffs without losing DevMentor context.', 'Beginner', 'DevMentor → Mentor AI Chat', ['Project goal', 'Current phase', 'Specific blocker'], ['Scoped next action', 'Why it matters', 'Verification steps'], 'Gemini / Google AI Studio'),
  frontend: tool('Gemini Code Assist / coding agent', 'React/UI implementation in an existing codebase', 'A repository-aware coding assistant can inspect existing components before editing and is better suited to implementation than a generic chat response.', 'Intermediate', 'Your code editor with the project repository open', ['Existing relevant files', 'Page requirements', 'Design and API contracts'], ['Changed files', 'Responsive UI', 'Integration notes', 'Verification checklist'], 'Mentor AI for planning/review'),
  backend: tool('Gemini Code Assist / coding agent', 'Server routes, validation and tests', 'Backend work benefits from repository context plus explicit auth, validation and error-contract requirements.', 'Intermediate', 'Your code editor with server files open', ['Existing server structure', 'API contract', 'Auth strategy', 'Data model'], ['Route/service implementation', 'Tests', 'Safe error handling'], 'Gemini / Google AI Studio for API design'),
  database: tool('Firebase Console + Gemini', 'Schema, Firestore rules, indexes and query design', 'The database plan must match real query and ownership requirements, while Firebase Console is the authoritative place to inspect deployed data/rules.', 'Intermediate', 'Firebase Console and your code editor', ['Generated entities', 'Ownership model', 'Queries', 'Auth method'], ['Schema/types', 'Rules', 'Indexes', 'Emulator tests'], 'Mentor AI for explanation'),
  auth: tool('Firebase Authentication + Gemini Code Assist', 'Google Sign-In and protected access', 'Managed authentication should own identity while app code handles session state and server-side token verification.', 'Intermediate', 'Firebase Console + existing auth code', ['Authorized domains', 'Protected routes', 'Backend verification strategy'], ['Working sign-in flow', 'Protected UI', 'Server token verification'], 'Mentor AI for troubleshooting'),
  ai: tool('Gemini / Google AI Studio', 'Prompt contracts and structured AI output', 'AI Studio is well suited to iterating on structured prompts before placing the final model call behind the trusted backend.', 'Intermediate', 'Google AI Studio for prompt iteration; server code for production calls', ['Project-specific AI goal', 'Input schema', 'Required JSON output'], ['Stable prompt', 'Structured response contract', 'Failure cases'], 'Mentor AI for integration guidance'),
  testing: tool('Chrome DevTools + Mentor AI', 'Browser verification, network inspection and test interpretation', 'DevTools provides real runtime evidence; Mentor AI can explain failures without pretending tests passed.', 'Beginner', 'Chrome DevTools → Console / Network / Application', ['Exact workflow', 'Expected result', 'Observed error'], ['Evidence-backed pass/fail', 'Smallest next fix'], 'Your coding agent for automated tests'),
  security: tool('Repository Scanner + Mentor AI', 'Security review grounded in repository evidence', 'Scanner findings provide evidence and Mentor AI can translate them into beginner-safe remediation steps.', 'Intermediate', 'DevMentor → Repository Scanner / Security Controls', ['Current code or scan finding', 'Auth/data boundary'], ['Prioritized finding', 'Safe remediation', 'Re-test method'], 'Firebase Rules emulator for authorization tests'),
  deployment: tool('Platform CLI + Mentor AI', 'Release configuration and launch verification', 'The hosting platform is authoritative for deployment while Mentor AI can guide the checklist and interpret failures.', 'Intermediate', 'Terminal + deployment platform console', ['Build output', 'Environment variable names', 'Pre-launch checklist'], ['Deployment', 'Smoke-test evidence', 'Rollback path'], 'Chrome DevTools for production smoke testing'),
};

function roadmapLink(project: Project, phrases: string[]) {
  const candidates = project.blueprint.roadmap.flatMap((phase) => phase.tasks.map((task) => ({ phase, task })));
  let best: { phaseId: string; taskId: string; completed: boolean; score: number } | undefined;
  for (const candidate of candidates) {
    const haystack = `${candidate.phase.phaseName} ${candidate.task.title} ${candidate.task.description}`.toLowerCase();
    const score = phrases.reduce((sum, phrase) => sum + (phrase && haystack.includes(phrase.toLowerCase()) ? 1 : 0), 0);
    if (score > 0 && (!best || score > best.score)) best = { phaseId: candidate.phase.id, taskId: candidate.task.id, completed: candidate.task.completed, score };
  }
  return best;
}

function makeStep(project: Project, input: Omit<BuildGuidanceStep, 'status' | 'roadmapTaskId' | 'roadmapPhaseId'> & { roadmapHints?: string[] }): BuildGuidanceStep {
  const link = roadmapLink(project, input.roadmapHints || [input.title]);
  const { roadmapHints: _roadmapHints, ...step } = input;
  const beginnerHow = project.experienceLevel === 'absolute_beginner'
    ? [
        `Open this first: ${step.where[0] || 'the related workspace'}. Do not change multiple layers at once.`,
        ...step.how.flatMap((item) => [item, 'Run or refresh the affected part and check the expected result before continuing.']),
      ]
    : step.how;
  return {
    ...step,
    how: beginnerHow,
    status: link?.completed ? 'needs_verification' : 'ready',
    roadmapTaskId: link?.taskId,
    roadmapPhaseId: link?.phaseId,
  };
}

function projectContext(project: Project) {
  const bp = project.blueprint;
  const stack = bp.overview.recommendedStack;
  const featureSummary = bp.pages.slice(0, 6).map((page) => page.name).join(', ');
  const apiSummary = bp.backend.endpoints.slice(0, 6).map((endpoint) => `${endpoint.method} ${endpoint.path}`).join(', ');
  const dataSummary = bp.database.tables.slice(0, 6).map((table) => `${table.name}(${table.fields.slice(0, 6).map((field) => field.name).join(', ')})`).join('; ');
  const uiSummary = (bp.uiux.designRulesForBeginners || []).slice(0, 5).join(' | ');
  const securitySummary = (bp.security || []).slice(0, 5).map((rule) => rule.title).join(', ');
  return `PROJECT\nName: ${project.title}\nPurpose: ${project.appIdea}\nDiscovery requirements: ${typeof bp.geminiData?.discovery?.brief === 'string' ? bp.geminiData.discovery.brief : 'Use the supplied blueprint'}\nTarget users: ${bp.overview.targetUser}\nExperience: ${project.experienceLevel}\nFrontend: ${stack.frontend}\nBackend: ${stack.backend}\nDatabase: ${stack.database}\nAuthentication: ${project.needsLogin === false ? 'Not required' : stack.auth}\nAI required: ${project.needsAI ? 'Yes' : 'No'}\nPlanned product areas: ${featureSummary || 'Use the supplied blueprint'}\nAPI contracts: ${apiSummary || 'No separate API contracts documented'}\nData model: ${dataSummary || 'Use the supplied database blueprint'}\nUI direction: ${uiSummary || 'Follow the supplied UI/UX blueprint'}\nSecurity constraints: ${securitySummary || 'Use least privilege, validation and safe secret handling'}\n\nRULES\n- Work on the EXISTING project and inspect supplied/repository context before editing.\n- Do not invent existing files, APIs, database fields, credentials, or completed work.\n- If proposing a new file, label it as a suggested/new file.\n- Keep secrets and privileged authorization outside public frontend code.\n- Preserve unrelated working behavior.\n- Return changed files, integration steps, expected result, verification and failure handling.`;
}

function promptFor(project: Project, role: string, task: string, details: string) {
  return `You are a ${role}.\n\n${projectContext(project)}\n\nTASK\n${task}\n\nPROJECT-SPECIFIC REQUIREMENTS\n${details}\n\nOUTPUT\n1. Inspect/context assumptions\n2. Files to create or change (mark suggested files clearly)\n3. Complete scoped implementation or configuration\n4. How it connects to the existing project\n5. Expected result\n6. Exact verification steps\n7. Common failure cases and fixes\n8. Security notes where relevant`;
}

function setupPhase(project: Project): BuildGuidancePhase {
  const stack = project.techStackPreference;
  const commands = stack === 'python_fastapi_react'
    ? ['Frontend: npm install', 'Frontend: npm run dev', 'Backend: python3 -m venv .venv', 'Backend: source .venv/bin/activate', 'Backend: start the repository-defined FastAPI command']
    : ['npm install', 'npm run dev'];
  const step = makeStep(project, {
    id: 'setup_environment', phase: 'setup', title: 'Prepare the development environment',
    what: `Get the ${project.title} workspace running locally before implementing features.`,
    why: 'A known-good starting point prevents later frontend, backend and database bugs from being confused with installation problems.',
    where: ['Terminal → project folder', 'Environment configuration file(s) used by the generated repository', 'Browser → local development URL'],
    how: [...commands, 'Open the reported local URL.', 'Check Chrome DevTools → Console for startup errors.', 'Commit or save this working checkpoint before feature work.'],
    recommendedTool: tools.planning,
    prompt: promptFor(project, 'senior developer onboarding mentor', 'Create the exact local setup checklist for this project.', `Selected stack: ${project.techStackPreference}. Use repository package scripts/configuration if available. Never invent secret values.`),
    expectedResult: ['The application starts locally.', 'The first route renders.', 'There are no uncaught startup errors.'],
    afterAiGeneratesIt: ['Compare commands against the repository package scripts.', 'Run one command at a time.', 'Do not continue past a failing setup command.'],
    verification: ['Development server reports a URL.', 'Browser loads the app.', 'Console has no uncaught startup exception.'],
    troubleshooting: [{ problem: 'Command not found', fix: 'Verify the required runtime is installed and use the version documented by the repository.' }, { problem: 'Dependency/install error', fix: 'Read the first real package-manager error before deleting lockfiles or reinstalling everything.' }],
    relatedScreen: 'roadmap', suggestedPaths: false, roadmapHints: ['setup', 'environment', 'install'],
  });
  return { id: 'setup', title: '02 / Setup Environment', summary: 'Establish a working local baseline before feature work.', steps: [step] };
}

function frontendStep(project: Project, page: RoutePage, index: number): BuildGuidanceStep {
  const path = `Suggested file: src/features/${slug(page.name)}/${pascal(page.name)}Screen.tsx`;
  return makeStep(project, {
    id: `frontend_${page.id || index}`, phase: 'frontend', title: `Build ${page.name}`,
    what: `Implement the ${page.name} experience for ${page.userGoal || page.purpose}.`,
    why: page.purpose || 'This page supports a required user workflow.',
    where: [path, 'Existing application router/navigation', ...(page.type === 'protected' ? ['Existing authentication/session layer'] : [])],
    how: ['Inspect the existing route and reusable UI primitives first.', `Implement the required components: ${(page.keyComponents || []).slice(0, 6).join(', ') || 'use the blueprint requirements'}.`, 'Add loading, empty, validation and recoverable error states where async work exists.', 'Wire actions to the documented service/API layer instead of embedding privileged data access in presentation components.', 'Test keyboard navigation and a narrow mobile viewport.'],
    recommendedTool: tools.frontend,
    prompt: promptFor(project, 'senior React/frontend engineer', `Implement the ${page.name} page for the existing application.`, `Route: ${page.path}\nAccess: ${page.type}\nPurpose: ${page.purpose}\nUser goal: ${page.userGoal}\nComponents: ${(page.keyComponents || []).join(', ')}\nData needed: ${(page.dataNeeded || []).join(', ')}\nActions: ${(page.actionsAvailable || []).join(', ')}\nBeginner trap to prevent: ${page.beginnerTrap}`),
    expectedResult: [`${page.name} renders responsively.`, 'User actions have visible loading/success/error feedback.', 'No privileged secret or authorization decision is placed in browser UI code.'],
    afterAiGeneratesIt: ['Review every proposed file against your real repository.', 'Apply the smallest coherent change.', 'Connect service/API calls only after confirming the backend contract.'],
    verification: [`Open ${page.path || 'the page route'}.`, 'Test the primary user action.', 'Check Chrome DevTools → Console and Network.', 'Repeat at 390px width and with keyboard navigation.'],
    troubleshooting: [{ problem: 'Blank page or render crash', fix: 'Inspect the first Console error and confirm imports/route registration before changing UI code.' }, { problem: 'API action fails', fix: 'Open Network, inspect status/response, and verify the backend contract rather than retrying blindly.' }],
    relatedScreen: 'frontend_planner', suggestedPaths: true, roadmapHints: [page.name, 'frontend', 'ui', page.path],
  });
}

function backendStep(project: Project, endpoint: ApiEndpoint, index: number): BuildGuidanceStep {
  return makeStep(project, {
    id: `backend_${endpoint.id || index}`, phase: 'backend', title: `${endpoint.method} ${endpoint.path}`,
    what: endpoint.summary,
    why: `This trusted server contract supports the ${project.title} workflow without placing validation or privileged operations in the browser.`,
    where: ['Suggested server route/service based on the existing repository structure', 'Server validation/auth middleware', 'API tests or curl/HTTP client'],
    how: ['Inspect the existing server/router pattern.', `Implement ${endpoint.method} ${endpoint.path}.`, 'Parse and validate only expected inputs.', ...(endpoint.authRequired ? ['Verify the authenticated identity and authorize the specific resource.'] : ['Keep the public route bounded and rate-limited where expensive.']), 'Call a service/data layer instead of mixing persistence into response formatting.', 'Return the documented safe success/error contract.', 'Add a focused API test.'],
    recommendedTool: tools.backend,
    prompt: promptFor(project, 'senior backend engineer', `Implement ${endpoint.method} ${endpoint.path} without rebuilding unrelated server code.`, `Purpose: ${endpoint.summary}\nAuthentication required: ${endpoint.authRequired ? 'Yes' : 'No'}\nRequest: ${endpoint.requestPayload || 'No request body documented'}\nResponse: ${endpoint.responsePayload}\nExpected errors: ${(endpoint.commonErrors || []).join(', ')}\nAuth strategy: ${project.blueprint.backend.authStrategy}\nDatabase: ${project.blueprint.overview.recommendedStack.database}`),
    expectedResult: [`${endpoint.method} ${endpoint.path} returns the documented contract.`, 'Invalid input is rejected safely.', endpoint.authRequired ? 'Unauthenticated/unauthorized requests are rejected.' : 'Public access remains bounded.'],
    afterAiGeneratesIt: ['Compare the proposed route with the existing server architecture.', 'Confirm input schema before persistence.', 'Run the API test before connecting frontend UI.'],
    verification: [`Call ${endpoint.method} ${endpoint.path} with a valid request.`, 'Repeat with invalid input.', ...(endpoint.authRequired ? ['Repeat without authentication and with an unauthorized resource.'] : []), 'Confirm server logs contain no secret values.'],
    troubleshooting: [{ problem: '401', fix: 'Verify a fresh auth token reaches the server and the expected Firebase/project identity is configured.' }, { problem: '403', fix: 'Check resource ownership/role authorization separately from authentication.' }, { problem: '500', fix: 'Read server logs for the first root error; do not return raw internal details to the browser.' }],
    relatedScreen: 'backend_planner', suggestedPaths: true, roadmapHints: [endpoint.path, endpoint.summary, 'backend', 'api'],
  });
}

function databaseStep(project: Project, table: DbTable, index: number): BuildGuidanceStep {
  const ownerField = table.fields.find((field) => /owner|user/i.test(field.name));
  const fields = table.fields.map((field) => `${field.name}: ${field.type}${field.isPrimary ? ' [primary]' : field.isForeign ? ' [relationship]' : ''}`).join('\n');
  return makeStep(project, {
    id: `database_${table.id || index}`, phase: 'database', title: `Create ${table.name} data model`,
    what: table.description || `Persist ${table.name} records for ${project.title}.`,
    why: `The application needs a stable data contract for ${table.name} before frontend and backend code can agree on reads and writes.`,
    where: [`${project.blueprint.database.databaseEngine}`, 'Suggested data service/types in the repository', ...(project.blueprint.database.databaseEngine.includes('Firestore') ? ['Firebase Console → Firestore Database / Rules / Indexes'] : [])],
    how: ['Confirm each field is actually required by a real workflow.', `Create/validate fields: ${table.fields.map((field) => field.name).join(', ')}.`, ...(ownerField ? [`Enforce ownership using ${ownerField.name}; never trust it directly from arbitrary browser input.`] : []), 'Define the queries this model must support before adding indexes.', 'Create access/security rules at the trusted data boundary.', 'Test one valid write, one valid read, and one forbidden/invalid operation.'],
    recommendedTool: tools.database,
    prompt: promptFor(project, 'Firebase/database architect', `Design and implement the ${table.name} persistence contract for this existing project.`, `Engine: ${project.blueprint.database.databaseEngine}\nEntity purpose: ${table.description}\nFields:\n${fields}\nSample shape: ${JSON.stringify(table.sampleRow)}\nRelationships: ${project.blueprint.database.relationships.map((rel) => `${rel.fromTable}.${rel.fromField} ${rel.type} ${rel.toTable}.${rel.toField}`).join('; ') || 'None documented'}\nRequirements: ownership rules, required-field validation, indexes for real queries, server timestamps where audit-critical, bounded reads, TypeScript types/service functions, and emulator/security tests when supported.`),
    expectedResult: [`A documented ${table.name} schema exists.`, 'Application types/service functions match the persisted data contract.', 'Rules/authorization prevent disallowed access.'],
    afterAiGeneratesIt: ['Do not paste generated rules without checking your actual auth/ownership model.', 'Deploy or emulate rules only after reviewing their scope.', 'Create one sample record through the application flow—not manually as the final proof.'],
    verification: ['Create one record through the app/API.', 'Read it through the intended user flow.', ...(ownerField ? ['Verify a different user cannot access/modify the private record.'] : []), 'Confirm the expected query does not require an unplanned full collection scan.'],
    troubleshooting: [{ problem: 'Permission denied', fix: 'Check authentication plus the exact rule field names/ownership condition; do not open rules globally.' }, { problem: 'Missing index', fix: 'Create only the composite index required by the real query and document why it exists.' }],
    relatedScreen: 'database_planner', suggestedPaths: true, roadmapHints: [table.name, 'database', 'firestore', 'schema'],
  });
}

export function generateBuildGuidance(project: Project): BuildGuidance {
  const bp = project.blueprint;
  const frontendSteps = (bp.pages || []).slice(0, 6).map((page, index) => frontendStep(project, page, index));
  const backendSteps = (bp.backend.endpoints || []).slice(0, 6).map((endpoint, index) => backendStep(project, endpoint, index));
  const databaseSteps = (bp.database.tables || []).slice(0, 6).map((table, index) => databaseStep(project, table, index));
  const primaryPage = bp.pages.find((page) => page.type === 'protected') || bp.pages[0];
  const primaryApi = bp.backend.endpoints.find((endpoint) => endpoint.method === 'POST') || bp.backend.endpoints[0];
  const primaryTable = bp.database.tables.find((table) => !/^users?$/i.test(table.name)) || bp.database.tables[0];

  const authStep = makeStep(project, {
    id: 'authentication_identity', phase: 'authentication', title: project.needsLogin === false ? 'Confirm the public access model' : 'Implement authentication and protected access',
    what: project.needsLogin === false ? 'Keep the project intentionally public while protecting any privileged server/data operations.' : `Implement ${bp.overview.recommendedStack.auth} across client, server and data ownership boundaries.`,
    why: project.needsLogin === false ? 'A public product still needs explicit trust boundaries.' : 'Authentication establishes identity; authorization then decides which project/data each identity may access.',
    where: ['Existing authentication/session module', 'Protected route/navigation layer', 'Backend token verification', 'Database ownership/security rules', 'Firebase Console → Authentication when Firebase is selected'],
    how: project.needsLogin === false ? ['Document which routes are public.', 'Keep server secrets private.', 'Rate-limit expensive public operations.', 'Verify no private data is exposed.'] : ['Configure the identity provider and authorized domains.', 'Restore auth state on application startup.', 'Protect private UI routes for user experience.', 'Verify ID tokens server-side for protected APIs.', 'Enforce owner/role checks at the data boundary.', 'Handle logout, token expiry and unauthorized-domain errors.'],
    recommendedTool: tools.auth,
    prompt: promptFor(project, 'senior authentication and authorization engineer', project.needsLogin === false ? 'Review and implement the intended public trust model.' : 'Implement the project authentication flow without changing unrelated features.', `Auth: ${bp.overview.recommendedStack.auth}\nProtected pages: ${(bp.authentication?.protectedPages || bp.pages.filter((page) => page.type === 'protected').map((page) => page.path)).join(', ')}\nRoles: ${(bp.authentication?.userRoles || []).join(', ')}\nNever store raw passwords or privileged service credentials in browser code.`),
    expectedResult: project.needsLogin === false ? ['Public routes work intentionally.', 'Privileged backend/data operations remain protected.'] : ['Google/provider sign-in works.', 'Protected routes wait for auth state.', 'Protected APIs verify identity.', 'Private data is owner/role scoped.'],
    afterAiGeneratesIt: ['Compare proposed provider setup with the existing Firebase/auth code.', 'Do not replace a working auth provider unnecessarily.', 'Test on localhost and the intended network/production hostname.'],
    verification: project.needsLogin === false ? ['Open public flows without authentication.', 'Attempt privileged operations without credentials and confirm they are rejected.'] : ['Sign in.', 'Refresh a protected route.', 'Sign out and confirm protected UI closes.', 'Call a protected API without a token and confirm 401.', 'Test cross-user data access and confirm it is denied.'],
    troubleshooting: [{ problem: 'Firebase unauthorized-domain', fix: 'Add the exact current hostname in Firebase Authentication → Authorized domains.' }, { problem: '401 after sign-in', fix: 'Refresh the ID token and verify the backend uses the same Firebase project configuration.' }],
    relatedScreen: 'auth_planner', suggestedPaths: false, roadmapHints: ['auth', 'login', 'sign in', 'identity'],
  });

  const integrationSteps: BuildGuidanceStep[] = [makeStep(project, {
    id: 'integration_vertical_slice', phase: 'integration', title: 'Connect the first vertical slice end to end',
    what: `Connect ${primaryPage?.name || 'the primary UI'} → ${primaryApi ? `${primaryApi.method} ${primaryApi.path}` : 'the trusted service layer'} → ${primaryTable?.name || bp.database.databaseEngine} → UI state update.`,
    why: 'One complete workflow proves frontend, backend, authentication and persistence agree before you build many disconnected screens.',
    where: ['Frontend form/action', 'API/service client', 'Trusted backend route', 'Database service/rules', 'Chrome DevTools → Network'],
    how: ['Start from one real user action.', 'Send only the documented request fields.', ...(primaryApi?.authRequired ? ['Attach a fresh authentication token using the existing auth layer.'] : []), 'Validate and authorize on the server.', 'Persist through the documented database service.', 'Return a typed response.', 'Update UI state only after the response succeeds.', 'Show a recoverable error without losing safe user input.'],
    recommendedTool: tools.planning,
    prompt: promptFor(project, 'senior full-stack integration engineer', 'Connect the first complete user workflow without rebuilding unrelated layers.', `Frontend: ${primaryPage?.name || 'Primary page'}\nAPI: ${primaryApi ? `${primaryApi.method} ${primaryApi.path} — ${primaryApi.summary}` : 'Use the documented service boundary'}\nDatabase entity: ${primaryTable?.name || 'Use the generated data model'}\nShow the API client, loading/error state, auth token handling, response typing, UI update, Network-tab verification and retry behavior.`),
    expectedResult: ['One real workflow crosses all required layers successfully.', 'Data persists and reappears after reload where expected.', 'Failures remain recoverable.'],
    afterAiGeneratesIt: ['Check every proposed contract against Frontend/Backend/Database planners.', 'Implement only the first vertical slice.', 'Do not expand to secondary features until this slice is verified.'],
    verification: ['Perform the flow in Chrome.', 'Network shows the expected request/status.', 'Database shows the trusted persisted record.', 'Reload and confirm expected persistence.', 'Console has no uncaught error.'],
    troubleshooting: [{ problem: 'CORS/network error', fix: 'Confirm frontend/backend origins and deployment configuration; prefer same-origin APIs where already designed.' }, { problem: 'Data saves but UI does not update', fix: 'Inspect the response/state update separately from persistence.' }],
    relatedScreen: 'build_guide', suggestedPaths: false, roadmapHints: ['connect', 'integration', 'vertical', primaryApi?.path || ''],
  }), makeStep(project, {
    id: 'integration_backend_database', phase: 'integration', title: 'Connect backend to the database safely',
    what: `Connect ${primaryApi ? `${primaryApi.method} ${primaryApi.path}` : 'the trusted backend'} → validated server data → ${primaryTable?.name || bp.database.databaseEngine} → safe response.`,
    why: 'The backend must construct trusted records and enforce ownership/validation before data reaches persistent storage.',
    where: ['Trusted backend route/service', 'Database service or SDK layer', 'Database rules / authorization boundary', 'API test or Chrome DevTools → Network'],
    how: ['Parse the request at the server boundary.', 'Validate only documented fields and reject unexpected/invalid values.', ...(primaryApi?.authRequired ? ['Derive the authenticated user identity from the verified token; never trust ownerId supplied by the browser.'] : []), `Construct the trusted ${primaryTable?.name || 'database'} record on the server.`, 'Write through the repository/database service using bounded queries or transactions where needed.', 'Return only the safe response contract.', 'Test one valid write and at least one invalid or unauthorized write.'],
    recommendedTool: tools.database,
    prompt: promptFor(project, 'senior backend and database integration engineer', 'Connect the trusted backend contract to persistence without giving the browser privileged database control.', `API: ${primaryApi ? `${primaryApi.method} ${primaryApi.path} — ${primaryApi.summary}` : 'Use the generated trusted server contract'}\nDatabase entity: ${primaryTable?.name || bp.database.databaseEngine}\nFields: ${primaryTable?.fields.map((field) => `${field.name}:${field.type}`).join(', ') || 'Use the generated database model'}\nAuthentication required: ${primaryApi?.authRequired ? 'Yes' : 'No'}\nShow request validation, trusted record construction, ownership handling, write/read function, response, indexes/rules if needed, and valid + invalid tests.`),
    expectedResult: ['The server writes only validated trusted data.', 'Ownership/privileged fields cannot be forged from browser input.', 'The API returns the documented response after persistence succeeds.'],
    afterAiGeneratesIt: ['Compare the field names with Database Schema.', 'Keep admin/service credentials server-side only.', 'Run authorization/rule tests before loosening any database permissions.'],
    verification: ['Send a valid API request and confirm the expected record exists.', 'Send invalid input and confirm no record is written.', ...(primaryApi?.authRequired ? ['Attempt to forge ownerId or access another user record and confirm denial.'] : []), 'Confirm the response does not expose secret/internal fields.'],
    troubleshooting: [{ problem: 'Permission denied', fix: 'Check verified identity, ownership fields and database rules; do not solve it with allow-all rules.' }, { problem: 'Write succeeds but API returns 500', fix: 'Separate persistence success from response serialization/logging and inspect the first server error.' }],
    relatedScreen: 'database_planner', suggestedPaths: false, roadmapHints: ['database', 'backend', 'persist', primaryTable?.name || ''],
  })];

  const aiSteps: BuildGuidanceStep[] = project.needsAI ? [makeStep(project, {
    id: 'ai_server_contract', phase: 'ai', title: 'Implement the project-specific AI workflow behind the server',
    what: `Add the AI capability required by ${project.title} while keeping model credentials and validation on the trusted server.`,
    why: 'AI output is untrusted external data and model credentials must never be shipped in frontend JavaScript.',
    where: ['Google AI Studio for prompt iteration', 'Trusted backend AI route/service', 'Frontend API client that calls your backend—not Gemini directly'],
    how: ['Define the smallest AI input and strict output contract.', 'Prototype the prompt with realistic examples.', 'Require structured JSON where the feature needs machine-readable output.', 'Move the final prompt/model call into a server route.', 'Validate model output before using or persisting it.', 'Add timeout, bounded retry/fallback and user-facing failure state.'],
    recommendedTool: tools.ai,
    prompt: promptFor(project, 'AI service engineer', `Design the AI feature for ${project.title} as a protected server workflow.`, `Project purpose: ${project.appIdea}\nProject AI services: ${bp.backend.businessLogicServices.filter((service) => /ai|model|classif|recommend/i.test(service.name + service.responsibility)).map((service) => `${service.name}: ${service.responsibility}`).join('; ') || 'Infer only from the supplied project goal and blueprint'}\nReturn a strict input/output contract, prompt, server integration, output validation, timeout/fallback, test examples and secret-handling rules. Never expose the model API key in Vite/React.`),
    expectedResult: ['A stable AI input/output contract exists.', 'Production model calls happen on the server.', 'Malformed/timeout responses fail safely.'],
    afterAiGeneratesIt: ['Test the prompt separately with representative inputs.', 'Implement server validation before wiring UI.', 'Log only safe diagnostics—never raw credentials.'],
    verification: ['Call the backend AI route with valid input.', 'Test malformed/empty input.', 'Simulate timeout/malformed model output.', 'Inspect browser source and confirm no model secret is bundled.'],
    troubleshooting: [{ problem: 'Model returns non-JSON output', fix: 'Tighten the response contract and validate/parse defensively; never trust free-form output automatically.' }, { problem: 'AI request works locally but not deployed', fix: 'Verify the server secret exists in the deployment environment and the runtime has outbound network access.' }],
    relatedScreen: 'ai_lab', suggestedPaths: false, roadmapHints: ['ai', 'gemini', 'model', 'classification', 'assistant'],
  })] : [];

  const testingSteps = (bp.testing || []).slice(0, 4).map((test, index) => makeStep(project, {
    id: `testing_${test.id || index}`, phase: 'testing', title: test.title,
    what: `Run the documented ${test.type.toLowerCase()} scenario.`, why: `This test provides evidence for expected behavior: ${test.expectedResult}`,
    where: ['DevMentor → QA Execution', 'Chrome DevTools when browser evidence is required', 'Relevant automated test file when this scenario is automated'],
    how: test.steps.length ? test.steps : ['Reproduce the workflow.', 'Observe the exact result.', 'Record pass/fail based on evidence.'],
    recommendedTool: tools.testing,
    prompt: promptFor(project, 'test automation and QA engineer', `Turn this documented scenario into a reproducible test without claiming it has passed.`, `Test: ${test.title}\nType: ${test.type}\nSteps: ${test.steps.join(' → ')}\nExpected: ${test.expectedResult}\nProvide manual evidence steps and an automated test only when it fits the existing stack.`),
    expectedResult: [test.expectedResult, 'Pass/fail is recorded from observed evidence rather than assumption.'],
    afterAiGeneratesIt: ['Run the test yourself.', 'Keep screenshots/logs/status codes where useful.', 'Do not mark verified because code merely exists.'],
    verification: [test.expectedResult], troubleshooting: [{ problem: 'Test fails', fix: 'Reproduce the smallest failing step, record the observed result, then debug that cause before changing unrelated code.' }],
    relatedScreen: 'testing', suggestedPaths: false, roadmapHints: [test.title, 'test', 'qa'],
  }));

  const securitySteps = (bp.security || []).slice(0, 4).map((rule, index) => makeStep(project, {
    id: `security_${rule.id || index}`, phase: 'security', title: rule.title,
    what: rule.doThis, why: rule.explanation,
    where: ['DevMentor → Security Controls', 'Trusted backend/database boundary', 'Repository code related to this rule'],
    how: [rule.doThis, `Avoid: ${rule.neverDoThis}`, 'Apply the smallest scoped control.', 'Run a negative test proving the forbidden behavior is blocked.'],
    recommendedTool: tools.security,
    prompt: promptFor(project, 'application security reviewer', `Implement or verify this security control: ${rule.title}.`, `Required: ${rule.doThis}\nNever: ${rule.neverDoThis}\nGood pattern: ${rule.codeGood}\nBad pattern: ${rule.codeBad}\nReturn the smallest safe change plus a negative authorization/security test.`),
    expectedResult: [rule.doThis, 'A negative test demonstrates the prohibited behavior is blocked.'],
    afterAiGeneratesIt: ['Review the scope before changing rules/auth code.', 'Run the negative test.', 'Re-scan the repository if this addresses a scanner finding.'],
    verification: ['Attempt the disallowed behavior.', 'Confirm it is rejected without leaking private data or secrets.'], troubleshooting: [{ problem: 'Security fix breaks valid users', fix: 'Separate authentication, authorization and validation checks; test one allowed and one denied case.' }],
    relatedScreen: 'security', suggestedPaths: false, roadmapHints: [rule.title, rule.category, 'security'],
  }));

  const deploymentStep = makeStep(project, {
    id: 'deployment_release', phase: 'deployment', title: `Deploy to ${bp.deployment.primaryPlatform?.name || 'the selected platform'}`,
    what: 'Create a reproducible production release only after the first vertical slice, QA and security checks are stable.',
    why: 'Deployment proves the application works outside the developer machine with real environment, domain and security configuration.',
    where: ['Terminal → project folder', `${bp.deployment.primaryPlatform?.name || 'Deployment platform'} console`, 'Production browser / Chrome DevTools'],
    how: [...(bp.deployment.primaryPlatform?.setupSteps || ['Run the production build.', 'Deploy using the selected platform workflow.']), 'Configure environment variable names without committing secret values.', 'Run the pre-launch checklist.', 'Perform a production smoke test and keep a rollback path.'],
    recommendedTool: tools.deployment,
    prompt: promptFor(project, 'release engineer', `Prepare and deploy ${project.title} to ${bp.deployment.primaryPlatform?.name || 'the selected production platform'}.`, `Setup steps: ${(bp.deployment.primaryPlatform?.setupSteps || []).join(' | ')}\nEnvironment variables required: ${(bp.deployment.primaryPlatform?.envVarsRequired || []).join(', ')}\nPre-launch checklist: ${(bp.deployment.preLaunchChecklist || []).join(' | ')}\nDo not include secret values. Include rollback and production smoke-test steps.`),
    expectedResult: ['Production URL loads.', 'Required environment variables exist in the deployment runtime.', 'Core workflow passes a production smoke test.'],
    afterAiGeneratesIt: ['Compare commands with the platform documentation/repository scripts.', 'Deploy only the tested build.', 'Run the same first vertical slice on production.'],
    verification: ['Open production URL.', 'Test sign-in/domain authorization if required.', 'Run the core create/read workflow.', 'Check Console/Network for production errors.'],
    troubleshooting: [{ problem: 'Build works locally but deployment fails', fix: 'Compare runtime version, environment variables, build command and output directory with platform configuration.' }, { problem: 'Sign-in fails on production domain', fix: 'Authorize the exact production hostname in the identity provider configuration.' }],
    relatedScreen: 'deployment', suggestedPaths: false, roadmapHints: ['deploy', 'release', 'production'],
  });

  const debugStep = makeStep(project, {
    id: 'debug_evidence', phase: 'debugging', title: 'Debug from exact evidence, not guesses',
    what: 'Use the first real error/status/reproduction step to isolate the smallest failing layer.',
    why: 'Random rewrites create regressions; evidence tells you whether the problem is UI, network, server, auth or database.',
    where: ['DevMentor → Error Center', 'Chrome DevTools → Console / Network / Application', 'Server logs for 5xx errors'],
    how: ['Reproduce once.', 'Copy the exact first error.', 'Check Network status/response if a request is involved.', 'Identify the failing layer.', 'Apply one small fix.', 'Repeat the same reproduction and verify it no longer fails.'],
    recommendedTool: tools.testing,
    prompt: promptFor(project, 'debugging engineer', 'Debug one exact failure in this project.', 'Ask for the exact error, reproduction steps, relevant file/code and Network response before proposing changes. Explain the cause in beginner language, give the smallest safe fix, then provide a verification checklist. Do not rewrite unrelated working code.'),
    expectedResult: ['The original failure no longer reproduces.', 'No new console/server error is introduced.'],
    afterAiGeneratesIt: ['Apply only the scoped fix.', 'Repeat the exact original action.', 'Save a working checkpoint after verification.'],
    verification: ['Repeat the original reproduction.', 'Confirm the error disappears.', 'Check adjacent workflow for regression.'], troubleshooting: [{ problem: 'AI suggests many unrelated changes', fix: 'Stop and provide the exact error plus the smallest relevant file; request one root-cause fix only.' }],
    relatedScreen: 'error_center', suggestedPaths: false, roadmapHints: ['debug', 'error', 'fix'],
  });

  const overviewStep = makeStep(project, {
    id: 'overview_first_slice', phase: 'overview', title: 'Build this first: one complete vertical slice',
    what: `Prove ${primaryPage?.name || 'the primary UI'} → ${primaryApi ? `${primaryApi.method} ${primaryApi.path}` : 'trusted logic'} → ${primaryTable?.name || 'persistent data'} before expanding the application.`,
    why: 'A complete thin slice proves the architecture is connected and gives beginners a stable checkpoint.',
    where: ['Build With DevMentor', 'Roadmap', primaryPage ? `${primaryPage.name} (${primaryPage.path})` : 'Primary UI', primaryApi ? `${primaryApi.method} ${primaryApi.path}` : 'Trusted service', primaryTable?.name || bp.database.databaseEngine],
    how: ['Make the app run.', ...(project.needsLogin === false ? [] : ['Sign in successfully.']), `Open ${primaryPage?.name || 'the primary workflow'}.`, primaryApi ? `Connect the action to ${primaryApi.method} ${primaryApi.path}.` : 'Connect the UI to the trusted service.', `Persist/read ${primaryTable?.name || 'the primary data'}.`, 'Reload and verify the expected state remains.', 'Only then expand secondary features.'],
    recommendedTool: tools.planning,
    prompt: promptFor(project, 'senior full-stack mentor', 'Plan the smallest complete vertical slice I should build first.', `Use this flow: ${[project.needsLogin === false ? null : 'Sign in', primaryPage?.name, primaryApi ? `${primaryApi.method} ${primaryApi.path}` : 'Trusted service', primaryTable?.name, 'Display persisted result'].filter(Boolean).join(' → ')}. Break it into beginner-sized steps and link each step to the existing frontend/backend/database/auth architecture.`),
    expectedResult: ['One end-to-end workflow works.', 'Frontend/backend/database/auth boundaries are proven where applicable.'],
    afterAiGeneratesIt: ['Use the Roadmap as the completion source.', 'Do not build secondary pages first.', 'Verify each layer before moving on.'],
    verification: ['Complete the flow from the browser.', 'Inspect Network.', 'Confirm persisted data where applicable.', 'Reload.', 'Confirm no uncaught Console error.'],
    troubleshooting: [{ problem: 'Too many simultaneous failures', fix: 'Reduce to the smallest request/data path and verify one layer at a time.' }],
    relatedScreen: 'roadmap', suggestedPaths: false, roadmapHints: ['mvp', 'vertical', 'core', 'first'],
  });

  const phases: BuildGuidancePhase[] = [
    { id: 'overview', title: '01 / Understand & Build First', summary: 'Choose one complete user flow before expanding the project.', steps: [overviewStep] },
    setupPhase(project),
    { id: 'frontend', title: '03 / Build Frontend', summary: 'Implement the generated pages with explicit states, accessibility and API boundaries.', steps: frontendSteps },
    { id: 'backend', title: '04 / Build Backend', summary: 'Implement trusted API contracts, validation, authorization and safe errors.', steps: backendSteps },
    { id: 'database', title: '05 / Build Database', summary: 'Create project-specific entities, ownership rules, queries and indexes.', steps: databaseSteps },
    { id: 'authentication', title: '06 / Authentication', summary: 'Connect identity, protected routes, server verification and data ownership.', steps: [authStep] },
    { id: 'integration', title: '07 / Connect the System', summary: 'Join frontend, backend and persistence through one verified vertical slice.', steps: integrationSteps },
    ...(aiSteps.length ? [{ id: 'ai' as const, title: '08 / Add AI Features', summary: 'Prototype prompts, then run production model calls behind the server.', steps: aiSteps }] : []),
    { id: 'testing', title: '09 / Test Everything', summary: 'Turn documented scenarios into evidence-backed pass/fail checks.', steps: testingSteps },
    { id: 'security', title: '10 / Secure It', summary: 'Apply generated controls and prove forbidden behavior is blocked.', steps: securitySteps },
    { id: 'deployment', title: '11 / Deploy', summary: 'Release the tested build with safe environment configuration and smoke tests.', steps: [deploymentStep] },
    { id: 'debugging', title: '12 / Debug, Monitor & Improve', summary: 'Use exact runtime evidence to make small safe fixes, then keep watching errors and regressions as the project grows.', steps: [debugStep] },
  ];

  const browserSafeVars = project.techStackPreference === 'nextjs_supabase'
    ? [{ name: 'NEXT_PUBLIC_SUPABASE_URL', purpose: 'Public Supabase project URL' }, { name: 'NEXT_PUBLIC_SUPABASE_ANON_KEY', purpose: 'Public anonymous client key; authorization still belongs in RLS/server rules' }]
    : project.techStackPreference === 'mern_stack' || project.techStackPreference === 'python_fastapi_react'
      ? [{ name: 'VITE_API_BASE_URL', purpose: 'Browser-safe base URL for the trusted application API' }]
      : [{ name: 'VITE_FIREBASE_API_KEY', purpose: 'Firebase browser SDK configuration identifier' }, { name: 'VITE_FIREBASE_AUTH_DOMAIN', purpose: 'Firebase Auth domain' }, { name: 'VITE_FIREBASE_PROJECT_ID', purpose: 'Firebase project identifier' }];
  const stackServerVars = project.techStackPreference === 'mern_stack'
    ? [{ name: 'MONGODB_URI', purpose: 'SERVER SECRET database connection string; never expose through VITE_ variables' }]
    : project.techStackPreference === 'python_fastapi_react'
      ? [{ name: 'DATABASE_URL', purpose: 'SERVER SECRET database connection string used by the FastAPI backend' }]
      : [];
  const serverVars = [
    ...stackServerVars,
    ...(project.needsAI ? [{ name: 'GEMINI_API_KEY', purpose: 'SERVER SECRET for model calls; never expose through VITE_/NEXT_PUBLIC client variables' }] : []),
  ];

  return {
    version: 3,
    generatedFrom: 'blueprint',
    buildOrder: ['Project setup', ...(project.needsLogin === false ? [] : ['Authentication']), 'Database schema', 'First backend/service contract', 'First frontend workflow', 'Connect the first vertical slice', 'Remaining features', ...(project.needsAI ? ['AI features'] : []), 'Testing', 'Security verification', 'Deployment'],
    firstVerticalSlice: {
      title: `${project.title}: first working slice`,
      why: 'When this works, the most important application layers are connected correctly enough to expand safely.',
      flow: [project.needsLogin === false ? null : 'Sign In', primaryPage?.name || 'Primary UI', primaryApi ? `${primaryApi.method} ${primaryApi.path}` : 'Trusted service', primaryTable?.name || 'Persistent data', 'Display saved result'].filter(Boolean) as string[],
      verification: ['Run the complete flow in Chrome.', 'Check Network for the expected request.', 'Confirm persistence.', 'Reload and confirm expected state.', 'Confirm there is no uncaught Console error.'],
    },
    environmentVariables: [
      ...browserSafeVars.map((item) => ({ ...item, scope: 'browser_safe' as const })),
      ...serverVars.map((item) => ({ ...item, scope: 'server_secret' as const })),
    ],
    phases,
  };
}

function syncGuidanceIntoRoadmap(project: Project, guidance: BuildGuidance): { guidance: BuildGuidance; roadmap: RoadmapPhase[] } {
  const roadmap = project.blueprint.roadmap.map((phase) => ({ ...phase, tasks: [...phase.tasks] }));
  const taskIndex = new Map<string, { phaseId: string; task: RoadmapTask }>();
  roadmap.forEach((phase) => phase.tasks.forEach((task) => taskIndex.set(task.id, { phaseId: phase.id, task })));

  const pendingTasks: RoadmapTask[] = [];
  const linkedPhases = guidance.phases.map((phase) => ({
    ...phase,
    steps: phase.steps.map((step) => {
      if (step.roadmapTaskId && taskIndex.has(step.roadmapTaskId)) return step;

      const guidedTaskId = `guide_${step.id}`;
      const existing = taskIndex.get(guidedTaskId);
      if (existing) {
        return { ...step, roadmapTaskId: guidedTaskId, roadmapPhaseId: existing.phaseId };
      }

      const task: RoadmapTask = {
        id: guidedTaskId,
        title: step.title,
        description: `${step.what} ${step.why}`.trim(),
        estimatedHours: step.phase === 'overview' || step.phase === 'debugging' ? 1 : step.phase === 'frontend' || step.phase === 'backend' || step.phase === 'database' ? 2 : 1.5,
        completed: false,
        criticalBeginnerPitfall: step.troubleshooting[0]?.problem || 'Do not move on before verifying the expected result.',
        deliverable: step.expectedResult.join(' · '),
        reason: step.why,
        difficulty: step.recommendedTool.difficulty === 'Advanced' ? 'Hard' : step.recommendedTool.difficulty === 'Intermediate' ? 'Medium' : 'Easy',
        dependencies: [],
        definitionOfDone: step.expectedResult.join(' · '),
        verificationMethod: step.verification.join(' · '),
        relatedScreen: step.relatedScreen || phaseScreen(step.phase),
        source: 'Build Guidance',
      };
      pendingTasks.push(task);
      taskIndex.set(guidedTaskId, { phaseId: 'guided_execution', task });
      return { ...step, roadmapTaskId: guidedTaskId, roadmapPhaseId: 'guided_execution' };
    }),
  }));

  if (pendingTasks.length > 0) {
    const existingIndex = roadmap.findIndex((phase) => phase.id === 'guided_execution');
    if (existingIndex >= 0) {
      const existingIds = new Set(roadmap[existingIndex].tasks.map((task) => task.id));
      const additions = pendingTasks.filter((task) => !existingIds.has(task.id));
      roadmap[existingIndex] = {
        ...roadmap[existingIndex],
        estimatedHoursTotal: roadmap[existingIndex].tasks.reduce((sum, task) => sum + task.estimatedHours, 0) + additions.reduce((sum, task) => sum + task.estimatedHours, 0),
        tasks: [...roadmap[existingIndex].tasks, ...additions],
      };
    } else {
      const phaseNumber = Math.max(0, ...roadmap.map((phase) => phase.phaseNumber)) + 1;
      roadmap.push({
        id: 'guided_execution',
        phaseNumber,
        phaseName: 'Build With DevMentor · Guided Execution',
        summary: 'Project-aware implementation tasks generated from the active blueprint. Completing a task means user-marked implementation progress; verification remains a separate evidence step.',
        estimatedHoursTotal: pendingTasks.reduce((sum, task) => sum + task.estimatedHours, 0),
        tasks: pendingTasks,
      });
    }
  }

  return { guidance: { ...guidance, phases: linkedPhases }, roadmap };
}

export function ensureBuildGuidance(project: Project): Project {
  const guidance = project.blueprint.buildGuidance?.version === 3 && project.blueprint.buildGuidance.phases?.length
    ? project.blueprint.buildGuidance
    : generateBuildGuidance(project);
  const synced = syncGuidanceIntoRoadmap(project, guidance);
  return { ...project, blueprint: { ...project.blueprint, roadmap: synced.roadmap, buildGuidance: synced.guidance } };
}

export function phaseScreen(phase: BuildGuidancePhaseId): ScreenId {
  return phase === 'frontend' ? 'frontend_planner'
    : phase === 'backend' ? 'backend_planner'
    : phase === 'database' ? 'database_planner'
    : phase === 'authentication' ? 'auth_planner'
    : phase === 'ai' ? 'ai_lab'
    : phase === 'testing' ? 'testing'
    : phase === 'security' ? 'security'
    : phase === 'deployment' ? 'deployment'
    : phase === 'debugging' ? 'error_center'
    : 'roadmap';
}
