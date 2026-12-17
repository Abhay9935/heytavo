import type { Project } from "../types/blueprint";
import type {
  ProjectRequirements,
  ProductDomain,
  UserRole,
} from "../types/projectRequirements";
import {
  discover,
  discoveryQuestions,
  isResolved,
  type DiscoveryDraft,
} from "../components/discovery/discoveryEngine";
export const splitRequirements = (value = "") => [
  ...new Set(
    value
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean),
  ),
];
export const requirementId = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 70) || "item";
export function classifyProduct(text: string): ProductDomain {
  if (/\b(?:clinic|clinics|medical practice|doctor.s office)\b/i.test(text)) return "healthcare";
  if (/\brestaurant\b/i.test(text) && /reserv|book/i.test(text)) return "reservations";
  if (/student (?:records?|management|attendance)|school management/i.test(text)) return "student_records";
  if (/feedback (platform|portal|dashboard|system|app)|customer feedback/i.test(text)) return "feedback";
  // A student's role alone says nothing about the product they need.
  if (
    /\b(?:equipment|instruments?|microscopes?|labs?|rooms?|desks?|courts?)\b/i.test(text) &&
    /\b(?:book(?:ings?)?|reserve[ds]?|reserving|reservations?)\b/i.test(text) &&
    !/\b(?:no|without|exclude)\s+(?:\w+\s+){0,2}(?:bookings?|reservations?)\b/i.test(text)
  ) return "booking";
  if (/food|restaurant|delivery|takeaway/i.test(text)) return "delivery";
  if (
    /project management|task management|kanban|milestone|team task/i.test(text)
  )
    return "management";
  if (
    /e.?commerce|online store|shopping|inventory|checkout|marketplace|shop app/i.test(
      text,
    )
  )
    return "commerce";
  if (/research|literature|citation|paper|scientific|\brag\b/i.test(text))
    return "research";
  if (/collaborat|shared whiteboard|team chat|co.edit/i.test(text))
    return "collaboration";
  if (/\b(?:students?|college|university)\b/i.test(text) &&
      /\b(?:upload|share|organize|review|summarize|save)\s+(?:(?:my|class|lecture|study|their)\s+)?notes\b/i.test(text))
    return "education";
  if (
    /placement|education|learn|study|course|interview|practice (?:tests?|questions?|exams?)|quiz|lesson/i.test(
      text,
    )
  )
    return "education";
  if (/portfolio|landing page|static site|brochure/i.test(text))
    return "portfolio";
  if (/enterprise|internal tool|sso|employee|compliance/i.test(text))
    return "enterprise";
  return "custom";
}
function rolesFrom(
  text: string,
  users: string[],
  permissions: string,
): UserRole[] {
  if (!text || /one primary|single|same role/i.test(text))
    return [
      {
        id: "primary_user",
        name: users[0] || "Primary user",
        goal: "Complete the main user journey",
        permissions: [
          permissions || "Read and change their own information only",
        ],
      },
    ];
  // A permission sentence stays whole even if the actions contain commas.
  const rule = text.match(/^(?:only )?(.{1,55}?)\s+(?:can|may|must|should|will|are allowed to|have access|need to|manage|approve|review|confirm|create|view|submit|edit|delete|request)\b/i);
  if (rule || /[.!?]|\b(?:only|except|access|allowed|permission)\b/i.test(text)) {
    const name = rule?.[1].trim() || users[0] || "Primary user";
    return [{id: requirementId(name), name, goal: "Follow the agreed access rules",
      permissions: [...new Set([text, permissions].filter(Boolean))]}];
  }
  const names = text
    .split(/[,;]|\s+and\s+|\s*&\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!names.length) return rolesFrom("", users, permissions);
  return names.map((name) => ({
    id: requirementId(name),
    name,
    goal: /owner|admin|teacher|seller|manager/i.test(name)
      ? "Manage the explicitly assigned content and workflow"
      : "Complete the main user journey",
    permissions: [
      permissions ||
        "Access only records assigned to this role; enforce privileged mutations separately",
    ],
  }));
}
export function requirementsFromDiscovery(
  draft: DiscoveryDraft,
): ProjectRequirements {
  const d = discover(draft),
    a = draft.answers;
  const users = splitRequirements(d.users),
    domain = classifyProduct(`${a.idea} ${d.features.join(" ")}`);
  const rawJourney = a.journey || d.facts.journey || d.workflow;
  const steps = rawJourney
    .split(/\s*(?:→|->|\bthen\b)\s*/i)
    .map((s) => s.trim())
    .filter(Boolean);
  const roles = rolesFrom(a.roles || "", users, a.permissions || d.privacy);
  const confirmedItems = draft.intake?.items.filter((item) => item.section === "first" && item.approved);
  const features = confirmedItems ? confirmedItems.map((item) => item.text) : d.features.length
    ? d.features
    : [a.priorities || a.journey || a.idea || "Primary user journey"];
  const future = (draft.intake ? draft.intake.items.filter((item) => item.section === 'later' && item.approved).map((item) => item.text)
    : splitRequirements(a.future || "")).filter(
    (s) => !/nothing|no future|none/i.test(s),
  );
  const constraints = splitRequirements(a.constraints || "");
  if (a.personalization)
    constraints.push(`Personalization: ${a.personalization}`);
  if (draft.details.techStack)
    constraints.push(`Existing stack preference: ${draft.details.techStack}`);
  if (a.deployment && !/not sure/i.test(a.deployment))
    constraints.push(`Hosting preference: ${a.deployment}`);
  const budget = /free|no budget|open.source/i.test(
    `${a.idea} ${a.constraints}`,
  )
    ? "free-first"
    : /enterprise|contract|compliance/i.test(`${a.scope} ${a.constraints}`)
      ? "enterprise"
      : "flexible";
  const data = d.savesData
    ? splitRequirements(
        d.dataRequirements || d.workflow || features.join(", ") || a.idea,
      ).map((name) => ({
        name,
        purpose: `Persist ${name} so the user can return to the workflow.`,
        owner:
          roles.length > 1 ? "Authorized role / organization" : roles[0].name,
        private: true,
        retention:
          a.security || "Keep only as long as needed; provide deletion.",
      }))
    : [];
  const skill = /advanced|expert/i.test(a.experience || draft.knownSkill || "")
    ? "advanced"
    : /intermediate/i.test(a.experience || draft.knownSkill || "")
      ? "intermediate"
      : "beginner";
  const success = splitRequirements(a.success || d.facts.success || "");
  return {
    version: 1,
    idea: a.idea || "",
    problem: draft.intake?.facts?.problem || a.goal || d.facts.goal || a.idea || "",
    existingSolution: draft.intake?.facts?.current || a.reason || "Not specified",
    targetUsers: users,
    userRoles: roles,
    primaryGoal: a.goal || a.success || a.idea || "",
    coreUserJourney: (steps.length ? steps : [a.journey || features[0] || a.idea || "Primary user journey"]).map(
      (label, index) => ({
        id: `journey_${index}`,
        label,
        outcome: `${roles[0].name} can ${label.replace(/^./, (c) => c.toLowerCase())}.`,
        roleId: roles[0].id,
      }),
    ),
    mustHaveFeatures: features.map((name, index) => ({
      id: `feature_${requirementId(confirmedItems?.[index]?.id || name)}`,
      name,
      outcome: `${users[0] || "The user"} can ${name.replace(/^./, (c) => c.toLowerCase())}.`,
      priority: "must",
      origin:
        draft.acceptedRecommendations?.features ||
        draft.acceptedRecommendations?.priorities
          ? "recommended"
          : "requested",
    })),
    futureFeatures: future.map((name) => ({
      id: `future_${requirementId(name)}`,
      name,
      outcome: name,
      priority: "future",
      origin: "requested",
    })),
    dataRequirements: data,
    authentication: {
      required: d.needsLogin,
      methods: d.authMethods,
      publicAccess: d.simple
        ? "Public content and navigation"
        : "Public introduction; protect private saved work only",
      rationale: d.needsLogin
        ? "Identity is needed to restore and authorize the saved private workflow."
        : "The first user journey does not require private account data.",
      origin:
        a.accounts &&
        !draft.acceptedRecommendations?.accounts &&
        !/not sure|help me/i.test(a.accounts)
          ? "requested"
          : "recommended",
    },
    aiRequirements: d.aiRequired
      ? d.aiCapabilities.map((capability, index) => ({
          id: `ai_${index}`,
          capability: capability.replace(/Gemini assistant/i, "AI assistant"),
          context: splitRequirements(
            a.ai_context || d.dataRequirements || a.features || a.idea,
          ),
          output: /recommend/i.test(capability)
            ? "Ranked suggestions with reasons tied to the stated context"
            : /rag|search/i.test(capability)
              ? "An answer with source references and explicit uncertainty"
              : "A validated response scoped to the user action",
          validation:
            "Validate the expected schema, length, evidence and permitted context before displaying or saving.",
          fallback:
            "Preserve input and saved work; explain unavailability and allow retry without inventing an AI result.",
        }))
      : [],
    payments: {
      enabled: d.needsPayments,
      model: d.payments,
      online: d.onlinePayments,
    },
    realtimeRequirements: d.needsRealtime
      ? splitRequirements(d.realtime || d.workflow)
      : [],
    uploads: {
      enabled: d.uploads,
      purpose:
        a.uploads ||
        d.dataRequirements ||
        "Files supporting the main user journey",
    },
    notifications: {
      enabled: d.notifications,
      triggers: d.notifications
        ? splitRequirements(
            a.notifications || d.realtime || "Important workflow updates",
          )
        : [],
    },
    platform: {
      kind: d.platformText,
      mobilePriority: /mobile|phone|responsive/i.test(
        `${a.platform} ${a.constraints}`,
      ),
    },
    designPreferences: {
      style: draft.details.designStyle || a.design || "Clear and accessible",
      navigation: d.simple ? "navbar" : "sidebar",
      density: /compact|enterprise/i.test(a.design || "")
        ? "compact"
        : skill === "beginner"
          ? "comfortable"
          : "balanced",
      theme: /light/i.test(a.design || "")
        ? "Light-first with a user preference"
        : "Respect the user’s light/dark preference",
      accessibility: [
        "Visible keyboard focus",
        "Semantic controls with labels",
        "Readable contrast",
        "Reduced motion",
        "No horizontal overflow",
      ],
    },
    technicalConstraints: constraints,
    budget,
    deadline:
      draft.details.deadline ||
      a.constraints?.match(
        /(?:\d+\s*(?:days?|weeks?|months?)|tomorrow|this weekend)/i,
      )?.[0] ||
      "No fixed deadline specified",
    projectContext: a.scope || d.facts.scope || "Personal project",
    successCriteria: success.length
      ? success
      : features[0] ? [`The intended user completes ${features[0]}.`] : [],
    userSkillLevel: skill,
    domain,
    unanswered: draft.intake
      ? draft.intake.items.filter((item) => item.section === 'open' || !item.approved).map((item) => item.text)
      : discoveryQuestions(draft).filter((q) => !isResolved(draft, q.id)).map((q) => q.label),
  };
}
export function requirementsFromProject(project: Project): ProjectRequirements {
  const saved = project.blueprint.productPlan?.requirements;
  if (
    saved?.version === 1 &&
    Array.isArray(saved.mustHaveFeatures) &&
    Array.isArray(saved.userRoles)
  )
    return saved;
  const d = project.blueprint.geminiData?.discovery;
  if (d?.answers && typeof d.answers === "object")
    return requirementsFromDiscovery({
      version: 1,
      id: project.id,
      answers: d.answers,
      skipped: [],
      details: {
        title: project.title,
        designStyle: "",
        colorPreference: "",
        inspiration: "",
        deadline: "",
        frontendRequirements: "",
        backendRequirements: "",
        databaseRequirements: "",
        securityRequirements: "",
        techStack: "",
        ...d.details,
      },
    });
  const bp = project.blueprint;
  const users = splitRequirements(bp.overview.targetUser || "Project user");
  const features = bp.pages.map((page) => ({
    id: `feature_${page.id}`,
    name: page.name,
    outcome: page.userGoal || page.purpose,
    priority: "must" as const,
    origin: "imported" as const,
  }));
  return {
    version: 1,
    idea: project.appIdea,
    problem: bp.overview.summary,
    existingSolution: "Not recorded in the saved blueprint",
    targetUsers: users,
    userRoles: [
      {
        id: "primary_user",
        name: users[0] || "Project user",
        goal: bp.pages[0]?.userGoal || project.appIdea,
        permissions: ["Use the access rules recorded in this blueprint."],
      },
    ],
    primaryGoal: bp.overview.tagline || project.appIdea,
    coreUserJourney: bp.pages
      .filter((page) => !/sign in|auth/i.test(page.name))
      .map((page, index) => ({
        id: `journey_${index}`,
        label: page.name,
        outcome: page.userGoal,
        roleId: "primary_user",
      })),
    mustHaveFeatures: features,
    futureFeatures: [],
    dataRequirements: bp.database.tables.map((table) => ({
      name: table.name,
      purpose: table.description,
      owner: project.needsLogin
        ? "Signed-in owner"
        : "As specified in access rules",
      private: Boolean(project.needsLogin),
      retention: "Not recorded; review before production.",
    })),
    authentication: {
      required: Boolean(project.needsLogin ?? bp.authentication?.needed),
      methods: bp.authentication?.methods || [],
      publicAccess: "As recorded in page specifications",
      rationale: bp.backend.authStrategy,
      origin: "imported",
    },
    aiRequirements: project.needsAI
      ? [
          {
            id: "ai_existing",
            capability: "AI assistance from the saved blueprint",
            context: [project.appIdea],
            output: "Use the existing documented contract",
            validation: "Validate before applying",
            fallback: "Preserve input and show a retry state.",
          },
        ]
      : [],
    payments: {
      enabled: Boolean(project.needsPayments),
      model: "As recorded in the saved blueprint",
      online: Boolean(project.needsPayments),
    },
    realtimeRequirements: project.needsRealtime
      ? ["Realtime behavior from the saved project"]
      : [],
    uploads: {
      enabled: bp.database.tables.some((table) =>
        /file|upload|asset/i.test(table.name),
      ),
      purpose: "As recorded in the saved blueprint",
    },
    notifications: { enabled: false, triggers: [] },
    platform: {
      kind: project.targetPlatform,
      mobilePriority: project.targetPlatform === "mobile_first",
    },
    designPreferences: {
      style: bp.uiux.designRulesForBeginners[0] || "Existing project style",
      navigation: bp.pages.length > 3 ? "sidebar" : "navbar",
      density: "balanced",
      theme: "Existing theme",
      accessibility: bp.uiux.accessibilityChecklist,
    },
    technicalConstraints: [
      `Preserve the existing stack: ${bp.overview.recommendedStack.frontend}, ${bp.overview.recommendedStack.database}`,
    ],
    budget: "flexible",
    deadline: "Not specified",
    projectContext: "Existing project",
    successCriteria: bp.testing.map((test) => test.expectedResult),
    userSkillLevel: /advanced|expert/i.test(project.skillLevel || "")
      ? "advanced"
      : project.experienceLevel === "absolute_beginner"
        ? "beginner"
        : project.experienceLevel === "intermediate"
          ? "intermediate"
          : "beginner",
    domain: classifyProduct(project.appIdea + " " + project.title),
    unanswered: [],
  };
}
