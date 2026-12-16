import type {
  ApiEndpoint,
  Blueprint,
  DbField,
  DbTable,
  RoadmapPhase,
  SecurityGuideline,
  TestCaseItem,
} from '../../types/blueprint';
import { discover, type DiscoveryDraft } from './discoveryEngine';

type FieldSpec = [name: string, type: string, description: string, reference?: string];
export interface ToolDecision {
  area: string;
  name: string;
  reason: string;
  tradeoff: string;
}
export function discoveryRecommendations(draft: DiscoveryDraft): ToolDecision[] {
  const d = discover(draft);
  return [
    {
      area: 'Frontend',
      name: d.frontend,
      reason: d.simple
        ? 'A public content-led site benefits from a small, fast frontend.'
        : d.domain === 'saas'
          ? 'Organization workspaces, feedback boards and team dashboards fit a routed React application.'
          : `Supports the ${d.platformText.toLowerCase()} workflows you described: ${d.features.slice(0, 2).join(', ') || draft.answers.idea}.`,
      tradeoff:
        d.stack === 'nextjs_supabase'
          ? 'Server rendering and server routes add deployment concepts to learn.'
          : 'A separate backend is needed for private AI calls or privileged operations.',
    },
    {
      area: 'Backend',
      name: d.backend,
      reason:
        d.savesData || d.aiRequired || d.needsPayments
          ? `${d.aiRequired ? 'Model calls, ' : ''}${d.needsPayments ? 'payment handling, ' : ''}validation and access checks belong behind a trusted boundary.`
          : 'The first version has public content and no privileged application operations.',
      tradeoff:
        d.savesData || d.aiRequired
          ? 'Keep browser configuration separate from server credentials.'
          : 'Add a backend later only when a real feature needs one.',
    },
    {
      area: 'Database',
      name: d.database,
      reason: !d.savesData
        ? 'You do not need stored application records for this scope.'
        : d.domain === 'saas'
          ? 'Organizations, memberships, projects, feedback and votes have explicit relationships; PostgreSQL supports those constraints.'
          : d.domain === 'delivery'
            ? 'Restaurants, menus, order items and payments need consistent relationships and transactional order updates.'
            : `Stores ${d.dataRequirements || d.features.join(', ')}${d.needsRealtime ? ' with live updates where required' : ''}.`,
      tradeoff: !d.savesData
        ? 'A future saved-content feature would change this decision.'
        : d.database.includes('Firestore')
          ? 'Plan indexes and ownership rules; cross-collection joins require data-model planning.'
          : 'Define foreign keys, scoped access policies and migrations before writing production data.',
    },
    ...(d.aiRequired
      ? [
          {
            area: 'AI',
            name: 'Tabo AI / Google AI Studio',
            reason: `Prototype ${d.aiCapabilities.join(', ')} with the content and goals from your brief.`,
            tradeoff: d.aiCapabilities.some((c) => /rag|search/i.test(c))
              ? 'Retrieval needs an ingestion pipeline, citations, access checks and protection against prompt injection.'
              : 'Model outputs need validation, bounded usage, timeout handling and an honest fallback.',
          },
        ]
      : []),
    {
      area: 'Design',
      name: d.simple ? 'Figma' : 'Figma / Stitch',
      reason: `Map the ${d.features.length || 'core'} first-version journeys before implementing all screens.`,
      tradeoff:
        'Use designs as reviewed references; generated UI still needs accessibility and responsive checks.',
    },
    {
      area: 'Testing',
      name: 'Playwright + Vitest',
      reason: `Test ${d.features.slice(0, 2).join(' and ') || 'the main user journey'}, plus failed requests${d.savesData ? ', saved data and access boundaries' : ''}.`,
      tradeoff: 'A passing UI smoke test does not establish production security or correctness.',
    },
    {
      area: 'Security',
      name: d.simple ? 'GitHub CodeQL' : 'OWASP ZAP + GitHub CodeQL',
      reason:
        d.domain === 'saas'
          ? 'Review organization isolation, membership roles, public feedback exposure and privileged operations.'
          : d.domain === 'delivery'
            ? 'Review customer/vendor/driver access, order totals, location privacy and payment callbacks.'
            : `Review ${d.privacy || (d.uploads ? 'private uploads, retention and access control' : 'input validation, private data and safe credentials')}.`,
      tradeoff: 'Automated scans complement authorization tests and manual review.',
    },
    {
      area: 'Deployment',
      name: d.deployment,
      reason:
        draft.answers.deployment || d.facts.deployment
          ? 'Matches the deployment preference in your discovery.'
          : d.simple
            ? 'A static-first deployment keeps the initial release small.'
            : `Matches ${d.frontend} with ${d.backend} and ${d.database}.`,
      tradeoff:
        'Confirm runtime compatibility, billing, environment scopes and rollback before publishing.',
    },
  ];
}

/** Proposed contracts, not existing database state. These are shared by review,
 * local generation and coding prompts so the user approves the actual plan. */
export function discoveryArchitecture(draft: DiscoveryDraft) {
  const d = discover(draft);
  const text = `${draft.answers.idea} ${d.features.join(' ')} ${d.workflow} ${d.dataRequirements}`;
  const specs: Record<string, FieldSpec[]> = {};
  const add = (name: string, fields: FieldSpec[]) => {
    specs[name] = fields;
  };
  if (d.savesData) {
    if (d.needsLogin)
      add('users', [
        ['displayName', 'string', 'Public-facing display name'],
        ['email', 'string', 'Private email from the identity provider'],
      ]);
    if (d.domain === 'delivery') {
      add('restaurants', [
        ['name', 'string', 'Restaurant name'],
        ['vendorId', 'string', 'Authorized restaurant operator', 'users'],
        ['address', 'string', 'Restaurant address'],
        ['isOpen', 'boolean', 'Whether orders are accepted'],
      ]);
      add('menu_items', [
        ['restaurantId', 'string', 'Owning restaurant', 'restaurants'],
        ['name', 'string', 'Menu item name'],
        ['priceMinorUnits', 'number', 'Price in integer minor currency units'],
        ['currency', 'string', 'ISO currency code'],
        ['available', 'boolean', 'Current availability'],
      ]);
      add('orders', [
        ['customerId', 'string', 'Customer placing the order', 'users'],
        ['restaurantId', 'string', 'Fulfilling restaurant', 'restaurants'],
        ['status', 'string', 'Validated order-state transition'],
        ['totalMinorUnits', 'number', 'Server-calculated total'],
        ['currency', 'string', 'ISO currency code'],
        ...(/delivery|maps|location/i.test(d.workflow)
          ? [['deliveryAddress', 'string', 'Private delivery destination'] as FieldSpec]
          : []),
      ]);
      add('order_items', [
        ['orderId', 'string', 'Parent order', 'orders'],
        ['menuItemId', 'string', 'Selected menu item', 'menu_items'],
        ['quantity', 'number', 'Validated positive quantity'],
        ['unitPriceMinorUnits', 'number', 'Server-side price snapshot'],
      ]);
      if (/delivery|driver|tracking/i.test(d.workflow))
        add('delivery_assignments', [
          ['orderId', 'string', 'Assigned order', 'orders'],
          ['driverId', 'string', 'Authorized delivery partner', 'users'],
          ['status', 'string', 'Assignment state'],
          [
            'lastLocation',
            'geopoint',
            'Location restricted to the active delivery; expire after fulfillment',
          ],
        ]);
    } else if (d.domain === 'study') {
      add('study_content', [
        ['title', 'string', 'Study material title'],
        ['subject', 'string', 'Subject or course'],
        [
          'sourceType',
          'string',
          d.uploads ? 'Validated upload or typed content' : 'Lesson or typed content',
        ],
        ...(d.uploads
          ? [
              [
                'storagePath',
                'string',
                'Private object-storage reference; store files outside document records',
              ] as FieldSpec,
            ]
          : []),
      ]);
      add('study_sessions', [
        ['contentId', 'string', 'Source content', 'study_content'],
        ['question', 'string', 'Learner question'],
        ['answer', 'string', 'Validated assistant explanation'],
        ['citations', 'array', 'Source references where retrieval is used'],
      ]);
      if (/quiz|practice|flashcard/i.test(text))
        add('practice_attempts', [
          ['contentId', 'string', 'Studied material', 'study_content'],
          ['answers', 'array', 'Submitted practice answers'],
          ['score', 'number', 'Validated score'],
          ['feedback', 'string', 'Review guidance'],
        ]);
      if (/progress|revision|track/i.test(text))
        add('learning_progress', [
          ['contentId', 'string', 'Studied material', 'study_content'],
          ['completion', 'number', 'Progress in a bounded range'],
          ['lastPracticedAt', 'timestamp', 'Latest practice time'],
        ]);
    } else if (d.domain === 'interview') {
      add('interview_sessions', [
        ['interviewType', 'string', 'Technical, behavioral or selected interview focus'],
        ['interactionMode', 'string', 'Text or voice as requested'],
        ['status', 'string', 'Practice session state'],
      ]);
      add('interview_responses', [
        ['sessionId', 'string', 'Parent practice session', 'interview_sessions'],
        ['question', 'string', 'Interview question'],
        ['answer', 'string', 'Candidate response'],
        ['durationSeconds', 'number', 'Optional response duration'],
      ]);
      add('evaluations', [
        ['sessionId', 'string', 'Evaluated session', 'interview_sessions'],
        ['responseId', 'string', 'Evaluated response', 'interview_responses'],
        ['criteria', 'array', 'Explicit evaluation rubric'],
        ['score', 'number', 'Bounded rubric score'],
        ['feedback', 'string', 'Actionable improvement feedback'],
      ]);
    } else if (d.domain === 'saas') {
      add('organizations', [
        ['name', 'string', 'Organization name'],
        ['createdBy', 'string', 'Organization creator', 'users'],
      ]);
      add('memberships', [
        ['organizationId', 'string', 'Organization scope', 'organizations'],
        ['userId', 'string', 'Member identity', 'users'],
        ['role', 'string', 'Owner, admin or member; enforce trusted role changes'],
      ]);
      add('projects', [
        ['organizationId', 'string', 'Owning organization', 'organizations'],
        ['name', 'string', 'Product or project name'],
      ]);
      add('feedback', [
        ['organizationId', 'string', 'Tenant scope', 'organizations'],
        ['projectId', 'string', 'Target product', 'projects'],
        ['authorId', 'string', 'Submitting identity when signed in', 'users'],
        ['title', 'string', 'Feedback headline'],
        ['body', 'string', 'Customer feedback'],
        ['status', 'string', 'Triage or roadmap state'],
      ]);
      if (/vote|voting|prioriti/i.test(text))
        add('votes', [
          ['organizationId', 'string', 'Tenant scope', 'organizations'],
          ['feedbackId', 'string', 'Voted feedback', 'feedback'],
          ['userId', 'string', 'Voter; one vote per user and item', 'users'],
        ]);
    } else {
      const names = d.dataRequirements
        .split(/[,;]+/)
        .map((s) =>
          s
            .trim()
            .replace(/^(save|store|upload)\s+/i, '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '_'),
        )
        .filter((s) => s && s.length < 40 && !/^(profiles?|users?)$/.test(s))
        .slice(0, 4);
      for (const name of names.length ? names : ['entries'])
        add(name, [
          ['title', 'string', `Human-readable ${name.replace(/_/g, ' ')} title`],
          ['content', 'string', `Content supporting ${d.features.join(', ')}`],
        ]);
    }
    if (d.needsPayments)
      add(
        d.domain === 'saas' ? 'subscriptions' : 'payments',
        !d.onlinePayments
          ? [
              ['orderId', 'string', 'Related order', 'orders'],
              ['method', 'string', 'Cash or pay-on-delivery method'],
              ['collectedMinorUnits', 'number', 'Amount collected by an authorized actor'],
              ['status', 'string', 'Uncollected or confirmed collected'],
            ]
          : d.domain === 'saas'
            ? [
                ['organizationId', 'string', 'Subscribing organization', 'organizations'],
                ['providerSubscriptionId', 'string', 'Trusted provider identifier'],
                ['plan', 'string', 'Reviewed plan'],
                ['status', 'string', 'State from verified provider events'],
              ]
            : [
                ['orderId', 'string', 'Related order', 'orders'],
                ['providerPaymentId', 'string', 'Trusted provider transaction identifier'],
                ['amountMinorUnits', 'number', 'Server-calculated amount'],
                ['status', 'string', 'State from verified provider events'],
              ],
      );
  }
  const names = new Set(Object.keys(specs));
  const tables: DbTable[] = Object.entries(specs).map(([name, fields]) => ({
    id: `discovery_${name}`,
    name,
    description: `Proposed ${name.replace(/_/g, ' ')} for ${d.title}. ${d.domain === 'saas' && name !== 'users' ? 'Enforce organization membership on every access.' : d.needsLogin ? 'Access must match the relevant owner or authorized role.' : 'Restrict writes to trusted operations; public access does not imply public mutation.'}`,
    fields: [
      { name: 'id', type: 'string', isPrimary: true, description: 'Unique record identifier' },
      ...(d.needsLogin &&
      name !== 'users' &&
      !fields.some((f) => f[0] === 'organizationId' || f[0] === 'customerId' || f[0] === 'vendorId')
        ? [
            {
              name: 'ownerId',
              type: 'string',
              isForeign: true,
              description:
                'Owning identity; never accept a client-supplied owner without verification',
            },
          ]
        : []),
      ...fields.map(([name, type, description, reference]) => ({
        name,
        type,
        description,
        isForeign: Boolean(reference),
      })),
      { name: 'createdAt', type: 'timestamp', description: 'Trusted creation timestamp' },
    ],
    sampleRow: Object.fromEntries([
      ['id', `${name}_example`],
      ...fields.map(([name, type]) => [
        name,
        type === 'number' ? 0 : type === 'boolean' ? false : type === 'array' ? [] : `<${name}>`,
      ]),
    ]),
  }));
  const relationships: Blueprint['database']['relationships'] = Object.entries(specs).flatMap(
    ([name, fields]) =>
      fields
        .filter((f) => f[3] && names.has(f[3]))
        .map(([field, , , reference]) => ({
          fromTable: name,
          fromField: field,
          toTable: reference!,
          toField: 'id',
          type: '1:N' as const,
        })),
  );
  const endpoints: ApiEndpoint[] = tables
    .filter((t) => t.name !== 'users')
    .flatMap((table) => [
      {
        id: `list_${table.name}`,
        method: 'GET' as const,
        path: `/api/${table.name}`,
        summary: `List bounded ${table.name} visible to the current ${d.domain === 'saas' ? 'organization member' : 'authorized actor'}.`,
        authRequired: d.needsLogin,
        responsePayload: '{ "data": [], "nextCursor": null }',
        commonErrors: [
          '400 invalid query',
          ...(d.needsLogin ? ['401 authentication required', '403 wrong owner or role'] : []),
        ],
      },
      {
        id: `create_${table.name}`,
        method: 'POST' as const,
        path: `/api/${table.name}`,
        summary: `Create validated ${table.name}; derive privileged fields on the server${table.name === 'payments' || table.name === 'subscriptions' ? ' from a verified provider event' : ''}.`,
        authRequired: d.needsLogin,
        requestPayload: JSON.stringify(
          Object.fromEntries(
            table.fields
              .filter((f) => !['id', 'createdAt', 'ownerId', 'status'].includes(f.name))
              .map((f) => [f.name, `<${f.type}>`]),
          ),
        ),
        responsePayload: '{ "id": "created_id", "success": true }',
        commonErrors: ['400 invalid fields', '403 access denied', '409 duplicate operation'],
      },
    ]);
  if (d.aiRequired)
    endpoints.push({
      id: 'discovery_ai',
      method: 'POST',
      path: '/api/assistant',
      summary: `Run ${d.aiCapabilities.join(', ')} using authorized project content.`,
      authRequired: d.needsLogin,
      requestPayload: '{ "message": "...", "contextIds": [] }',
      responsePayload: '{ "answer": "...", "citations": [] }',
      commonErrors: [
        '400 invalid input',
        '403 inaccessible content',
        '429 usage limit',
        '503 model unavailable',
      ],
    });
  for (const endpoint of endpoints) {
    if (endpoint.method !== 'POST' || !['/api/payments', '/api/subscriptions'].includes(endpoint.path)) continue;
    endpoint.path = d.onlinePayments ? '/api/billing/checkout' : '/api/orders/:orderId/cash-collection';
    endpoint.summary = d.onlinePayments ? 'Authorize the payer, calculate the amount on the server and create a provider checkout session. Do not mark an order paid from the browser.' : 'Allow an authorized fulfillment actor to record cash collection against the correct order.';
    endpoint.authRequired = true;
    endpoint.requestPayload = d.onlinePayments ? '{ "orderIdOrPlanId": "..." }' : '{ "collectedMinorUnits": 0 }';
    endpoint.responsePayload = d.onlinePayments ? '{ "checkoutUrl": "..." }' : '{ "success": true }';
  }
  if (d.onlinePayments) endpoints.push({ id: 'billing_webhook', method: 'POST', path: '/api/billing/webhook', summary: 'Verify the provider signature, amount and event ID before applying an idempotent payment or subscription state transition.', authRequired: false, requestPayload: 'Provider-signed event body; signature verification is required', responsePayload: '{ "received": true }', commonErrors: ['400 invalid signature or amount', '409 duplicate event safely acknowledged'] });
  const featureList = d.features.length
    ? d.features
    : [draft.answers.idea || 'The primary user journey'];
  const roadmap: RoadmapPhase[] = [
    {
      id: 'discovery_foundations',
      phaseNumber: 1,
      phaseName: 'Foundations for the confirmed scope',
      summary: `Set up ${d.frontend}${d.savesData ? `, ${d.database}` : ''}${d.needsLogin ? ` and ${d.authMethods.join(', ')} sign-in` : ''}.`,
      estimatedHoursTotal: 0,
      tasks: [],
    },
    {
      id: 'discovery_mvp',
      phaseNumber: 2,
      phaseName: 'Build the first useful version',
      summary: `Deliver the features confirmed for ${d.users}.`,
      estimatedHoursTotal: featureList.length * 4,
      tasks: featureList.map((feature, i) => ({
        id: `discovery_feature_${i}`,
        title: feature,
        description: `Implement ${feature} for ${d.users}, with validation, access checks and visible failure states.`,
        estimatedHours: 4,
        completed: false,
        criticalBeginnerPitfall: 'Treat this as a planning estimate, not implementation evidence.',
        deliverable: `A working ${feature} journey`,
        definitionOfDone: `The intended user can complete ${feature} and recover from failed requests.`,
        verificationMethod: `Exercise ${feature} with valid and invalid input, then reload${d.savesData ? ' and verify persisted state' : ''}.`,
        source: 'Original Blueprint',
      })),
    },
    {
      id: 'discovery_release',
      phaseNumber: 3,
      phaseName: 'Verify and release',
      summary: `Review access boundaries and deploy to ${d.deployment}.`,
      estimatedHoursTotal: 0,
      tasks: [],
    },
  ];
  const testing: TestCaseItem[] = featureList.map((feature, i) => ({
    id: `discovery_test_${i}`,
    title: `${feature}: complete user journey`,
    type: 'Manual Smoke Test',
    steps: [
      `Start as ${d.users}.`,
      `Exercise ${feature}.`,
      'Try invalid input or a failed request.',
      ...(d.savesData ? ['Reload and check the saved result and access rules.'] : []),
    ],
    expectedResult: `${feature} works for the intended actor, with understandable errors and no unrelated data exposure.`,
  }));
  if (d.domain === 'saas')
    testing.push({
      id: 'tenant_isolation',
      title: 'Organization and project isolation',
      type: 'Edge Case',
      steps: [
        'Create feedback in organization A.',
        'Use a member of organization B to request the same project and feedback IDs.',
        'Attempt a cross-organization write and role escalation.',
      ],
      expectedResult:
        'Reads and writes are denied across organizations; privileged membership changes require an authorized actor.',
    });
  if (d.onlinePayments)
    testing.push({
      id: 'payment_idempotency',
      title: 'Payment verification and duplicate events',
      type: 'API Test (Curl/Fetch)',
      steps: [
        'Reject an unverified payment callback.',
        'Deliver a valid provider event twice.',
        'Compare order/subscription state and amounts.',
      ],
      expectedResult:
        'Only verified events update payment state; repeated events cannot double charge or duplicate fulfillment.',
    });
  const security: SecurityGuideline[] = [
    {
      id: 'discovery_access',
      category: 'Database Safety',
      title:
        d.domain === 'saas'
          ? 'Enforce organization membership on every record'
          : 'Enforce actor-specific data access',
      doThis:
        d.domain === 'saas'
          ? 'Check organization membership and role for every project, feedback and billing operation.'
          : 'Authorize the current actor against each record and mutation; keep public data separate from private content.',
      neverDoThis: 'Do not trust an owner, organization or role supplied by the browser.',
      codeGood: 'const actor = await verifyIdentity(request); await authorize(actor, resource);',
      codeBad: 'await save({ ...request.body });',
      explanation: `Protect ${tables.map((t) => t.name).join(', ') || 'the public application boundary'} according to the confirmed workflows.`,
    },
  ];
  if (d.aiRequired)
    security.push({
      id: 'discovery_ai_security',
      category: 'Environment Variables',
      title: 'Keep model calls and credentials on the server',
      doThis:
        'Validate inputs and outputs, restrict context to authorized content, bound usage and redact secrets.',
      neverDoThis: 'Never expose a model key in VITE_ or NEXT_PUBLIC_ variables.',
      codeGood: 'await serverModel.generate(validatedInput);',
      codeBad: 'const key = import.meta.env.VITE_GOOGLE_API_KEY;',
      explanation: `The ${d.aiCapabilities.join(', ')} feature needs a trusted model boundary and safe error behavior.`,
    });
  const firstFeature = featureList[0];
  const buildOrder = [
    `Set up ${d.frontend}`,
    ...(d.needsLogin ? [`Connect ${d.authMethods.join(', ')} and access rules`] : []),
    ...(d.savesData
      ? [
          `Model ${tables
            .slice(0, 3)
            .map((t) => t.name)
            .join(', ')}`,
        ]
      : []),
    `Deliver ${firstFeature}`,
    ...featureList.slice(1).map((f) => `Add ${f}`),
    'Verify failure and authorization cases',
    `Deploy to ${d.deployment}`,
  ];
  return {
    tables,
    relationships,
    endpoints,
    roadmap,
    testing,
    security,
    buildOrder,
    features: featureList,
  };
}
