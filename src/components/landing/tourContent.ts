import type { CanonicalScreenId } from '../../navigation/screenRegistry';

export const portfolio = {
  name: 'Studio North',
  step: 'Define the MVP',
  summary: 'Publish a portfolio with selected work, case studies, and a direct way to get in touch.',
  tasks: ['Design the portfolio home', 'Build the case study route', 'Verify the contact form'],
} as const;

export const milestones = [
  { title: 'Name the portfolio', detail: 'Type the headline for Studio North.' },
  { title: 'Add a project card', detail: 'Add Field Notes to selected work.' },
  { title: 'Open the blueprint', detail: 'Review the MVP plan in HeyTavo.' },
] as const;

type Demo = {
  input: string;
  action: string;
  output: string;
  details: readonly string[];
};

const demo = (input: string, action: string, output: string, ...details: string[]): Demo =>
  ({ input, action, output, details });

export const screenDemos = {
  create_project: demo('Build a portfolio for a product designer.', 'Review the project plan', 'Discovery identifies the audience and launch scope', 'Visitors can browse selected work and contact the designer.', 'Keep editing and publishing behind the owner account.'),
  architecture_spec: demo('Studio North architecture', 'View system boundaries', 'Portfolio request flow', 'Visitor → React client → trusted contact endpoint', 'Published projects → Firestore → public case study'),
  specification: demo('MVP requirements', 'Review acceptance criteria', 'Case study acceptance criteria', 'A published case study opens at its own URL.', 'A missing or unpublished case study shows a helpful empty state.'),
  pages_planner: demo('/work/:slug', 'Inspect the Case Study page', 'Case Study page plan', 'Show the project’s context, process, and outcome.', 'Provide a clear link back to all work.'),
  frontend_planner: demo('React · responsive portfolio', 'Open the component plan', 'Reusable frontend components', 'ProjectCard links to one case study.', 'ContactForm handles sending, success, and validation states.'),
  backend_planner: demo('POST /api/contact', 'Review the endpoint contract', 'Contact request contract', 'Validate name, email, and message before sending.', 'Return a safe validation response and rate-limit repeated sends.'),
  database_planner: demo('projects/{projectId}', 'Inspect the data model', 'Project document', 'Fields: title, slug, summary, publishedAt, ownerId', 'Query published work by descending publication date.'),
  auth_planner: demo('Visitor and portfolio owner', 'Review access rules', 'Role and route access', 'Visitors can read published work without signing in.', 'Only the authenticated owner can write drafts or publish.'),
  uiux_planner: demo('Case study card and contact flow', 'Review the UX checklist', 'Portfolio design requirements', 'Show a visible keyboard focus ring on project links.', 'Place form errors beside their fields and keep entered values.'),
  ai_tools: demo('Design the portfolio’s case study view.', 'Review recommended tools', 'Tool handoff', 'Use a prototyping tool to compare content layouts.', 'Carry the approved component states into your coding workflow.'),
  build_guide: demo('Guided Build · selected work', 'Open the next task', 'Build the project card', 'Render the project title and summary with a semantic link.', 'Verify it opens the case study by keyboard and touch.'),
  roadmap: demo('MVP · 1 of 3 tasks complete', 'Inspect the next milestone', 'Next up: case studies', 'Build the detail route before the contact form.', 'Verify loading, empty, and error states before marking it complete.'),
  feature_builder: demo('Let the owner publish a case study.', 'Review proposed changes', 'Publish case study implementation', 'Add publish status and a review step to the editor.', 'Verify a public visitor still cannot open a draft.'),
  vibe_workspace: demo('index.html', 'Preview the local draft', 'Local portfolio preview', '<h1>Design for real life.</h1>', 'Field Notes appears in the selected-work section.'),
  ai_copilot: demo('How should I handle an unpublished case study?', 'View Mentor’s sample response', 'Tavo AI suggests a route guard', 'Fetch public work using both the slug and published status.', 'Test the same draft URL as a visitor and as the owner.'),
  ai_lab: demo('Compare a static portfolio with a database-backed one.', 'View the sample comparison', 'Architecture experiment results', 'Static files simplify hosting and remove public database reads.', 'Firestore enables editing and publishing without rebuilding.'),
  prompt_generator: demo('Coding contract · build the Field Notes route', 'Preview the generated prompt', 'Implementation prompt', 'Reuse ProjectCard and preserve the existing route structure.', 'Add tests for valid, missing, and unpublished slugs.'),
  testing: demo('QA suite · contact form', 'Inspect example test evidence', 'Contact validation check', 'Invalid email is rejected before sending.', 'A successful request shows a confirmation message.'),
  security: demo('Firestore · draft and published work', 'Inspect the security check', 'Draft owner authorization', 'Check that unauthenticated reads of drafts are denied.', 'Allow edits only when the current user owns the document.'),
  maintenance: demo('Portfolio · release log', 'Review a check-in', 'Draft links stayed private after release', 'Record the version and repeat the check after the next update.'),
  deployment: demo('Firebase Hosting · release checklist', 'Review the release gates', 'Portfolio release plan', 'Build the client and verify deep links in the preview.', 'Check contact delivery and keep the prior deployment available.'),
  repository_health: demo('Sample repository report · medium findings', 'Inspect a finding', 'Missing empty state in CaseStudy', 'src/routes/CaseStudy.tsx · gate on missing published data', 'Evidence: the missing slug currently renders a blank page.'),
  project_doctor: demo('Studio North · project readiness', 'Inspect the testing score', 'Testing evidence needed', 'Access-control checks are planned.', 'Add verification evidence for draft URLs before release.'),
  error_center: demo('Case study request · 404', 'Inspect the recovery context', 'Unpublished project URL', 'Check whether the slug is correct and the project is published.', 'Recover by linking the visitor back to selected work.'),
  dashboard: demo('Recent project · Studio North', 'Review project activity', 'Workspace activity', 'Studio North blueprint created.', 'Most recent progress: portfolio home planned.'),
  projects: demo('All workspaces · Studio North', 'Preview the project selection', 'Studio North selected', 'The associated blueprint, guide, and findings open in context.'),
  project_overview: demo('Studio North · visitor workflow', 'View the portfolio owner role', 'Owner workflow', 'Edit a draft, review its published appearance, and publish.', 'A visitor can only see published case studies.'),
  login: demo('Continue with Google', 'Preview the sign-in handoff', 'Session restores the intended destination', 'After sign-in, HeyTavo opens the workspace or requested protected screen.'),
  profile: demo('Avery Chen · Product Designer', 'Preview the developer profile', 'Portfolio and professional links', 'Studio North is included in the developer’s project portfolio.'),
  models: demo('OpenAI and Anthropic connections', 'Review sample connections', 'Choose a model for the next task', 'Each run uses the billing connection selected for it.', 'Mentor can use a different connected model.'),
  settings: demo('Project Defaults', 'Review the default setup', 'Starter preferences', 'Use a web project as the starting point for new builds.', 'Project-level choices can still be customized.'),
  notifications: demo('Studio North blueprint is ready', 'Preview opening a notification', 'Project update links to its workspace', 'Opening the notification marks the sample update as read.'),
  whats_new: demo('Published release notes', 'Expand a sample release note', 'Guided Build improvements', 'See the project task order and required checks from the same guide.'),
  privacy: demo('Privacy Policy', 'Read how HeyTavo handles your data', 'Google sign-in, AI processing, and your DPDP rights explained', 'Your content is sent to Google Gemini only to generate your plan.'),
  terms: demo('Terms of Service', 'Read the rules for using HeyTavo', 'AI output disclaimer, acceptable use, and ownership', 'You own your content and may use generated plans in your projects.'),
} satisfies Record<Exclude<CanonicalScreenId, 'landing'>, Demo>;

export const utilityDemos = {
  search: { label: 'Search HeyTavo', ...demo('Search for “case study”', 'Preview command search', 'Matching destinations', 'Open the Studio North workspace or a relevant repository finding.') },
  export: { label: 'Export Blueprint', ...demo('Studio North blueprint', 'Preview the export', 'Blueprint export preview', 'The export contains the planned pages, stack, data model, and implementation steps.') },
} satisfies Record<string, Demo & { label: string }>;

export type TourFeature = keyof typeof screenDemos | keyof typeof utilityDemos;

export const tourGroups = [
  {
    id: 'plan', label: 'Plan', heading: 'Turn an idea into a build plan.',
    description: 'Start with a portfolio brief. Decide which pages, data, and access rules it needs before writing code.',
    features: ['create_project', 'architecture_spec', 'specification', 'pages_planner', 'frontend_planner', 'backend_planner', 'database_planner', 'auth_planner', 'uiux_planner', 'ai_tools'],
  },
  {
    id: 'build', label: 'Build', heading: 'Build one working piece at a time.',
    description: 'A connected model proposes a change. Checks show what needs work, and Mentor can help diagnose a failure before you approve a retry.',
    features: ['build_guide', 'roadmap', 'feature_builder', 'vibe_workspace', 'ai_copilot', 'ai_lab', 'prompt_generator'],
  },
  {
    id: 'ship', label: 'Ship', heading: 'Know what’s ready to release.',
    description: 'Review the evidence for the portfolio’s security, test coverage, and deployment. Trace findings back to a specific change.',
    features: ['testing', 'security', 'deployment', 'maintenance', 'repository_health', 'project_doctor', 'error_center'],
  },
  {
    id: 'workspace', label: 'Workspace', heading: 'Keep your work together.',
    description: 'Return to Studio North, pick up the next task, and find project updates and account tools in the same workspace.',
    features: ['dashboard', 'projects', 'project_overview', 'search', 'export', 'login', 'profile', 'models', 'settings', 'notifications', 'whats_new'],
  },
] as const satisfies readonly { id: string; label: string; heading: string; description: string; features: readonly TourFeature[] }[];
