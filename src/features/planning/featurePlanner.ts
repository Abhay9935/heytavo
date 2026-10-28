import { featureSchema } from "./featureSchema";
import type { Project, DbTable, DbField } from "../../types/blueprint";
import type {
  BuildTask,
  ProjectRequirements,
  ToolCategory,
  ToolSelections,
} from "../../types/projectRequirements";
import type {
  FeatureDraft,
  FeatureImplementation,
  FeatureJob,
  FeatureFile,
} from "../../types/featureImplementation";
import { getProductPlan } from "../../project/productPlan";
import { requirementId } from "../../project/requirements";
import {
  frontendPagePath,
  serverLayout,
} from "../../project/implementationPaths";
import { recommendTools, marketTools } from "../../project/toolCatalog";
import { featureRecipes } from "./featureRecipes";
import { featureKind } from "./featureDiscovery";
const unique = (values: string[]) => [...new Set(values.filter(Boolean))];
const yes = (s = "") =>
  !/^(no|without)\b/i.test(s) && /yes|history|previous|recommend/i.test(s);
const field = (name: string, type: string, description: string): DbField => ({
  name,
  type,
  description,
  isNullable: false,
  ...(name === "id" ? { isPrimary: true } : {}),
});
export function featureRequirements(
  project: Project,
  draft: FeatureDraft,
): ProjectRequirements {
  const original = getProductPlan(project, false).requirements,
    r = structuredClone(original),
    kind = featureKind(draft.request),
    recipe = featureRecipes[kind],
    text = draft.request.toLowerCase();
  const persist =
    recipe.persist ||
    (kind === "resume" &&
      (yes(draft.answers.history) ||
        (/history|save.*analys/i.test(text) &&
          !/no.*sav|without.*history/i.test(text))));
  if (!r.mustHaveFeatures.some((f) => f.id === draft.id))
    r.mustHaveFeatures.push({
      id: draft.id,
      name: recipe.name,
      priority: "must",
      origin: "requested",
      outcome: draft.request,
    });
  if (
    persist &&
    recipe.entity &&
    !r.dataRequirements.some((d) => d.name === recipe.entity)
  )
    r.dataRequirements.push({
      name: recipe.entity,
      purpose: recipe.purpose,
      owner: recipe.private
        ? "Verified owner or authorized member"
        : "Authorized publisher",
      private: recipe.private,
      retention: "Define retention and user deletion before release.",
    });
  if (recipe.private && !r.authentication.required)
    r.authentication = {
      required: true,
      methods:
        kind === "authentication" &&
        !/^Recommended:/.test(draft.answers.methods || "")
          ? [draft.answers.methods || "Email/password"]
          : ["Email/password"],
      publicAccess: original.authentication.publicAccess,
      rationale: `Protect ${recipe.name} and its private resources.`,
      origin: "recommended",
    };
  if (kind === "authentication" && /google|github/i.test(draft.request))
    r.authentication.methods = unique([
      ...r.authentication.methods,
      ...(/google/i.test(draft.request) ? ["Google"] : []),
      ...(/github/i.test(draft.request) ? ["GitHub"] : []),
    ]);
  if (
    kind === "authentication" &&
    draft.answers.methods &&
    !/^Recommended:/.test(draft.answers.methods)
  )
    r.authentication.methods = [draft.answers.methods];
  if (kind === "admin" && !r.userRoles.some((u) => /admin|owner/i.test(u.name)))
    r.userRoles.push({
      id: "feature_administrator",
      name: "Administrator",
      goal: "Perform explicitly authorized administration",
      permissions: [
        "Manage only assigned workspace resources; role grants require a trusted privileged operation",
      ],
    });
  if (recipe.ai && !r.aiRequirements.some((a) => a.id === draft.id))
    r.aiRequirements.push({
      id: draft.id,
      capability: recipe.name,
      context: [
        draft.request,
        ...(kind === "resume"
          ? [
              "Only this owner’s extracted resume text and optionally supplied job description",
            ]
          : [
              draft.answers.signals ||
                "Only permitted project content and consented signals",
            ]),
      ],
      output: recipe.output,
      validation:
        kind === "resume"
          ? "Validate score in 0–100, bounded lists, evidence and uncertainty; reject malformed JSON."
          : "Validate structured candidate IDs and explanations; reject inaccessible or invented resources.",
      fallback:
        kind === "recommendations"
          ? "Use an explicit deterministic ordering of authorized items."
          : "Preserve the request, show unavailable status and allow a safe retry; never invent feedback.",
    });
  if (recipe.uploads)
    r.uploads = {
      enabled: true,
      purpose: `Validated files for ${recipe.name}`,
    };
  if (kind === "chat")
    r.realtimeRequirements = unique([
      ...r.realtimeRequirements,
      draft.answers.audience || "Authorized conversation messages",
    ]);
  if (kind === "subscription")
    r.payments = {
      enabled: true,
      online: true,
      model:
        draft.answers.billing ||
        (/one.time/.test(text) ? "One-time purchase" : "Subscription"),
    };
  if (kind === "notifications")
    r.notifications = {
      enabled: true,
      triggers: unique([
        ...r.notifications.triggers,
        draft.answers.channel ||
          (/email/.test(text)
            ? "Email on the relevant domain event"
            : /push/.test(text)
              ? "Opt-in push on the relevant domain event"
              : "In-app domain events"),
      ]),
    };
  return r;
}
export function planFeature(
  project: Project,
  draft: FeatureDraft,
  observedPaths: string[] = [],
): FeatureImplementation {
  if (!draft.request.trim() || draft.request.length > 6000)
    throw new Error("Describe one feature using 1–6,000 characters.");
  const base = getProductPlan(project, false),
    kind = featureKind(draft.request),
    recipe = structuredClone(featureRecipes[kind]),
    r = featureRequirements(project, draft);
  const selections: ToolSelections = {
    ...Object.fromEntries(
      base.decisions.map((d) => [d.category, d.selected.id]),
    ),
    ...base.selections,
  };
  const allDecisions = recommendTools(r, selections);
  // Existing selected infrastructure stays authoritative. Only missing categories are proposed.
  const decisions = [
    ...base.decisions,
    ...allDecisions.filter(
      (d) => !base.decisions.some((old) => old.category === d.category),
    ),
  ];
  const choice = (category: ToolCategory) =>
    decisions.find((d) => d.category === category)?.selected;
  const persistent =
    r.dataRequirements.some((d) => d.name === recipe.entity) && !!recipe.entity;
  if (
    kind === "resume" &&
    /\bpdf\b/i.test(draft.request) &&
    !/docx/i.test(draft.request)
  )
    recipe.inputs = ["PDF resume", "Optional job description"];
  const privateFeature =
    recipe.private ||
    (kind === "search" && !!base.requirements.authentication.required);
  const needsBackend =
    recipe.backend ||
    (kind === "search" && project.blueprint.database.tables.length > 0);
  const name =
    kind === "subscription" &&
    /one.time/i.test(draft.answers.billing || draft.request)
      ? "Payment checkout"
      : kind === "custom"
        ? draft.request.replace(/[\n\r]/g, " ").slice(0, 85)
        : recipe.name;
  const featureUser =
    kind === "admin"
      ? r.userRoles
          .filter((u) => /admin|owner/i.test(u.name))
          .map((u) => u.name)
          .join(", ")
      : r.targetUsers.join(", ");
  const slug =
    kind === "custom"
      ? `feature-${draft.id.slice(-8)}`
      : kind === "resume"
        ? "resume-analyzer"
        : kind === "chat"
          ? "chat"
          : kind === "subscription"
            ? "billing"
            : kind === "appearance"
              ? "appearance"
              : kind;
  const existingPage =
    kind === "search" || kind === "appearance"
      ? project.blueprint.pages.find(
          (p) => p.type !== "modal" && !/login|auth/i.test(p.name),
        )
      : project.blueprint.pages.find((p) => p.path === `/${slug}`);
  const page = {
    id: existingPage?.id || `${draft.id}_page`,
    name: existingPage?.name || name,
    path: existingPage?.path || `/${slug}`,
    type: (existingPage?.type ||
      (kind === "admin"
        ? "admin"
        : privateFeature
          ? "protected"
          : "public")) as "public" | "protected" | "admin" | "modal",
    purpose: `${recipe.purpose} Requested outcome: ${draft.answers.outcome || draft.request}; choices: ${Object.values(draft.answers).join("; ")}`,
    userGoal: recipe.output,
    whoUsesIt: featureUser,
    keyComponents: unique([
      ...(existingPage?.keyComponents || []),
      ...recipe.components,
      ...(persistent && kind === "resume" ? ["AnalysisHistory"] : []),
    ]),
    dataNeeded: unique([
      ...(existingPage?.dataNeeded || []),
      ...(persistent ? [recipe.entity] : []),
    ]),
    actionsAvailable: recipe.flow,
    beginnerTrap: recipe.risks[0],
    wireframeHints: [
      recipe.flow.join(" → "),
      "Keep the primary action, progress and recoverable error visible.",
    ],
  };
  const server = serverLayout(choice("backend")?.id),
    frontend = choice("frontend")?.id,
    database = choice("database")?.id;
  if (recipe.uploads)
    recipe.inputs[0] += ` (max ${draft.request.match(/(\d+)\s*MB/i)?.[1] || "5"} MB; proposed default unless the brief specifies a limit)`;
  const areaFiles: FeatureFile[] = recipe.components.map((component) => ({
    path:
      frontend === "flutter"
        ? `lib/features/${slug}/${requirementId(component)}.dart`
        : `src/features/${slug}/${component}.${frontend === "astro" ? "astro" : frontend === "sveltekit" ? "svelte" : "tsx"}`,
    action: "create",
    basis: "proposed",
    why: `${component}: ${recipe.flow[Math.min(recipe.components.indexOf(component), recipe.flow.length - 1)]}.`,
    inputs: recipe.inputs,
    actions: recipe.flow.slice(0, 2),
    states: ["idle", "loading", "success", "empty", "error"],
  }));
  if (!existingPage)
    areaFiles.unshift({
      path: frontendPagePath(frontend, { id: slug, route: page.path }),
      action: "create",
      basis: "proposed",
      why: `Entry screen for ${page.path}; wire the documented action to the actual service.`,
      inputs: recipe.inputs,
      actions: recipe.flow,
      states: ["loading", "empty", "success", "error"],
    });
  const observed = observedPaths
    .filter(
      (p) =>
        p.length < 200 &&
        !p.startsWith("/") &&
        !p.split("/").includes("..") &&
        !/(?:^|\/)\.env|credentials|service.account|private.key/i.test(p),
    )
    .slice(0, 12);
  for (const [pattern, area] of [
    [/route|router|navigation|sidebar/i, "routing/navigation"],
    [/service|api|client/i, "service integration"],
  ] as const) {
    const path = observed.find((p) => pattern.test(p));
    areaFiles.push({
      path: path || `Existing ${area} module — locate it before editing`,
      action: "inspect / modify",
      basis: path ? "scan observation" : "responsibility",
      why: `Connect ${name} to ${page.path} without duplicating the existing ${area} boundary.`,
      inputs: [page.path],
      actions: ["Inspect", "Adapt existing implementation"],
      states: ["preserve existing behavior"],
    });
  }
  if (needsBackend)
    areaFiles.push({
      path: `${server.root}/features/${slug}.${server.extension}`,
      action: "create",
      basis: "proposed",
      why: `Validate, authorize and coordinate ${name}.`,
      inputs: recipe.inputs,
      actions: recipe.flow.slice(1),
      states: [
        "valid",
        "invalid",
        "unauthorized",
        "rate-limited",
        "unavailable",
      ],
    });
  if (recipe.ai)
    areaFiles.push({
      path: `${server.root}/ai/${slug}.${server.extension}`,
      action: "create",
      basis: "proposed",
      why: `Build authorized context for ${choice("ai")?.name || "the proposed AI provider"} and validate ${recipe.output}.`,
      inputs: recipe.inputs,
      actions: ["Build context", "Invoke model", "Validate output"],
      states: ["validated", "malformed", "timeout", "unavailable"],
    });
  const tables: DbTable[] = [];
  const addTable = (
    entity: string,
    fields: Array<[string, string, string]>,
    purpose: string,
  ) => {
    const existing = project.blueprint.database.tables.find(
      (t) => t.name === entity,
    );
    const columns = [
      field("id", "string", "Server-generated identifier"),
      ...(privateFeature
        ? [
            field(
              "owner_id",
              "string",
              "Derive from verified identity; never trust a browser userId",
            ),
          ]
        : []),
      ...fields.map((v) => field(...v)),
      field("created_at", "timestamp", "Server timestamp"),
    ];
    tables.push({
      id: existing?.id || `${draft.id}_${entity}`,
      name: entity,
      description: purpose,
      fields: unique([
        ...(existing?.fields.map((f) => f.name) || []),
        ...columns.map((f) => f.name),
      ]).map(
        (n) =>
          existing?.fields.find((f) => f.name === n) ||
          columns.find((f) => f.name === n)!,
      ),
      sampleRow: Object.fromEntries(
        columns.map((f) => [
          f.name,
          f.type === "number"
            ? 0
            : f.type === "array"
              ? []
              : f.type === "timestamp"
                ? "server timestamp"
                : `example-${f.name}`,
        ]),
      ),
    });
  };
  if (persistent)
    addTable(recipe.entity, recipe.fields, `${name}: ${recipe.purpose}`);
  if (kind === "chat") {
    addTable(
      "conversation_members",
      [
        ["conversation_id", "string", "Conversation reference"],
        ["user_id", "string", "Verified member identity"],
        ["role", "string", "Member or moderator; grant explicitly"],
      ],
      "Conversation access membership",
    );
    addTable(
      "messages",
      [
        ["conversation_id", "string", "Conversation reference"],
        ["sender_id", "string", "Verified actor"],
        ["body", "string", "Bounded plain text"],
        ["client_request_id", "string", "Unique per-conversation send key"],
      ],
      "Ordered member-scoped conversation messages",
    );
  }
  if (kind === "subscription")
    addTable(
      "payment_events",
      [
        [
          "provider_event_id",
          "string",
          "Unique event ID for idempotent processing",
        ],
        ["processed_at", "timestamp", "Server timestamp"],
        ["outcome", "string", "Minimal reconciled outcome"],
      ],
      "Verified payment-event deduplication; no card data",
    );
  if (persistent)
    areaFiles.push({
      path:
        database === "firestore"
          ? `docs/data/${slug}-collections.md`
          : database === "mongodb"
            ? `${server.root}/models/${slug}.${server.extension}`
            : `database/migrations/${slug}.sql`,
      action: "create",
      basis: "proposed",
      why: `Define ${tables.map((t) => t.name).join(", ")} and validate ownership/indexes.`,
      inputs: tables.flatMap((t) => t.fields.map((f) => f.name)),
      actions: [
        "Review schema",
        "Apply in isolated development",
        "Test access",
      ],
      states: ["allowed", "denied", "conflicting"],
    });
  const endpoints: FeatureImplementation["endpoints"] = needsBackend
    ? [
        {
          id: `${draft.id}_operation`,
          method: kind === "search" ? "GET" : "POST",
          path:
            kind === "resume"
              ? "/api/resume/analyze"
              : kind === "chat"
                ? "/api/conversations/:conversationId/messages"
                : kind === "subscription"
                  ? "/api/billing/checkout"
                  : kind === "upload"
                    ? "/api/files/upload-intent"
                    : kind === "booking"
                      ? "/api/bookings"
                      : kind === "authentication"
                        ? "/api/session"
                        : `/api/${slug}`,
          summary: `${name}: ${recipe.flow.slice(1).join(" → ")}`,
          authRequired: privateFeature,
          requestPayload: JSON.stringify({
            input: recipe.inputs,
            ...(kind === "resume"
              ? { target: draft.answers.target || "General software roles" }
              : {}),
          }),
          responsePayload: JSON.stringify({
            result: recipe.output,
            requestId: "server-generated-reference",
          }),
          commonErrors: unique([
            "400: invalid input",
            ...(privateFeature
              ? ["401: session required", "403: forbidden resource or role"]
              : []),
            ...(recipe.uploads
              ? ["413: file too large", "415: unsupported or encrypted file"]
              : []),
            ...(kind === "booking"
              ? ["409: time slot no longer available"]
              : []),
            "429: request limit reached",
            "503: upstream service unavailable",
          ]),
        },
      ]
    : [];
  if (kind === "subscription")
    endpoints.push({
      id: `${draft.id}_webhook`,
      method: "POST",
      path: "/api/billing/webhook",
      summary:
        "Verify the provider signature; reconcile the authoritative event exactly once",
      authRequired: false,
      requestPayload:
        "Raw signed provider event; verified signature required instead of user session",
      responsePayload:
        "Acknowledged verified event; return retryable failure if processing did not complete",
      commonErrors: [
        "400: invalid signature",
        "409: duplicate event handled idempotently",
        "500: reconciliation failed",
      ],
    });
  const addApi = (
    id: string,
    method: "GET" | "POST" | "DELETE",
    path: string,
    summary: string,
    input: string,
    output: string,
  ) =>
    endpoints.push({
      id: `${draft.id}_${id}`,
      method,
      path,
      summary,
      authRequired: privateFeature,
      requestPayload: input,
      responsePayload: output,
      commonErrors: [
        "400: malformed request",
        ...(privateFeature
          ? ["401: session required", "403: forbidden resource"]
          : []),
        "404: unavailable record",
        "409: conflicting state",
        "429: rate limited",
        "503: unavailable service",
      ],
    });
  if (kind === "resume" && persistent)
    addApi(
      "history",
      "GET",
      "/api/resume/analyses",
      "List only the authenticated owner’s analyses with stable cursor pagination",
      "cursor?: string; limit: 1..20",
      "Owner-scoped analysis summaries and next cursor",
    );
  if (kind === "chat")
    addApi(
      "messages",
      "GET",
      "/api/conversations/:conversationId/messages",
      "Verify membership before listing messages; use the selected database’s authorized realtime channel",
      "conversationId; cursor; limit: 1..50",
      "Ordered messages and cursor; subscribe only after membership verification",
    );
  if (kind === "upload")
    addApi(
      "complete_upload",
      "POST",
      "/api/files/complete",
      "Verify the scoped object exists, validate actual content and finalize metadata",
      "uploadId; requestId; never trust an arbitrary object key",
      "Validated private file reference; safe pending/rejected status on failure",
    );
  if (kind === "booking") {
    addApi(
      "availability",
      "GET",
      "/api/availability",
      "List permitted availability; this is advisory until the atomic reservation succeeds",
      "resourceId; bounded time window; time zone",
      "Available slots and resource version",
    );
    addApi(
      "cancel",
      "DELETE",
      "/api/bookings/:bookingId",
      "Authorize the owner/operator and cancel idempotently",
      "bookingId; expected version",
      "Canceled booking; slot availability reconciled atomically",
    );
  }
  if (kind === "recommendations")
    addApi(
      "feedback",
      "POST",
      "/api/recommendations/feedback",
      "Record consented feedback for an authorized recommendation",
      "permitted itemId; bounded feedback",
      "Owner-scoped feedback acknowledgement",
    );
  if (kind === "notifications") {
    endpoints[0].method = "GET";
    endpoints[0].summary =
      "List only the authenticated recipient’s inbox; creation occurs from trusted domain events, not arbitrary browser recipients.";
    addApi(
      "read",
      "POST",
      "/api/notifications/:notificationId/read",
      "Verify recipient and mark read idempotently",
      "notificationId",
      "Read acknowledgement; no cross-recipient access",
    );
  }
  for (const table of tables)
    if (!r.dataRequirements.some((d) => d.name === table.name))
      r.dataRequirements.push({
        name: table.name,
        purpose: table.description,
        owner: privateFeature
          ? "Verified owner or authorized member"
          : "Authorized publisher",
        private: privateFeature,
        retention: "Define retention/deletion for this feature before release.",
      });
  const featureAreas = unique([
    "UI / UX",
    "Frontend",
    ...(needsBackend ? ["Backend", "APIs"] : []),
    ...(tables.length ? ["Database"] : []),
    ...(privateFeature ? ["Authentication / authorization"] : []),
    ...(recipe.uploads ? ["Storage"] : []),
    ...(recipe.ai ? ["AI"] : []),
    "Testing",
    "Security",
    "Deployment verification",
  ]);
  const complexity: FeatureImplementation["complexity"] =
    kind === "search" || kind === "appearance"
      ? "Low"
      : kind === "chat" ||
          kind === "subscription" ||
          kind === "booking" ||
          recipe.ai
        ? "High"
        : "Medium";
  const bestCode = base.decisions.find((d) => d.category === "coding");
  const codeId =
    draft.tools.coding ||
    (/\bcursor\b/i.test(draft.request)
      ? "cursor"
      : /claude code/i.test(draft.request)
        ? "claude-code"
        : bestCode?.selectedBy === "user"
          ? bestCode.selected.id
          : r.userSkillLevel === "advanced"
            ? "claude-code"
            : complexity === "High"
              ? "codex"
              : r.userSkillLevel === "beginner"
                ? "cursor"
                : "codex");
  const chooseJob = (
    job: FeatureJob,
    defaultId: string,
    categories: string[],
  ) =>
    marketTools.find(
      (t) =>
        t.id === (draft.tools[job] || defaultId) &&
        categories.includes(t.category),
    ) ||
    marketTools.find((t) => t.id === defaultId) ||
    marketTools.find((t) => t.id === (job === "coding" ? "cursor" : "figma"))!;
  const tools = {
    coding: chooseJob("coding", codeId, ["coding"]),
    design: chooseJob("design", choice("design")?.id || "figma", [
      "design",
      "prototyping",
    ]),
    ui: chooseJob("ui", choice("prototyping")?.id || "v0", [
      "prototyping",
      "design",
    ]),
  };
  const security = unique([
    ...recipe.risks,
    privateFeature
      ? `Verify ${choice("authentication")?.name || "the proposed identity provider"} sessions, then authorize the action and exact record/membership.`
      : "Validate public input, enforce abuse limits and keep publishing privileged.",
    ...(tables.length
      ? [
          `Protect ${tables.map((t) => t.name).join(", ")} with ${database === "firestore" ? "Firestore rules" : database === "supabase" ? "PostgreSQL row-level security" : "trusted authorization and least-privilege database credentials"}.`,
        ]
      : []),
    "Keep provider secrets server-side; redact logs and public errors.",
    "Use output encoding and appropriate CSRF controls for cookie-authenticated mutations.",
  ]);
  const tests: FeatureImplementation["tests"] = [
    {
      id: "happy",
      type: "Browser / integration",
      action: `As ${r.targetUsers[0] || "the primary user"}, open ${page.path} and complete ${recipe.flow[0]}.`,
      expected: recipe.output,
      failure:
        "Preserve input; explain the failed boundary and offer a safe retry.",
    },
    {
      id: "invalid",
      type: needsBackend ? "API / validation" : "Component / unit",
      action: `Submit empty or malformed ${recipe.inputs.join(", ")}.`,
      expected:
        "Bounded validation feedback; no unauthorized or duplicate state change.",
      failure: "Keep the form/draft available and avoid a success message.",
    },
    ...(privateFeature
      ? [
          {
            id: "access",
            type: "Authorization",
            action:
              "Request another owner’s record, or act without the required membership/role.",
            expected:
              "The trusted data/server boundary denies access; no private payload or count leaks.",
            failure:
              "Treat leaked data or an unauthorized mutation as a release blocker.",
          },
        ]
      : []),
    ...(recipe.uploads
      ? [
          {
            id: "file",
            type: "API / file validation",
            action: "Upload empty, oversized, encrypted and unsupported files.",
            expected: "Reject before processing; clean abandoned uploads.",
            failure:
              "No model call or public object access is performed for invalid content.",
          },
        ]
      : []),
    ...(recipe.ai
      ? [
          {
            id: "ai",
            type: "AI contract",
            action:
              "Simulate timeout, empty output and malformed JSON from the provider.",
            expected:
              kind === "recommendations"
                ? "Return the authorized deterministic fallback ordering."
                : "No invented feedback; preserve input and allow a safe retry.",
            failure: "Do not save the failed output as validated analysis.",
          },
        ]
      : []),
    ...(kind === "chat"
      ? [
          {
            id: "reconnect",
            type: "Realtime integration",
            action:
              "Disconnect, send/retry and reconnect two permitted sessions.",
            expected:
              "Messages reconcile in stable order without duplicates; non-members receive nothing.",
            failure: "Show pending status and reconcile by request/message ID.",
          },
        ]
      : []),
    ...(kind === "subscription"
      ? [
          {
            id: "billing",
            type: "Webhook integration",
            action:
              "Replay a signed provider event, then test unsigned and canceled payment events.",
            expected:
              "Grant access exactly once only for verified paid status; remove expired/canceled entitlements.",
            failure: "Retain pending status and reconcile with the provider.",
          },
        ]
      : []),
    ...(kind === "booking"
      ? [
          {
            id: "race",
            type: "Concurrency integration",
            action:
              "Submit two reservations for the same resource/time simultaneously.",
            expected:
              "Only one reservation succeeds; the other receives an explicit conflict.",
            failure: "Do not accept overlapping confirmed bookings.",
          },
        ]
      : []),
    {
      id: "responsive",
      type: "Accessibility / responsive",
      action:
        "Use keyboard-only navigation and 360–1920px layouts, including loading/error states.",
      expected:
        "Primary action, labels, focus and error recovery remain accessible.",
      failure:
        "Correct clipped controls, lost focus and unreadable states before sign-off.",
    },
    {
      id: "refresh",
      type: "Persistence / E2E",
      action: `Refresh ${page.path} after ${persistent ? "saving" : "completing the flow"}; retry a dropped network request.`,
      expected: persistent
        ? "Authorized saved data returns without duplicate records."
        : "The result or explicit non-persistent behavior matches the approved scope.",
      failure: "Never imply a draft was saved to the cloud when it was not.",
    },
  ];
  const schema = featureSchema(project, tables, database, kind);
  const plan: FeatureImplementation = {
    id: draft.id,
    kind,
    name,
    purpose: `${recipe.purpose} For ${project.title}: ${draft.answers.outcome || draft.request}. ${Object.values(draft.answers).join("; ")}`,
    user: featureUser,
    request: draft.request,
    complexity,
    components: page.keyComponents,
    page,
    files: areaFiles,
    endpoints,
    tables,
    relationships:
      kind === "chat"
        ? [
            {
              fromTable: "conversations",
              fromField: "id",
              toTable: "messages",
              toField: "conversation_id",
              type: "1:N",
            },
            {
              fromTable: "conversations",
              fromField: "id",
              toTable: "conversation_members",
              toField: "conversation_id",
              type: "1:N",
            },
          ]
        : [],
    schema,
    requirements: r,
    decisions,
    selections,
    tools,
    areas: featureAreas,
    dependencies: [
      ...decisions
        .filter(
          (d) =>
            ["backend", "database", "authentication", "storage", "ai"].includes(
              d.category,
            ) &&
            (d.category !== "ai" || recipe.ai) &&
            (d.category !== "storage" || recipe.uploads),
        )
        .map(
          (d) =>
            `${d.selected.name}: ${base.decisions.some((b) => b.category === d.category) ? "selected in this project" : "proposed addition; configure and verify before use"}`,
        ),
    ],
    newInfrastructure: decisions
      .filter((d) => !base.decisions.some((b) => b.category === d.category))
      .map((d) => d.selected.name),
    security,
    performance: [
      "Prevent duplicate submissions; use bounded request size, explicit timeouts and safe retry.",
      kind === "chat"
        ? "Paginate messages, scope subscriptions and unsubscribe when leaving."
        : kind === "search"
          ? "Debounce and cancel stale searches; paginate remote results and index actual filters."
          : recipe.ai
            ? "Keep the UI responsive during extraction/model work; bound tokens, measure latency and add a job/status contract if runtime limits require it."
            : "Measure the main action and avoid refetching unrelated project data.",
    ],
    edgeCases: unique([
      ...recipe.risks,
      "The page closes during processing.",
      "The network disconnects after a server-side success but before acknowledgement.",
      "The user repeats an action or loses permission while the request is pending.",
    ]),
    tests,
    tasks: [],
    done: tests.map((t) => t.expected),
    mvp: recipe.mvp,
    later: recipe.later,
    ...(recipe.ai
      ? {
          ai: {
            input:
              r.aiRequirements
                .find((a) => a.id === draft.id)
                ?.context.join("; ") || draft.request,
            output: recipe.output,
            validation:
              r.aiRequirements.find((a) => a.id === draft.id)?.validation ||
              "Validate structured output and ownership.",
            fallback:
              r.aiRequirements.find((a) => a.id === draft.id)?.fallback ||
              "Preserve input and show an unavailable state.",
            provider:
              choice("ai")?.name || "Review provider before implementation",
          },
        }
      : {}),
    flow: recipe.flow.map((label, i) => ({
      label,
      sees: i === 0 ? `${page.name}: ${recipe.inputs.join(", ")}` : label,
      action: i === 0 ? recipe.flow[0] : `Continue ${label.toLowerCase()}`,
      loading: "Show actual pending work; disable duplicate actions.",
      success:
        i === recipe.flow.length - 1 ? recipe.output : recipe.flow[i + 1],
      error:
        "Preserve input and explain the failed operation; retry only when safe.",
      empty:
        i === 0
          ? "Explain the first action with an example."
          : "Show an honest empty result with a useful next action.",
    })),
    troubleshooting: [
      {
        problem: `${recipe.flow[0]} works but ${recipe.flow.at(-1)} does not.`,
        checks: [
          "Inspect the first failed request and safe error/status.",
          `Verify ${choice("authentication")?.name || "public access"} and resource permission.`,
          ...(recipe.uploads
            ? [
                "Check file validation and extraction before calling downstream services.",
              ]
            : []),
          ...(recipe.ai
            ? ["Inspect the model output validation and provider availability."]
            : []),
          "Check redacted server logs, saved state and the UI response contract.",
        ],
      },
      {
        problem: "The result disappears or appears twice after refresh.",
        checks: [
          "Distinguish an unsaved preview from an approved/saved record.",
          "Check the scoped query, unique request key and actual persisted record.",
          "Retry only idempotent work; preserve the draft until acknowledgement.",
        ],
      },
    ],
  };
  const stages: Array<[BuildTask["phase"], string, string, FeatureFile[]]> = [
    [
      "frontend",
      `Design ${name}`,
      `Use ${tools.design.name} for the feature flow, states and responsive handoff. ${tools.design.category === "prototyping" ? "Generate a focused UI prototype with explicit integration boundaries." : "Create wireframes, tokens and interaction notes before coding."}`,
      areaFiles.filter((f) => /component|tsx|astro|svelte|dart/i.test(f.path)),
    ],
    ...(tables.length
      ? [
          [
            "database",
            `Define ${tables.map((t) => t.name).join(", ")}`,
            `Review schema, indexes and ownership in ${choice("database")?.name}; test the migration/collection setup in isolation.`,
            areaFiles.filter((f) => /database|collections|models/.test(f.path)),
          ] as [BuildTask["phase"], string, string, FeatureFile[]],
        ]
      : []),
    ...(privateFeature
      ? [
          [
            "authentication",
            `Protect ${name}`,
            security.find((s) => s.includes("Verify "))!,
            areaFiles.filter((f) => f.action === "inspect / modify"),
          ] as [BuildTask["phase"], string, string, FeatureFile[]],
        ]
      : []),
    ...(needsBackend
      ? [
          [
            "backend",
            `Implement ${endpoints[0].method} ${endpoints[0].path}`,
            `Validate ${recipe.inputs.join(", ")}, authorize the operation and return ${recipe.output}.`,
            areaFiles.filter((f) => f.path.startsWith(server.root)),
          ] as [BuildTask["phase"], string, string, FeatureFile[]],
        ]
      : []),
    [
      "frontend",
      `Build ${name} components`,
      `Implement ${page.keyComponents.join(", ")} in ${choice("frontend")?.name}; connect the real handlers and all interaction states.`,
      areaFiles.filter(
        (f) => f.basis === "proposed" && !f.path.startsWith(server.root),
      ),
    ],
    ...(recipe.ai
      ? [
          [
            "ai",
            `Integrate ${plan.ai!.provider}`,
            `Use authorized context and validate ${plan.ai!.output}; preserve input on failure.`,
            areaFiles.filter((f) => f.path.includes("/ai/")),
          ] as [BuildTask["phase"], string, string, FeatureFile[]],
        ]
      : []),
    [
      "integration",
      `Connect and recover ${name}`,
      `${recipe.flow.join(" → ")}. Verify refresh, cancellation, repeated requests and errors.`,
      areaFiles.filter((f) => f.action === "inspect / modify"),
    ],
    [
      "security",
      `Review ${name} permissions and risks`,
      security.join(" "),
      areaFiles,
    ],
    [
      "testing",
      `Verify ${name}`,
      tests.map((t) => `${t.action} → ${t.expected}`).join("\n"),
      areaFiles,
    ],
    [
      "deployment",
      `Verify ${name} in production`,
      `Run required build/tests, deploy through the existing workflow and smoke-test ${page.path} using the selected host.`,
      [],
    ],
  ];
  plan.tasks = stages.map(([phase, title, goal, files], index) => {
    const id = `${draft.id}_task_${index}`,
      previous = project.blueprint.roadmap
        .flatMap((p) => p.tasks)
        .find((t) => t.id === id);
    return {
      id,
      phase,
      title,
      goal,
      why: `This task makes ${name} usable for ${plan.user}.`,
      prerequisites: index
        ? [stages[index - 1][1]]
        : ["Approve the feature plan; inspect existing repository structure"],
      whatYouBuild: [goal],
      filesToCreate: files
        .filter((f) => f.action === "create")
        .map((f) => `${f.path} (proposed)`),
      filesToModify: files
        .filter((f) => f.action !== "create")
        .map((f) => f.path),
      implementation: [
        goal,
        "Inspect equivalent existing modules, make the smallest change and review the diff.",
        "Exercise the documented success and failure cases before marking complete.",
      ],
      dataFlow: recipe.flow,
      expectedResult: [
        phase === "testing"
          ? "Observed acceptance evidence for the feature"
          : goal,
      ],
      prompt: `${title} for ${project.title}. Feature brief: ${draft.request}. Stack: ${decisions.map((d) => d.selected.name).join(", ")}. Use ${phase === "frontend" && index === 0 ? tools.design.name : tools.coding.name}. Files: ${files.map((f) => `${f.path} [${f.basis}]`).join("; ") || "Locate the existing release workflow"}. ${goal} User: ${plan.user}. Security: ${recipe.risks[0]} Test: ${tests[0].action} Expected: ${tests[0].expected}. Inspect repository instructions and preserve unrelated functionality. Never claim a proposed path already exists.`,
      tests:
        phase === "testing"
          ? tests.map((t) => `${t.action} Expected: ${t.expected}`)
          : [tests[0].action, tests[0].expected],
      commonMistakes: [
        recipe.risks[0],
        "Marking work complete without running its acceptance checks.",
      ],
      troubleshooting: plan.troubleshooting.map((t) => ({
        problem: t.problem,
        fix: t.checks.join(" "),
      })),
      definitionOfDone: [
        goal,
        ...(phase === "testing"
          ? tests.map((t) => t.expected)
          : [
              "The scoped success/failure checks pass without breaking the existing project.",
            ]),
      ],
      nextStep:
        stages[index + 1]?.[1] ||
        "Record production verification and review the feature definition of done.",
      example: `${page.path}\n${recipe.components.join("\n")}\n${endpoints[0]?.path || "No new API required"}`,
      completed: previous?.completed || false,
    };
  });
  return plan;
}
