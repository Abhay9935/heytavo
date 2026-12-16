import { applyProductPlan, createProductPlan, productTables, productContracts, toolName } from '../../project/productPlan';
import { requirementsFromDiscovery } from '../../project/requirements';
import type { Blueprint, GeneratedPrompt, Project, RoutePage } from '../../types/blueprint';
import {
  generateCustomBlueprint,
  transformGeminiResponseToBlueprint,
} from '../../utils/blueprintGenerator';
import { specializeProject } from '../../utils/projectSpecializer';
import { ensureBuildGuidance } from '../../utils/buildGuidance';
import { discover, discoveryBrief, type DiscoveryDraft } from './discoveryEngine';
import { discoveryArchitecture, discoveryRecommendations } from './discoveryArchitecture';

export function discoveryRequest(draft: DiscoveryDraft, uiReferenceImage?: string) {
  const d = discover(draft),
    a = draft.answers,
    brief = discoveryBrief(draft);
  const requirements = requirementsFromDiscovery(draft);
  const productPlan = createProductPlan(requirements, draft.selections);
  const approved = productContracts(requirements, productPlan.decisions);
  const selected = (category: Parameters<typeof toolName>[1], fallback?: string) => toolName(productPlan.decisions, category, fallback);
  return {
    idea: a.idea,
    title: d.title,
    experienceLevel: d.experience,
    targetPlatform: d.platform,
    techStack: d.stack,
    needsLogin: d.needsLogin,
    needsAI: d.aiRequired,
    needsPayments: d.needsPayments,
    needsRealtime: d.needsRealtime,
    targetUsers: d.users,
    problemStatement: a.goal || a.idea,
    mustHaveFeatures: `${d.features.join(', ')}\n${d.workflow}`,
    dataRequirements:
      d.dataRequirements ||
      (d.savesData
        ? 'Save the information required by the core features.'
        : 'No persistent application database for the first version.'),
    frontendRequirements: `${draft.details.frontendRequirements}\nPlatform: ${d.platformText}. Framework: ${selected('frontend')}.`,
    backendRequirements: `${draft.details.backendRequirements}\n${selected('backend', 'No separate backend')}.\nDiscovery brief:\n${brief}`,
    databaseRequirements: `${selected('database', 'None')}. ${draft.details.databaseRequirements}`,
    aiRequirements: d.aiRequired
      ? d.aiCapabilities.join(', ')
      : 'No AI integration in this product.',
    paymentRequirements: d.needsPayments
      ? d.payments || 'Confirm provider and payment method before implementation.'
      : 'No payments for the first version.',
    realtimeRequirements: d.needsRealtime
      ? d.realtime || d.workflow || ''
      : 'No realtime infrastructure for the first version.',
    deploymentRequirements: selected('deployment'),
    securityRequirements: `${d.privacy} ${draft.details.securityRequirements}\n${d.needsLogin ? `Managed sign-in: ${d.authMethods.join(', ')}; user/organization scoped data access.` : 'Public access; do not add unnecessary sign-in.'}`,
    designStyle: draft.details.designStyle,
    colorPreference: draft.details.colorPreference,
    inspiration: draft.details.inspiration,
    deadline: draft.details.deadline,
    uiReferenceImage,
    discoveryPlan: {
      requirements,
      selectedTools: productPlan.decisions.map(d => ({ category: d.category, tool: d.selected.name })),
      pages: productPlan.pages.map(page => ({ name: page.name, route: page.route, purpose: page.purpose, authRequired: page.authRequired, fields: page.fields, actions: page.buttons.map(button => button.label) })),
      features: d.features,
      tables: productTables(requirements).map((table) => ({
        name: table.name,
        fields: table.fields.map((field) => ({
          name: field.name,
          type: field.type,
          description: field.description,
        })),
      })),
      relationships: approved.relationships,
      endpoints: approved.endpoints,
      buildOrder: productPlan.tasks.map(task => task.title),
      constraints: {
        accounts: d.needsLogin,
        ai: d.aiRequired,
        payments: d.needsPayments,
        realtime: d.needsRealtime,
        savedData: d.savesData,
      },
    },
  };
}

const domainAreas: Record<string, Array<[string, string, string]>> = {
  delivery: [
    ['Menus', '/menus', 'Browse restaurants and their menus'],
    ['Orders', '/orders', 'Place and review orders'],
    ['Restaurant dashboard', '/restaurant', 'Manage menus and fulfill customer orders'],
  ],
  study: [
    ['Study workspace', '/study', 'Study selected subjects and learning content'],
    ['Practice', '/practice', 'Practice with questions and review explanations'],
  ],
  interview: [
    ['Interview practice', '/practice', 'Practice the chosen interview types'],
    ['Evaluation', '/evaluation', 'Review interview feedback and improvement suggestions'],
  ],
  saas: [
    ['Feedback board', '/feedback', 'Collect and prioritize customer feedback'],
    [
      'Project workspaces',
      '/projects',
      'Organize feedback within the correct organization and project',
    ],
    ['Team dashboard', '/team', 'Manage organization members and their access'],
  ],
  portfolio: [
    ['Work', '/work', 'Explore selected work and project case studies'],
    ['About', '/about', 'Understand the developer’s background and skills'],
    ['Contact', '/contact', 'Contact the developer through public links'],
  ],
  landing: [
    ['Product story', '/', 'Understand the product and its value'],
    ['Features', '/#features', 'Explore the product’s most useful capabilities'],
    ['Get started', '/#get-started', 'Follow the main call to action'],
  ],
};
function fallbackStructure(bp: Blueprint, draft: DiscoveryDraft): Blueprint {
  const d = discover(draft);
  const areas = [
    ...(domainAreas[d.domain] || [
      [
        'Workspace',
        '/workspace',
        `Work with ${d.features.join(', ') || 'the core project features'}`,
      ],
    ]),
  ];
  if (d.domain === 'study' && !/quiz|practice|flashcard|revision/i.test(d.features.join(' '))) {
    const index = areas.findIndex((area) => area[0] === 'Practice');
    if (index >= 0) areas.splice(index, 1);
  }
  if (d.needsRealtime && d.domain === 'delivery')
    areas.push([
      'Order tracking',
      '/tracking',
      'Follow order status and driver location with appropriate access limits',
    ]);
  if (d.aiRequired)
    areas.push([
      'AI workspace',
      '/assistant',
      `Use ${d.aiCapabilities.join(', ')} in the context of this project`,
    ]);
  const pages: RoutePage[] = areas.map(([name, path, purpose], i) => ({
    id: `discovery_page_${i}`,
    name,
    path,
    purpose: `${purpose}. Requirements: ${draft.answers.features || draft.answers.idea}`,
    type: d.needsLogin && !d.simple ? 'protected' : 'public',
    userGoal: purpose,
    whoUsesIt: d.users,
    keyComponents: [name, 'LoadingState', 'ErrorState'],
    dataNeeded: d.savesData
      ? [draft.answers.data || draft.answers.workflow || 'Core feature data']
      : ['Public site content'],
    actionsAvailable: d.features,
    beginnerTrap: 'Start with one complete user journey and verify it before expanding.',
    wireframeHints: ['Clear primary action', 'Responsive content', 'Visible feedback'],
  }));
  if (d.needsLogin)
    pages.unshift({
      ...pages[0],
      id: 'discovery_signin',
      name: 'Sign in',
      path: '/login',
      type: 'public',
      purpose: `Sign in using ${d.authMethods.join(', ')}.`,
      userGoal: 'Access my private workspace',
      keyComponents: ['ManagedSignIn', 'AuthErrorState'],
    });
  const plan = discoveryArchitecture(draft);
  return {
    ...bp,
    pages,
    roadmap: plan.roadmap,
    testing: plan.testing,
    security: plan.security,
    frontend: {
      ...bp.frontend,
      componentTree: [
        {
          id: 'discovery_shell',
          name: 'AppShell',
          type: 'layout',
          description: `Responsive ${d.title} shell`,
          children: pages.map((p) => ({
            id: `${p.id}_screen`,
            name: p.name,
            type: 'page',
            description: p.purpose,
          })),
        },
      ],
    },
    backend: {
      ...bp.backend,
      endpoints: plan.endpoints,
      businessLogicServices: plan.features.map((feature, index) => ({
        name: `FeatureService${index + 1}`,
        responsibility: `Own validation, authorization and state changes for ${feature}.`,
      })),
    },
    database: {
      ...bp.database,
      tables: plan.tables,
      relationships: plan.relationships,
      sqlSchemaPreview: plan.tables
        .map(
          (table) =>
            `${table.name} {\n${table.fields.map((field) => `  ${field.name}: ${field.type} // ${field.description}`).join('\n')}\n}`,
        )
        .join('\n\n'),
    },
  };
}

export function discoveryPrompts(draft: DiscoveryDraft): GeneratedPrompt[] {
  const d = discover(draft),
    brief = discoveryBrief(draft);
  const plan = discoveryArchitecture(draft);
  const contracts = plan.tables
    .map(
      (table) =>
        `${table.name}: ${table.fields.map((field) => `${field.name}:${field.type}`).join(', ')}`,
    )
    .join('\n');
  const apiContracts = plan.endpoints
    .map((endpoint) => `${endpoint.method} ${endpoint.path}: ${endpoint.summary}`)
    .join('\n');
  const tasks: Array<[GeneratedPrompt['category'], string, string, string]> = [
    [
      'UI Component',
      'Frontend Build Prompt',
      d.frontend,
      `Build the ${d.platformText} experience with ${d.frontend}. Include ${d.features.join(', ')}. Cover responsive layouts, keyboard use, loading, empty, and failure states.`,
    ],
    [
      'API Route',
      'Backend API Prompt',
      d.backend,
      `${d.backend}. ${d.savesData || d.aiRequired || d.needsPayments ? 'Define validated contracts for the confirmed workflows, with bounded requests and least-privilege access.' : 'Keep this static first version free of a separate backend. Explain which later feature would justify one.'}`,
    ],
    [
      'Database & Schema',
      `${d.database.includes('Firestore') ? 'Firebase Setup' : 'Database Design'} Prompt`,
      d.database,
      d.savesData
        ? `Implement a reviewed ${d.database} persistence design for ${d.dataRequirements || d.workflow || d.features.join(', ')}. Proposed contracts:\n${contracts}\nRelationships: ${plan.relationships.map((relation) => `${relation.fromTable}.${relation.fromField} -> ${relation.toTable}.${relation.toField}`).join('; ')}. Verify foreign keys/ownership, unique constraints, indexes, deletion and access tests. Refine the proposal against the repository instead of blindly copying a template.`
        : 'Use public content and local UI state only. Do not add an application database.',
    ],
    [
      'API Route',
      'Authentication Prompt',
      d.needsLogin ? d.authMethods.join(', ') : 'Public access',
      d.needsLogin
        ? `Use managed ${d.authMethods.join(', ')} sign-in. Enforce record and organization access on the trusted backend/database, and test expired sessions and cross-account access.`
        : 'Keep public pages usable without accounts. Do not add login or auth-only routes.',
    ],
    [
      'API Route',
      'Tabo AI Integration Prompt',
      'Tabo AI / Google AI Studio',
      d.aiRequired
        ? `Implement ${d.aiCapabilities.join(', ')} through a trusted server. Prototype in Google AI Studio, validate model output, keep keys server-only, bound cost, and handle timeout/unavailability honestly.`
        : 'No AI capability is required for this version. Do not add a model dependency or request model credentials.',
    ],
    [
      'Debugging & Errors',
      'Testing Prompt',
      'Playwright + Vitest',
      `Exercise ${d.features.join(', ')} for ${d.users}. Include valid/invalid input, mobile and keyboard use, ${d.savesData ? 'persistence and ownership,' : 'static content and links,'} and ${d.aiRequired ? 'model failure and malformed responses.' : 'network failure where applicable.'}`,
    ],
    [
      'Debugging & Errors',
      'Security Audit Prompt',
      d.simple ? 'GitHub CodeQL + browser review' : 'OWASP ZAP + GitHub CodeQL',
      `Review ${draft.answers.security || 'privacy, least privilege, input validation and safe secrets'}. ${d.onlinePayments ? 'Verify payment webhook signatures and idempotency; never store card data.' : d.needsPayments ? 'Verify only an authorized fulfillment actor can mark a cash payment collected.' : ''} ${d.uploads ? 'Restrict upload type/size, access and retention.' : ''} ${d.domain === 'saas' ? 'Test isolation between organizations and projects.' : ''}`,
    ],
    [
      'Project Scaffolding',
      'Deployment Prompt',
      d.deployment,
      `Deploy to ${d.deployment}. Explain any separate backend, database and storage hosting required. Include build settings, environment scopes, smoke checks, monitoring and rollback. Do not claim release or readiness without evidence.`,
    ],
  ];
  return tasks.map(([category, title, targetTool, task], i) => ({
    id: `discovery_prompt_${i}`,
    category,
    title,
    targetTool,
    contextSummary: `${d.title}: ${draft.answers.goal || draft.answers.idea}`,
    promptContent: `Work on the existing ${d.title} project. Inspect its files and preserve unrelated functionality.\n\nCONFIRMED DISCOVERY\n${brief}\n\nPROPOSED API CONTRACTS\n${apiContracts || 'No separate API required for this scope.'}\n\nTASK\n${task}\n\nDESIGN & CONSTRAINTS\n${
      Object.entries(draft.details)
        .filter(([, v]) => v)
        .map(([k, v]) => `${k}: ${v}`)
        .join('\n') || 'Follow the existing product design.'
    }\n\nReturn scoped implementation, integration steps, verification, and failure handling. Label assumptions. Never invent credentials or claim unverified work is complete.`,
  }));
}

export function projectFromDiscovery(
  draft: DiscoveryDraft,
  ownerId: string,
  raw?: Record<string, any>,
): Project {
  const d = discover(draft),
    request = discoveryRequest(draft);
  const plan = discoveryArchitecture(draft);
  const recommendations = discoveryRecommendations(draft);
  const base = generateCustomBlueprint(
    d.title,
    draft.answers.idea || '',
    d.experience,
    d.platform,
    d.stack,
  );
  const bp = raw
    ? transformGeminiResponseToBlueprint(raw, {
        title: d.title,
        idea: draft.answers.idea || '',
        experienceLevel: d.experience,
        targetPlatform: d.platform,
        techStackPreference: d.stack,
      })
    : fallbackStructure(base.blueprint, draft);
  // Existing specialization and guidance remain the canonical workspace adapters.
  const project = specializeProject({
    ...base,
    id: draft.id,
    ownerId,
    title: d.title,
    needsLogin: d.needsLogin,
    needsAI: d.aiRequired,
    needsPayments: d.needsPayments,
    needsRealtime: d.needsRealtime,
    blueprint: bp,
  });
  const blueprint = project.blueprint;
  if (!raw) {
    // Keep the approved domain contracts instead of generic domain guesses from
    // the legacy fallback specializer (e.g. "campus" must not turn food orders into issues).
    blueprint.security = plan.security;
    blueprint.testing = plan.testing;
  }
  const staticOnly = !d.savesData && !d.aiRequired && !d.needsPayments;
  blueprint.overview = {
    ...blueprint.overview,
    summary: `${draft.answers.idea}. ${draft.answers.goal || ''}`.trim(),
    targetUser: d.users,
    recommendedStack: {
      ...blueprint.overview.recommendedStack,
      frontend: d.frontend,
      backend: d.backend,
      database: d.database,
      auth: d.needsLogin ? d.authMethods.join(', ') : 'No login required',
    },
    keyArchitectureHighlights: [
      ...d.features,
      ...(draft.answers.workflow ? [draft.answers.workflow] : []),
      `${d.deployment} deployment`,
      ...(d.uploads ? ['Uploads: validate file types, size, access and retention'] : []),
      ...(d.notifications ? ['Notifications: opt-in delivery and private payloads'] : []),
    ],
    mentorNoteForBeginner: `${raw ? 'AI-enriched blueprint based on your discovery.' : 'Live AI enrichment was unavailable or returned an invalid response. This is a local, deterministic blueprint based on your discovery; review recommendations before implementation.'} ${blueprint.overview.mentorNoteForBeginner}`,
  };
  blueprint.frontend.recommendedFramework = d.frontend;
  blueprint.frontend.rationale = recommendations.find((item) => item.area === 'Frontend')!.reason;
  blueprint.backend.authStrategy = d.needsLogin
    ? `Managed ${d.authMethods.join(', ')}; enforce actor and record authorization on every private operation.`
    : 'Public routes; validate and rate-limit writes. No unnecessary account flow.';
  blueprint.backend.backendFramework = d.backend;
  blueprint.database = {
    ...blueprint.database,
    databaseEngine: d.savesData ? (d.database as Blueprint['database']['databaseEngine']) : 'None',
    databaseRationale: d.savesData
      ? `Recommended for ${d.dataRequirements || d.workflow || d.features.join(', ')}. Confirm schema and access rules against the feature requirements.`
      : 'The first version only needs public content and UI state.',
    ...(!d.savesData
      ? { tables: [], relationships: [], sqlSchemaPreview: '// No application database required.' }
      : {}),
  };
  if (staticOnly)
    blueprint.backend = { ...blueprint.backend, endpoints: [], businessLogicServices: [] };
  blueprint.authentication = {
    ...blueprint.authentication,
    needed: d.needsLogin,
    methods: d.authMethods,
    userRoles: d.needsLogin ? d.users.split(/[,;&]+/).map((s) => s.trim()) : [],
    protectedPages: d.needsLogin
      ? blueprint.pages.filter((p) => p.type !== 'public').map((p) => p.path)
      : [],
  };
  if (!d.needsLogin)
    blueprint.pages = blueprint.pages
      .filter((p) => !/sign.?in|sign.?up|auth|login/i.test(p.name))
      .map((p) => ({ ...p, type: 'public' }));
  blueprint.promptGenerator = discoveryPrompts(draft);
  blueprint.geminiData = {
    ...(blueprint.geminiData || {}),
    coreFeatures: d.features,
    targetUsers: [d.users],
    discovery: {
      version: 1,
      answers: draft.answers,
      details: draft.details,
      ...(draft.intake ? { intake: draft.intake } : {}),
      brief: discoveryBrief(draft),
      generation: raw ? 'ai-enriched' : 'local-fallback',
      extractedFacts: d.facts,
      recommendations,
      proposedArchitecture: {
        tables: plan.tables,
        relationships: plan.relationships,
        buildOrder: plan.buildOrder,
      },
    },
    frontend: {
      ...(blueprint.geminiData?.frontend || {}),
      validation: ['Validate required fields and show recoverable errors'],
    },
    uiux: {
      ...(blueprint.geminiData?.uiux || {}),
      responsiveRequirements: ['Support phone, tablet and desktop layouts without overflow'],
    },
  };
  blueprint.deployment.primaryPlatform = {
    ...blueprint.deployment.primaryPlatform,
    name: d.deployment,
    cost: 'Check current provider pricing, usage limits and regional availability.',
    recommendedTier: 'Development environment first; size production from measured usage.',
    envVarsRequired: [
      ...(d.savesData || d.needsLogin
        ? d.stack === 'nextjs_supabase'
          ? ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY']
          : d.database.includes('Firestore') || d.needsLogin
            ? ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_PROJECT_ID']
            : ['DATABASE_URL']
        : []),
      ...(d.aiRequired ? ['GOOGLE_API_KEY (server only)'] : []),
    ],
    setupSteps: [
      `Build ${d.title} with ${d.frontend}.`,
      `Configure ${d.deployment} for ${d.backend}.`,
      ...(d.savesData ? [`Provision ${d.database} and deploy least-privilege access rules.`] : []),
      'Configure public browser identifiers separately from server secrets.',
      'Run functional smoke checks and verify rollback before release.',
    ],
  };
  blueprint.deployment.databasePlatform = {
    ...blueprint.deployment.databasePlatform,
    name: d.database,
    setupSteps: d.savesData
      ? [
          `Provision ${d.database}.`,
          'Apply the reviewed schema, access rules and indexes.',
          'Verify backup, deletion and cross-account access behavior.',
        ]
      : ['No database to provision.'],
    envVarsRequired: d.savesData
      ? d.database.includes('Firestore')
        ? ['FIREBASE_PROJECT_ID']
        : d.database.includes('PostgreSQL')
          ? ['DATABASE_URL (server only)']
          : ['MONGODB_URI (server only)']
      : [],
  };
  blueprint.buildGuidance = undefined;
  const final = ensureBuildGuidance(project);
  if (staticOnly && final.blueprint.buildGuidance) {
    const guidance = final.blueprint.buildGuidance;
    guidance.phases = guidance.phases.filter(
      (p) => !['database', 'backend', 'integration', 'authentication'].includes(p.id),
    );
    guidance.buildOrder = [
      'Project setup',
      'Public pages and navigation',
      'Responsive frontend',
      'Testing',
      'Security review',
      'Deployment',
    ];
    guidance.environmentVariables = [];
    guidance.firstVerticalSlice = {
      title: `${d.title}: first public journey`,
      why: 'Verify the core public experience before adding features.',
      flow: ['Open page', 'Explore content', 'Use the main call to action'],
      verification: [
        'Verify public content, links and call to action.',
        'Check mobile layout and keyboard access.',
        'Check for browser errors.',
      ],
    };
    const validTaskIds = new Set(
      guidance.phases.flatMap((p) => p.steps.map((s) => s.roadmapTaskId)),
    );
    final.blueprint.roadmap = final.blueprint.roadmap
      .map((p) => ({
        ...p,
        tasks: p.tasks.filter((t) =>
          t.source === 'Build Guidance'
            ? validTaskIds.has(t.id)
            : !/database|backend|auth|jwt|schema/i.test(`${t.title} ${t.description}`),
        ),
      }))
      .filter((p) => p.tasks.length);
  }
  const guidance = final.blueprint.buildGuidance;
  if (guidance) {
    guidance.buildOrder = plan.buildOrder;
    guidance.firstVerticalSlice.title = `${d.title}: ${plan.features[0]}`;
    guidance.firstVerticalSlice.why = `Verify the first confirmed user outcome before expanding into ${plan.features.slice(1).join(', ') || 'additional scope'}.`;
    // Keep provider-specific configuration consistent with the reviewed stack.
    if (d.savesData && d.stack === 'nextjs_supabase')
      guidance.environmentVariables = guidance.environmentVariables.filter(
        (variable) => !variable.name.startsWith('VITE_FIREBASE_'),
      );
  }
  final.blueprint.aiTools = recommendations.map((decision, index) => ({
    id: `discovery_tool_${index}`,
    name: decision.name,
    category:
      decision.area === 'AI'
        ? 'chat_reasoning'
        : ['Database', 'Backend', 'Deployment'].includes(decision.area)
          ? 'backend_platform'
          : decision.area === 'Design' || decision.area === 'Frontend'
            ? 'ui_scaffolding'
            : 'code_editor',
    badge: 'Recommended',
    bestFor: decision.area,
    beginnerFriendliness: 4,
    pricingInfo: 'Check current provider pricing and limits.',
    howToStart: [
      decision.reason,
      decision.tradeoff,
      `Use the confirmed requirements and prompts for ${d.title}.`,
    ],
    beginnerPromptTips: request.mustHaveFeatures,
    recommendedWorkflowOrder: index + 1,
  }));
  final.blueprint.roadmap = []; // New discovery: the shared plan supplies the complete roadmap once.
  return applyProductPlan(final, requirementsFromDiscovery(draft), draft.selections);
}

export const validGeneratedBlueprint = (value: unknown): value is Record<string, any> =>
  Boolean(
    value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      typeof (value as any).summary === 'string' &&
      Array.isArray((value as any).pages) &&
      (value as any).pages.some((p: any) => p && typeof p.name === 'string'),
  );
