import type { Project, ScreenId } from "../types/blueprint";
import type {
  BuildTask,
  ProductPlan,
  ToolCategory,
  ToolDecision,
} from "../types/projectRequirements";
import { getProductPlan, planningBlueprint, productEnvironment, toolName } from "./productPlan";
import { frontendPagePath, serverLayout } from "./implementationPaths";
import { projectPrompt } from "./promptBrief";
import { designWorkflow } from "./designWorkflow";

export const implementationAreas = [
  "uiux",
  "frontend",
  "backend",
  "database",
  "authentication",
  "ai",
  "integrations",
  "testing",
  "security",
  "deployment",
] as const;
export type ImplementationArea = (typeof implementationAreas)[number];
export const areaInfo: Record<
  ImplementationArea,
  {
    title: string;
    phase: BuildTask["phase"];
    categories: ToolCategory[];
    screen: ScreenId;
    what: string;
  }
> = {
  uiux: {
    title: "UI / UX",
    phase: "frontend",
    categories: ["design", "prototyping", "coding"],
    screen: "uiux_planner",
    what: "Plan how people move through the product, what each screen shows and how every action behaves.",
  },
  frontend: {
    title: "Frontend",
    phase: "frontend",
    categories: ["frontend", "prototyping", "coding", "testing"],
    screen: "frontend_planner",
    what: "Turn approved screens into accessible interfaces connected to real application behavior.",
  },
  backend: {
    title: "Backend",
    phase: "backend",
    categories: ["backend", "coding", "monitoring"],
    screen: "backend_planner",
    what: "Validate requests and apply business rules at a trusted server boundary.",
  },
  database: {
    title: "Database",
    phase: "database",
    categories: ["database", "coding"],
    screen: "database_planner",
    what: "Store the application’s records, relationships and access rules so work survives refresh.",
  },
  authentication: {
    title: "Authentication",
    phase: "authentication",
    categories: ["authentication", "coding"],
    screen: "auth_planner",
    what: "Verify who someone is, then separately authorize what that person can read or change.",
  },
  ai: {
    title: "AI architecture",
    phase: "ai",
    categories: ["ai", "vector", "coding", "monitoring"],
    screen: "ai_lab",
    what: "Turn authorized project context into validated model output with bounded costs and recoverable failure states.",
  },
  integrations: {
    title: "APIs & integrations",
    phase: "integration",
    categories: [
      "backend",
      "storage",
      "payments",
      "notifications",
      "email",
      "vector",
      "coding",
    ],
    screen: "build_guide",
    what: "Connect screens, trusted operations and external services through explicit request and response contracts.",
  },
  testing: {
    title: "Testing",
    phase: "testing",
    categories: ["testing", "coding"],
    screen: "testing",
    what: "Turn the product’s acceptance criteria into repeatable checks with observable results.",
  },
  security: {
    title: "Security",
    phase: "security",
    categories: ["security", "authentication", "coding"],
    screen: "security",
    what: "Protect the data, actions and trust boundaries actually present in the product.",
  },
  deployment: {
    title: "Deployment",
    phase: "deployment",
    categories: ["deployment", "monitoring", "coding"],
    screen: "deployment",
    what: "Release a verified version with the correct configuration, monitoring and a way to recover.",
  },
};
export interface GuideStep {
  title: string;
  explanation: string;
  tool: string;
  helper: string;
  output: string;
  done: string[];
}
export interface GuideFile {
  path: string;
  purpose: string;
}
export interface GuideTest {
  type: string;
  action: string;
  expected: string;
  failure: string;
}
export interface GuidePrompt {
  title: string;
  tool: string;
  text: string;
}
export interface GuideDetail {
  title: string;
  description?: string;
  facts?: Array<[string, string]>;
  items?: string[];
  code?: string;
}
export interface ImplementationGuide {
  area: ImplementationArea;
  title: string;
  inScope: boolean;
  what: string;
  why: string;
  selected: string;
  rationale: string;
  facts: Array<[string, string]>;
  steps: GuideStep[];
  files: GuideFile[];
  flow: string[];
  decisions: ToolDecision[];
  details: GuideDetail[];
  tests: GuideTest[];
  prompts: GuidePrompt[];
  done: string[];
  troubleshooting: Array<{ problem: string; check: string; prompt: string }>;
  tasks: BuildTask[];
  nextArea: ImplementationArea;
  glossary: Array<[string, string]>;
}
const distinct = (values: string[]) => [...new Set(values.filter(Boolean))];
const nextAreas: Record<ImplementationArea, ImplementationArea> = {
  uiux: "frontend",
  frontend: "backend",
  backend: "database",
  database: "authentication",
  authentication: "integrations",
  ai: "testing",
  integrations: "ai",
  testing: "security",
  security: "deployment",
  deployment: "testing",
};

/** Read-only projection: no API call, Firestore write or new project on section open. */
export function implementationGuide(
  project: Project,
  area: ImplementationArea,
  plan: ProductPlan = getProductPlan(project),
): ImplementationGuide {
  const r = plan.requirements,
    b = planningBlueprint(project),
    info = areaInfo[area];
  if (b !== project.blueprint) project = { ...project, blueprint: b };
  const tool = (category: ToolCategory, fallback = "Not required") =>
    toolName(plan.decisions, category, fallback);
  const choice = (category: ToolCategory) =>
    plan.decisions.find((d) => d.category === category);
  const frontend = choice("frontend")?.selected.id;
  const database = choice("database")?.selected.id;
  const backend = choice("backend")?.selected.id;
  const primary = plan.pages.find((p) => p.route != "/login") || plan.pages[0];
  const features = r.mustHaveFeatures.map((f) => f.name).join(", ");
  const entities = b.database.tables.map((t) => t.name).join(", ");
  const primaryEntity =
    b.database.tables.find(
      (t) => !/^(?:profiles|workspaces|memberships|users|ai_runs)$/i.test(t.name),
    ) || b.database.tables[0];
  const firstAction =
    primary?.buttons[0]?.label || r.coreUserJourney[0]?.label || r.primaryGoal;
  const coding = tool("coding", "A repository-aware coding assistant");
  const inScope =
    area === "backend"
      ? !!choice("backend")
      : area === "database"
        ? r.dataRequirements.length > 0
        : area === "authentication"
          ? r.authentication.required
          : area === "ai"
            ? r.aiRequirements.length > 0
            : area === "integrations"
              ? !!choice("backend") ||
                r.uploads.enabled ||
                r.payments.online ||
                r.notifications.enabled
              : true;
  const tasks = plan.tasks.filter((t) =>
    area === "uiux"
      ? t.id === "product_design"
      : t.phase === info.phase && t.id !== "product_design",
  );
  const selected =
    area === "uiux"
      ? `${tool("design")} + ${tool("prototyping", "manual wireframes")}`
      : area === "integrations"
        ? tool("backend", "No private integration required")
        : tool(info.categories[0]);
  const rationale =
    choice(info.categories[0])?.reason ||
    `The approved scope does not require ${info.title.toLowerCase()}. Keep the product focused on ${r.primaryGoal}.`;
  const frontendFiles: GuideFile[] = plan.pages.map((p) => ({
    path: frontendPagePath(frontend, p),
    purpose: `${p.name}: ${p.purpose}; primary action: ${p.buttons[0]?.label || "Read the content"}.`,
  }));
  const { root: serverRoot, extension: ext } = serverLayout(backend);
  const dbFiles: GuideFile[] =
    database === "firestore"
      ? [
          {
            path: "firestore.rules",
            purpose: `Owner/role access for ${entities}.`,
          },
          {
            path: "firestore.indexes.json",
            purpose:
              "Composite indexes matching the real scoped filter and sort queries.",
          },
          {
            path: "docs/data-model.md",
            purpose:
              "Collection fields, document references, retention and deletion behavior.",
          },
        ]
      : database === "mongodb"
        ? [
            {
              path: "server/models/",
              purpose: `Validated document models for ${entities}.`,
            },
            {
              path: "database/indexes.ts",
              purpose:
                "Unique, ownership and query indexes; no SQL migrations.",
            },
          ]
        : [
            {
              path:
                database === "supabase"
                  ? "supabase/migrations/001_initial.sql"
                  : "database/migrations/001_initial.sql",
              purpose: `Tables, foreign keys, constraints and indexes for ${entities}.`,
            },
            {
              path:
                database === "supabase"
                  ? "supabase/tests/access.test.sql"
                  : "tests/data-access.test.ts",
              purpose:
                database === "supabase"
                  ? "Exercise row-level security as an owner, another owner and a signed-out caller."
                  : "Exercise trusted API ownership rules and database privileges with isolated test records.",
            },
          ];
  const fileSets: Record<ImplementationArea, GuideFile[]> = {
    uiux: [
      {
        path: "docs/design/user-flow.md",
        purpose: `Map ${r.coreUserJourney.map((s) => s.label).join(" → ")} for ${r.targetUsers.join(", ")}.`,
      },
      {
        path: "docs/design/screens/",
        purpose: `Approved wireframes and responsive states for ${plan.pages.map((p) => p.name).join(", ")}.`,
      },
      {
        path: "docs/design/tokens.json",
        purpose:
          "Colors, typography, spacing, radius and interaction tokens for the selected visual direction.",
      },
      {
        path: "docs/design/handoff.md",
        purpose: `Map approved designs to ${tool("frontend")} components, actions and acceptance criteria.`,
      },
    ],
    frontend: [
      ...frontendFiles,
      {
        path:
          frontend === "flutter"
            ? "lib/services/api_client.dart"
            : "src/services/apiClient.ts",
        purpose:
          "Typed calls, cancellation and safe errors; no privileged credentials.",
      },
      {
        path: frontend === "flutter" ? "lib/widgets/" : "src/components/",
        purpose: "Shared inputs, navigation, feedback and dialogs.",
      },
    ],
    backend: [
      {
        path: `${serverRoot}/routes.${ext}`,
        purpose: `Register ${b.backend.endpoints.map((e) => e.method + " " + e.path).join(", ") || "the first reviewed domain operation"}.`,
      },
      {
        path: `${serverRoot}/services/`,
        purpose: `Validate and implement ${features}; keep authorization near every operation.`,
      },
      {
        path: `${serverRoot}/validation.${ext}`,
        purpose: "Bound and validate request bodies before any side effect.",
      },
      {
        path: "tests/api/",
        purpose:
          "Success, malformed input, forbidden access and repeated-write checks.",
      },
    ],
    database: dbFiles,
    authentication: [
      {
        path:
          frontend === "flutter"
            ? "lib/services/auth.dart"
            : "src/services/auth.ts",
        purpose: `Wrap ${tool("authentication")} session restoration, sign-in and sign-out.`,
      },
      {
        path: `${serverRoot}/authorize.${ext}`,
        purpose: `Verify identity and enforce ${r.userRoles.map((u) => u.name).join(", ")} permissions.`,
      },
      {
        path: "tests/auth/",
        purpose:
          "Session expiry, redirect restoration and cross-owner access checks.",
      },
    ],
    ai: [
      {
        path: `${serverRoot}/ai/provider.${ext}`,
        purpose: `Call ${tool("ai")} with server-only configuration and a deadline.`,
      },
      {
        path: `${serverRoot}/ai/context.${ext}`,
        purpose: `Select only authorized sources: ${r.aiRequirements.flatMap((a) => a.context).join(", ")}.`,
      },
      {
        path: `${serverRoot}/ai/contracts.${ext}`,
        purpose: "Validate response shape and permitted actions before use.",
      },
      {
        path: "tests/ai/",
        purpose:
          "Representative quality examples, malformed output, privacy, timeout and cost limits.",
      },
    ],
    integrations: [
      {
        path:
          frontend === "flutter"
            ? "lib/services/api_client.dart"
            : "src/services/apiClient.ts",
        purpose: "Typed request/response parsing and safe retries.",
      },
      {
        path: `${serverRoot}/integrations/`,
        purpose: "Provider adapters, scoped credentials and explicit timeouts.",
      },
      {
        path: "docs/api-contracts.md",
        purpose:
          "Inputs, outputs, auth, validation, failure codes and rate-limit policies.",
      },
    ],
    testing: [
      { path: "tests/unit/", purpose: `Validate rules for ${features}.` },
      {
        path: "tests/integration/",
        purpose: `Exercise ${inScope ? tool("backend", "the page handlers") : "the reviewed contracts"} with isolated fixtures.`,
      },
      {
        path: "tests/e2e/",
        purpose: `Verify ${r.coreUserJourney.map((s) => s.label).join(" → ")} after refresh and failure.`,
      },
    ],
    security: [
      {
        path: "docs/threat-model.md",
        purpose: `Map access to ${entities || "public content"} and the trust boundaries.`,
      },
      {
        path:
          database === "firestore"
            ? "tests/firestore-rules/"
            : "tests/security/",
        purpose: "Negative access, malformed input and secret-exposure checks.",
      },
      {
        path:
          choice("security")?.selected.id === "codeql"
            ? ".github/workflows/codeql.yml"
            : ".github/workflows/security.yml",
        purpose: `Automate ${tool("security")} and dependency/secret checks.`,
      },
    ],
    deployment: [
      {
        path: tool("deployment").includes("Firebase")
          ? "firebase.json"
          : tool("deployment").includes("Render")
            ? "render.yaml"
            : tool("deployment").includes("Cloudflare")
              ? "wrangler.toml"
              : "docs/deployment.md",
        purpose: `Document/build configuration for ${tool("deployment")}; adapt to the selected runtime.`,
      },
      {
        path: ".github/workflows/ci.yml",
        purpose:
          "Install pinned dependencies, check types, test and build before publishing.",
      },
      {
        path: ".env.example",
        purpose:
          "Document configuration names and scope only; keep secret values in the host’s secret store.",
      },
      {
        path: "docs/runbook.md",
        purpose:
          "Smoke checks, redacted logs, backup/restore and rollback ownership.",
      },
    ],
  };
  const designSteps = designWorkflow(r, plan.decisions, plan.pages);
  const scopeTasks = tasks;
  const steps =
    area === "uiux"
      ? designSteps
      : scopeTasks
          .flatMap((t) =>
            t.implementation.map((explanation, i) => ({
              title: `${i + 1}. ${t.title}`,
              explanation,
              tool: selected,
              helper: coding,
              output: t.expectedResult.join("; "),
              done: t.tests,
            })),
          )
          .slice(0, 12);
  const flows: Record<ImplementationArea, string[]> = {
    uiux: [
      "Requirements",
      ...r.coreUserJourney.slice(0, 3).map((s) => s.label),
      "Wireframes",
      tool("design"),
      tool("frontend"),
    ],
    frontend: [
      primary?.route || "Entry route",
      firstAction,
      "Client validation",
      choice("backend") ? tool("backend") : "Reviewed public content",
      "Loading / success / error UI",
    ],
    backend: [
      firstAction,
      "Bounded input validation",
      r.authentication.required
        ? tool("authentication") + " identity + ownership"
        : "Public abuse controls",
      "Domain operation",
      tool("database", "No persistence"),
      "Safe response → UI",
    ],
    database: [
      tool("authentication", "Public data policy"),
      "Scoped query",
      primaryEntity?.name || "No stored records",
      "Field / relationship validation",
      "Persist → refresh → recover",
    ],
    authentication: [
      "Sign in",
      tool("authentication"),
      "Verified session",
      "Load permitted profile / memberships",
      primary?.route || "Protected route",
      "Sign out / expired session",
    ],
    ai: [
      "User action",
      "Authorized context",
      "Prompt",
      tool("ai"),
      "Output schema validation",
      "Permitted app logic",
      tool("database", "No persistence"),
      "UI / recoverable error",
    ],
    integrations: [
      firstAction,
      "Typed client",
      tool("backend", "Public content"),
      ...plan.decisions
        .filter((d) =>
          ["payments", "storage", "email", "notifications", "vector"].includes(
            d.category,
          ),
        )
        .map((d) => d.selected.name),
      "Validated result → UI",
    ],
    testing: [
      "Requirement",
      "Isolated fixture",
      "Action",
      "Observed result",
      "Assertion",
      "CI evidence",
    ],
    security: [
      "Untrusted input",
      "Identity / rate limit",
      "Action permission",
      primaryEntity?.name || "Public content",
      "Redacted audit / denial",
    ],
    deployment: [
      "Local code",
      "GitHub",
      "CI checks",
      "Build",
      tool("deployment"),
      "Production smoke test",
      "Monitor / rollback",
    ],
  };
  const details: GuideDetail[] = [];
  if (area === "uiux") {
    for (const p of plan.pages)
      details.push({
        title: `Page design · ${p.name}`,
        description: p.purpose,
        facts: [
          ["Route", p.route],
          ["Users", p.role],
          ["Main action", p.buttons[0]?.label || "Read content"],
          ["Primary CTA result", p.buttons[0]?.result || p.userGoal],
          [
            "Secondary CTA",
            p.buttons[1]?.label || "No secondary action required",
          ],
          [
            "Desktop",
            `${r.designPreferences.navigation} navigation; ${r.designPreferences.density} content density`,
          ],
          ["Mobile", p.responsive],
          ["First-use state", p.states.empty],
          ["Failure", p.states.error],
        ],
        items: p.components,
      });
    const system: GuideDetail[] = [
      {
        title: "Design system · Colors",
        items: b.uiux.colorPalette.map(
          (c) => `${c.role}: ${c.hex} — ${c.usage}`,
        ),
      },
      {
        title: "Design system · Typography",
        items: [
          `Headings: ${b.uiux.typography.headingFont}`,
          `Body: ${b.uiux.typography.bodyFont}`,
          `Code: ${b.uiux.typography.codeFont}`,
          b.uiux.typography.scaleNotes,
        ],
      },
      {
        title: "Design system · Spacing & radius",
        items: [
          `Use a 4px rhythm with ${r.designPreferences.density === "compact" ? "12–16" : "16–24"}px panel padding and clear group boundaries.`,
          `Use ${/minimal|editorial/i.test(r.designPreferences.style) ? "subtle 4–8px" : "consistent 8–16px"} corners; keep overlays distinct from cards.`,
        ],
      },
      {
        title: "Design system · Buttons & inputs",
        items: [
          `Primary action: ${firstAction}. Define default, focus, loading and disabled states.`,
          `Label fields such as ${primary?.fields.join(", ") || "any future form input"}; keep values on failure and errors beside their control.`,
        ],
      },
      {
        title: "Design system · Cards, navigation & tables",
        items: [
          `Use ${r.designPreferences.navigation} navigation. Active destinations have text and a visible indicator.`,
          `Group ${features} by the user’s goal, not database internals.`,
          r.dataRequirements.length
            ? "Use semantic tables only for genuinely comparable records; show essential columns or cards on phones."
            : "Use content cards; do not introduce data tables into this public content site.",
        ],
      },
      {
        title: "Design system · Modals & feedback",
        items: [
          "Dialogs name their purpose, contain keyboard focus, close with Escape and return focus.",
          "Loading communicates work; empty states explain the first action; failures preserve input and offer a safe retry.",
          r.notifications.enabled
            ? `Notification triggers: ${r.notifications.triggers.join(", ")}. Respect preferences and announce important updates.`
            : "Use inline success feedback; do not add push notifications outside scope.",
        ],
      },
      {
        title: "Design system · Mobile & accessibility",
        items: distinct([
          ...r.designPreferences.accessibility,
          ...b.uiux.accessibilityChecklist,
          "Visible focus, meaningful labels, sufficient contrast, reduced motion and touch targets around 44px.",
        ]),
      },
    ];
    details.push(...system);
  }
  if (area === "frontend")
    details.push({
      title: "Frontend responsibilities",
      facts: [
        ["Framework", tool("frontend")],
        [
          "Routing",
          frontend === "nextjs"
            ? "App Router and route segments"
            : frontend === "astro"
              ? "File-based Astro pages"
              : frontend === "sveltekit"
                ? "SvelteKit file-based routes"
                : frontend === "flutter"
                  ? "Flutter navigation with deep-link handling"
                  : frontend === "expo"
                    ? "Expo Router"
                    : "React route boundaries; use an existing router before adding one",
        ],
        [
          "Styling",
          frontend === "flutter"
            ? "Flutter ThemeData and shared widgets"
            : b.overview.recommendedStack.styling || "Existing design tokens",
        ],
        [
          "Local state",
          frontend === "flutter"
            ? "Widget state; introduce a state library only for shared needs"
            : "Component state; shared state only when multiple routes need it",
        ],
        [
          "Server data",
          r.dataRequirements.length
            ? "Typed service layer with cancellation and refresh after mutations"
            : "Static/content loading; no server-state library required",
        ],
        ["Forms", primary?.fields.join(", ") || "No form on the primary page"],
        ["Deployment", tool("deployment")],
      ],
      items: [
        `Routes: ${plan.pages.map((p) => p.route).join(", ")}.`,
        `Validate ${primary?.fields.join(", ") || "any user input"} before requests; the server still validates independently.`,
        `Loading, empty, error, success, keyboard and responsive behavior are required for ${firstAction}.`,
      ],
    });
  if (area === "backend" || area === "integrations")
    for (const e of b.backend.endpoints)
      details.push({
        title: `${e.method} ${e.path}`,
        description: e.summary,
        facts: [
          [
            "Authentication",
            e.authRequired
              ? `${tool("authentication")}; verify identity, then resource ownership`
              : "Public request with input and abuse controls",
          ],
          [
            "Validation",
            "Bound lengths, types and allowed fields; never accept owner/role/prices as authority",
          ],
          ["Database", entities || "No stored data"],
          [
            "Success",
            e.method === "POST"
              ? "201 for a created resource; otherwise document 200/202 explicitly"
              : "200 with the documented response",
          ],
          [
            "Called from",
            plan.pages
              .filter((p) => p.dataRead.length || p.dataWritten.length)
              .map((p) => p.route)
              .join(", ") ||
              primary?.route ||
              "the primary flow",
          ],
        ],
        items: e.commonErrors,
        code: `REQUEST\n${e.requestPayload || "No body"}\n\nRESPONSE\n${e.responsePayload}`,
      });
  if (area === "integrations")
    for (const d of plan.decisions.filter((d) =>
      ["payments", "storage", "email", "notifications", "vector"].includes(
        d.category,
      ),
    ))
      details.push({
        title: d.selected.name,
        description: d.reason,
        facts: [
          [
            "Called from",
            `${serverRoot}/integrations/; ${r.coreUserJourney.map((s) => s.label).join(" → ")}`,
          ],
          [
            "Credentials",
            "Server secret store; use only short-lived scoped public access where documented",
          ],
          [
            "Request / response",
            d.category === "payments"
              ? "Server-verified amount → checkout session → signed payment event"
              : d.category === "storage"
                ? "Validated media type/size → scoped upload URL → private asset reference"
                : "Validated domain event/query → provider adapter → normalized result",
          ],
          [
            "Failure",
            "Bound timeouts; preserve pending work; retry only idempotent operations",
          ],
          [
            "Rate limits",
            "Use provider-documented quotas, bounded retries/backoff and per-user limits; verify current plan",
          ],
          [
            "Fallback",
            d.category === "payments"
              ? "Keep checkout pending; never mark an unverified payment as paid"
              : "Show a recoverable unavailable/pending state; do not claim delivery or completion",
          ],
        ],
        items: [d.selected.limitation],
      });
  if (area === "database")
    for (const t of b.database.tables)
      details.push({
        title: `${database === "firestore" ? "Collection" : "Entity"} · ${t.name}`,
        description: t.description,
        facts: [
          [
            "Ownership",
            r.dataRequirements.find((d) => d.name === t.name)?.owner ||
              r.userRoles
                .map((u) => `${u.name}: ${u.permissions.join("; ")}`)
                .join(" | "),
          ],
          [
            "Reads",
            plan.pages
              .filter((p) => p.dataRead.includes(t.name))
              .map((p) => p.route)
              .join(", ") || "Review the consuming page’s scoped query",
          ],
          [
            "Writes",
            "Validate allowed fields and derive the owner from verified identity",
          ],
          [
            "Indexes",
            `Review ${
              t.fields
                .filter(
                  (f) =>
                    f.isForeign ||
                    /owner|workspace|created|status/.test(f.name),
                )
                .map((f) => f.name)
                .join(", ") || "the actual query filter/sort fields"
            }; add composite indexes only for real queries`,
          ],
          [
            "Security",
            database === "firestore"
              ? "Firestore rules and emulator denial tests"
              : database === "supabase"
                ? "PostgreSQL RLS, least-privilege roles and policy tests"
                : "Least-privilege database roles and trusted API authorization",
          ],
        ],
        items: t.fields.map(
          (f) =>
            `${f.name} · ${f.type} · ${f.isNullable ? "optional" : "required"}${f.isPrimary ? " · primary key" : ""}${f.isForeign ? " · relationship" : ""} — ${f.description}`,
        ),
        code: JSON.stringify(t.sampleRow, null, 2),
      });
  if (area === "database") {
    for (const [id, code] of Object.entries(b.database.featureSchemaDrafts || {})) {
      if (typeof code === "string") details.push({
        title: `Approved feature schema · ${id}`,
        description: "Proposed setup from an approved feature plan; review against the current environment before running it.",
        code,
      });
    }
  }
  if (area === "database" && b.database.relationships.length)
    details.push({
      title: "Data relationships",
      items: b.database.relationships.map(
        (rel) =>
          `${rel.fromTable}.${rel.fromField} → ${rel.toTable}.${rel.toField} (${rel.type})`,
      ),
      description:
        database === "firestore"
          ? "Use document references/IDs and enforce access explicitly; Firestore does not perform SQL joins."
          : "Review foreign keys, cascade behavior and tenant ownership before creating the migration.",
    });
  if (area === "authentication")
    details.push({
      title: "Identity and permissions",
      facts: [
        ["Who can log in", r.targetUsers.join(", ")],
        [
          "How",
          r.authentication.methods.join(", ") ||
            "Select a provider method before implementation",
        ],
        [
          "After login",
          `Restore the requested route, then load only permitted ${entities || "profile data"}`,
        ],
        ["Public access", r.authentication.publicAccess],
        [
          "Protected routes",
          plan.pages
            .filter((p) => p.authRequired)
            .map((p) => p.route)
            .join(", ") || "No protected route is currently recorded",
        ],
      ],
      items: r.userRoles.map((u) => `${u.name}: ${u.permissions.join("; ")}`),
      description:
        "Authentication means “Who are you?” Authorization means “What may you do?” A hidden button is not an access rule.",
    });
  if (area === "ai")
    for (const a of r.aiRequirements)
      details.push({
        title: a.capability,
        description: `Help ${r.targetUsers.join(", ")} achieve ${r.primaryGoal}.`,
        facts: [
          ["Input", a.context.join("; ")],
          [
            "Model responsibility",
            `Use ${tool("ai")} for ${a.capability}; do not let model output grant permissions or directly execute actions`,
          ],
          ["Output", a.output],
          ["Validation", a.validation],
          ["Fallback", a.fallback],
          [
            "Security",
            "Authorized context only, no privileged credentials in the browser, bounded input/output and injection-resistant action validation",
          ],
          [
            "Failure state",
            "Keep the request and draft; explain unavailable/timeout/invalid output and offer a safe retry",
          ],
        ],
        items: [
          `Evaluate representative ${a.capability} examples for quality, latency, token cost, privacy, context and structured output.`,
          `Compare ${
            choice("ai")
              ?.alternatives.map((t) => t.name)
              .join(", ") || "appropriate providers"
          } using those examples; no unmeasured best-model claim is implied.`,
        ],
      });
  if (area === "deployment")
    details.push({
      title: "Release process",
      facts: [
        ["Application host", tool("deployment")],
        ["Backend runtime", tool("backend", "No application server")],
        ["Database host", tool("database", "No database")],
        [
          "Frontend build",
          `Use the repository’s ${tool("frontend")} install/check/build scripts`,
        ],
      ],
      items: [
        `Check ${tool("deployment")} runtime compatibility with ${tool("backend", "static content")}; static hosting alone cannot execute a separate server.`,
        r.dataRequirements.length
          ? "Apply reviewed migrations/rules and verify backup/restore before releasing dependent code."
          : "No database migration is needed for this public content project.",
        "Set exact auth redirect domains and public API origins where applicable.",
        "CI must pass before publishing. Verify a real primary journey on the permanent domain, then monitor errors.",
        "Keep the previous known-good application and a compatible schema. Review rollback before destructive migrations.",
      ],
    });
  if (area === "deployment")
    details.push({
      title: "Configuration names and scopes",
      description:
        "Configure values securely in the chosen host. Browser-safe identifiers are not privileged provider credentials.",
      items: productEnvironment(plan).map(
        (v) => `${v.name} · ${v.scope} — ${v.purpose}`,
      ),
    });
  if (area === "security")
    details.push({
      title: "Threats and controls",
      items: [
        r.authentication.required
          ? `Verify ${tool("authentication")} tokens, role membership and cross-owner record access.`
          : "Keep publishing privileged; do not add accounts without a product requirement.",
        `Validate ${primary?.fields.join(", ") || "untrusted URL/query input"} and encode user-controlled text to prevent XSS.`,
        r.dataRequirements.length
          ? `Protect ${entities}; test denied access as well as allowed access.`
          : "Limit public forms and outbound links; do not expose unpublished content.",
        "Keep secrets out of source, client bundles and logs; add secret scanning and dependency review.",
        "For cookie-based mutations use CSRF protection and appropriate SameSite settings; configure exact trusted origins.",
        ...(r.aiRequirements.length
          ? [
              "Treat retrieved documents and model responses as untrusted; apply action allowlists and context isolation.",
            ]
          : []),
        ...(r.payments.online
          ? [
              "Verify signed webhooks, server totals and idempotent payment events.",
            ]
          : []),
      ],
      description: `${tool("security")} covers part of the review. Pair static/dependency checks with authorized OWASP ZAP runtime checks and manual business-authorization tests.`,
    });
  const tests: GuideTest[] = [
    {
      type: area === "uiux" ? "Design review" : "E2E",
      action: `As ${r.userRoles[0]?.name || "the primary user"}, open ${primary?.route || "/"} and choose “${firstAction}”.`,
      expected: primary?.buttons[0]?.result || r.primaryGoal,
      failure:
        "Keep context and input, show an actionable error, and never claim completion.",
    },
    {
      type: "Responsive & accessibility",
      action:
        "Check keyboard-only use, visible focus, 360–1920px layouts and reduced motion.",
      expected: `${firstAction} stays reachable; content and validation remain readable.`,
      failure:
        "Identify the exact clipped control or lost focus step and correct it before sign-off.",
    },
    ...(scopeTasks[0]?.tests || []).map((action) => ({
      type:
        area === "database"
          ? "Integration / access policy"
          : area === "backend" || area === "integrations"
            ? "API / integration"
            : "Acceptance",
      action,
      expected: `The documented ${info.title.toLowerCase()} contract is met for ${project.title}.`,
      failure:
        "Record the observed result and keep the task open until the assertion passes.",
    })),
    ...(area === "testing"
      ? [
          {
            type: "Unit",
            action: `Run validation and transition cases for ${features}.`,
            expected:
              "Valid inputs produce the documented transition; malformed values are rejected without a side effect.",
            failure:
              "Report the exact failing input and assertion; avoid testing only implementation details.",
          },
          {
            type: "Component",
            action: `Render ${primary?.name || "the primary page"} in loading, empty, error and populated states.`,
            expected:
              "Labels, validation, focus and retry behavior match the page contract.",
            failure: "Preserve form values and expose an accessible error.",
          },
          ...(r.authentication.required
            ? [
                {
                  type: "Security / authentication",
                  action:
                    "Try a private route signed out and request another owner’s record while signed in.",
                  expected:
                    "Sign-in is requested where required and cross-owner access is denied at the data/server boundary.",
                  failure:
                    "No private record is returned; treat leakage as a release blocker.",
                },
              ]
            : []),
          ...(r.aiRequirements.length
            ? [
                {
                  type: "AI failure",
                  action: `Inject timeout, malformed output and unavailable responses for ${r.aiRequirements.map((a) => a.capability).join(", ")}.`,
                  expected:
                    "No invented answer or action; the draft survives and the user can retry safely.",
                  failure:
                    "Do not store the failed model response as validated success.",
                },
              ]
            : []),
        ]
      : []),
  ];
  const promptContext = `PROJECT: ${project.title}\nPURPOSE: ${r.primaryGoal}\nIDEA: ${r.idea}\nUSERS: ${r.targetUsers.join(", ")}\nAPPROVED FEATURES: ${features}\nSELECTED STACK (authoritative; overrides earlier suggestions):\n${plan.decisions.map((d) => `${d.category}: ${d.selected.name}`).join("\n")}\nACCESS: ${r.userRoles.map((u) => `${u.name}: ${u.permissions.join("; ")}`).join(" | ")}\nJOURNEY: ${r.coreUserJourney.map((s) => s.label).join(" → ")}\nSKILL: ${r.userSkillLevel}`;
  const promptTool = area === "uiux" ? tool("prototyping", tool("design")) : coding;
  const prompts: GuidePrompt[] = [{
    title: inScope ? `${info.title} build prompt` : `${info.title} scope review`,
    tool: promptTool,
    text: projectPrompt(project, plan, area, {
      tool: promptTool,
      goal: [info.what, scopeTasks[0]?.goal, ...steps.slice(0, 5).map(s => s.explanation)].filter(Boolean).join("\n"),
      files: fileSets[area].map(f => f.path),
      scope: inScope,
      checks: scopeTasks[0]?.tests,
    }),
  }];
  if (inScope && area === "frontend") {
    for (const page of plan.pages) {
      const title = `Build ${page.name} · ${page.route}`;
      prompts.push({ title, tool: coding, text: projectPrompt(project, plan, area, {
        tool: coding, goal: `${title}. Limit the change to this route and its shared dependencies.`,
        focus: { page }, checks: page.acceptanceCriteria,
      }) });
    }
  }
  if (inScope && area === "backend") {
    for (const endpoint of b.backend.endpoints) {
      const title = `${endpoint.method} ${endpoint.path}`;
      prompts.push({ title, tool: coding, text: projectPrompt(project, plan, area, {
        tool: coding, goal: `Implement and test only ${title}. Preserve the interface used by other callers.`,
        focus: { endpoint },
      }) });
    }
  }
  if (inScope && area === "database") {
    for (const table of b.database.tables) {
      const title = `Model ${table.name}`;
      prompts.push({ title, tool: coding, text: projectPrompt(project, plan, area, {
        tool: coding, goal: `${title} and check its relationships. Keep unrelated records unchanged.`,
        focus: { table },
      }) });
    }
  }
  if (area === "uiux")
    for (const p of plan.pages)
      prompts.push({
        title: `Design ${p.name}`,
        tool: tool("design"),
        text: `${promptContext}\n\nOpen ${tool("design")}; use its available AI features or this brief manually. Design ${p.name} (${p.route}) for ${p.role}. Purpose: ${p.purpose}. Main action: ${p.buttons[0]?.label || "Read content"}. Sections: ${p.components.join(", ")}.\nStyle: ${r.designPreferences.style}; theme: ${r.designPreferences.theme}; navigation: ${r.designPreferences.navigation}.\nInclude: ${Object.entries(
          p.states,
        )
          .map(([k, v]) => `${k}: ${v}`)
          .join(
            "\n",
          )}.\nDesktop and mobile: ${p.responsive}. Accessibility: ${p.accessibility.join("; ")}.\nDeliver: wireframe, high-fidelity responsive layouts, reusable tokens and interaction notes for ${tool("frontend")}. Do not invent features or live data. Use ${tool("prototyping", "the selected design tool")} for UI exploration and ${coding} for repository implementation.`,
      });
  const issueSets: Record<ImplementationArea, Array<[string, string]>> = {
    uiux: [
      [
        "The primary action is hard to find",
        `Review contrast, order and competing CTAs on ${primary?.name || "the main page"}.`,
      ],
      [
        "Mobile design does not fit",
        "Inspect fixed widths, long labels, overflow and keyboard focus at 360px.",
      ],
    ],
    frontend: [
      [
        "The page is blank",
        `Check the browser’s first runtime error, the route ${primary?.route || "/"} and the ${tool("frontend")} entry point.`,
      ],
      [
        "Data does not load",
        `Inspect the actual request status, ${tool("backend", "content")} URL, session and response shape; do not hide an error behind an empty array.`,
      ],
    ],
    backend: [
      [
        "The operation returns 401/403",
        `Check ${tool("authentication", "the access policy")}, token verification and resource permission separately.`,
      ],
      [
        "A repeated request creates duplicates",
        "Use a domain idempotency key or unique constraint for mutations; retry only safe operations.",
      ],
    ],
    database: [
      [
        "A record disappears after refresh",
        `Verify the write reached ${tool("database")}, its owner fields and the consuming query.`,
      ],
      [
        "A query is denied or needs an index",
        `Inspect ${database === "firestore" ? "Firestore rules and composite index requirements" : database === "supabase" ? "RLS policies and query indexes" : "trusted API authorization and indexes"} with isolated owner/other-owner test data.`,
      ],
    ],
    authentication: [
      [
        "Sign-in returns to the wrong place",
        `Check ${tool("authentication")} authorized domains/callback URLs and preserve the requested route.`,
      ],
      [
        "Signed-in users see another owner’s data",
        "Check trusted query scoping and record-level rules, not just the client route guard.",
      ],
    ],
    ai: [
      [
        "Verification or provider request fails",
        "Inspect the first failed endpoint and its sanitized error reason. Check enabled APIs, registration, key restrictions and project settings; do not repeatedly retry a throttled provider.",
      ],
      [
        "Output is invalid or misleading",
        `Validate ${r.aiRequirements[0]?.output || "the response schema"} and evaluate sources; reject unsupported claims before saving.`,
      ],
    ],
    integrations: [
      [
        "The browser request is blocked",
        `Inspect configured API origin, CORS, method and ${tool("backend", "service")} runtime; do not use a server secret in browser code.`,
      ],
      [
        "A provider times out",
        "Bound the deadline, preserve pending state, retry only idempotent work and reconcile webhook events where applicable.",
      ],
    ],
    testing: [
      [
        "The test passes but the product fails",
        "Review whether mocks bypass the actual authorization, persistence or provider boundary. Add a representative integration test.",
      ],
      [
        "CI is flaky",
        "Use isolated fixtures, wait for observable UI state and remove shared-account/test-order assumptions.",
      ],
    ],
    security: [
      [
        "A scanner is clean but access is unsafe",
        "Attempt direct cross-owner and role-escalation requests in an authorized test environment. Static analysis alone is insufficient.",
      ],
      [
        "A secret appears in a bundle or log",
        "Remove it, rotate the exposed credential through the provider, restrict access and add a regression/secret scan.",
      ],
    ],
    deployment: [
      [
        "Deep links fail after release",
        `Check ${tool("deployment")} routing/SSR adapters and ${primary?.route || "/"} directly after refresh.`,
      ],
      [
        "The frontend loads but server calls fail",
        `Check that ${tool("backend", "any required service")} is actually hosted and reachable; inspect environment scopes and API origins.`,
      ],
    ],
  };
  const done = inScope
    ? distinct(
        area === "uiux"
          ? designSteps.flatMap((s) => s.done)
          : scopeTasks.flatMap((t) => t.definitionOfDone),
      )
    : [
        `The approved first version works without ${info.title.toLowerCase()}.`,
        `No unnecessary ${info.title.toLowerCase()} service, credential or dependency has been added.`,
      ];
  const whyByArea: Record<ImplementationArea, string> = {
    uiux: `${r.targetUsers.join(", ")} need a clear path through ${plan.pages.map((p) => p.name).join(", ")}. Design makes “${firstAction}” easy to find and defines the states frontend must implement.`,
    frontend: `${tool("frontend")} turns ${plan.pages.length} planned screens into the working journey: ${r.coreUserJourney.map((s) => s.label).join(" → ")}. Each action needs a real handler and recoverable UI states.`,
    backend: `${features} need trusted rules outside the browser. ${tool("backend")} validates those operations before changing ${entities || "application state"}.`,
    database: `${r.dataRequirements.map((d) => d.name).join(", ")} must survive refresh with ownership and retention rules. ${tool("database")} stores those records; the UI cannot substitute for persistence.`,
    authentication: `${r.userRoles.map((u) => u.name).join(", ")} have different access responsibilities. ${tool("authentication")} verifies identity; your data/server rules still decide access to ${entities || "private operations"}.`,
    ai: `${r.aiRequirements.map((a) => a.capability).join(", ")} need authorized context and checked results. ${tool("ai")} handles model reasoning while your app remains responsible for data access, actions and failure recovery.`,
    integrations: `${firstAction} must connect the interface to ${tool("backend", "the reviewed service contracts")}${r.payments.online ? " and verified payments" : ""}${r.uploads.enabled ? " and private uploads" : ""}. Explicit contracts prevent mismatched payloads and duplicate work.`,
    testing: `Checks must prove ${r.successCriteria.join("; ") || r.primaryGoal}. Test the actual journey and its failure paths before marking it complete.`,
    security: `${entities || "Public content and publishing controls"} need protection from unauthorized changes and untrusted input. Review ${r.authentication.required ? "identity, role permissions and record ownership" : "publishing access and public abuse limits"} at trusted boundaries.`,
    deployment: `${tool("frontend")} and ${tool("backend", "public content")} must run independently of a developer’s machine. ${tool("deployment")} needs verified runtime/configuration, smoke checks and a recovery plan.`,
  };
  return {
    area,
    title: info.title,
    inScope,
    what: info.what,
    why: inScope
      ? whyByArea[area]
      : `The current requirements exclude ${info.title.toLowerCase()}. Start with ${features}; add this capability only when a reviewed user need requires it.`,
    selected: inScope ? selected : "Not required for this version",
    rationale,
    facts: [
      ["Project", project.title],
      ["Users", r.targetUsers.join(", ")],
      ["Selected approach", inScope ? selected : "Outside current scope"],
      ["AI helper", area === "uiux" ? tool("prototyping", coding) : coding],
      ...(area === "uiux"
        ? ([
            ["Style", r.designPreferences.style],
            [
              "Navigation / theme",
              `${r.designPreferences.navigation} / ${r.designPreferences.theme}`,
            ],
            [
              "Mobile priority",
              r.platform.mobilePriority ? "High" : "Responsive baseline",
            ],
            ["Frontend handoff", tool("frontend")],
          ] as Array<[string, string]>)
        : []),
    ],
    steps: inScope ? steps : [],
    files: inScope ? fileSets[area] : [],
    flow: inScope
      ? flows[area]
      : [
          "Approved requirements",
          `${info.title} excluded`,
          "Build the primary journey",
        ],
    decisions: plan.decisions.filter((d) =>
      info.categories.includes(d.category),
    ),
    details: inScope ? details : [],
    tests,
    prompts,
    done,
    troubleshooting: issueSets[area].map(([problem, check]) => ({
      problem,
      check,
      prompt: `${promptContext}\nDEBUG ${info.title}: ${problem}.\nCheck: ${check}\nAsk me for the exact sanitized error and relevant source. Inspect existing files, propose the smallest fix and show a verification step. Never request credentials.`,
    })),
    tasks,
    nextArea: nextAreas[area],
    glossary:
      r.userSkillLevel === "beginner"
        ? [
            [
              "API",
              "A contract that lets one part of your app request data or an action from another.",
            ],
            [
              "Authorization",
              "Checking whether this person may perform this action on this record.",
            ],
            [
              "Schema",
              "The expected fields, types and rules for stored data or an API result.",
            ],
            [
              "Migration",
              "A versioned, reviewable change to database structure.",
            ],
            [
              "Prototype",
              "A way to test an interaction; it does not prove the backend exists.",
            ],
          ]
        : r.userSkillLevel === "advanced"
          ? [
              [
                "Architecture review",
                `Review concurrency, scoped caching, idempotency, deployment/runtime compatibility and an explicit SLO for ${firstAction}.`,
              ],
            ]
          : [
              [
                "Architecture review",
                `Keep ${firstAction} typed across screen, API and data boundaries; make failure handling observable.`,
              ],
            ],
  };
}
