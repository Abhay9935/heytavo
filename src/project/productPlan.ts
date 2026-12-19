import {
  reconcileApprovedFeatures,
  withApprovedFeatureTasks,
  persistedBuildTasks,
} from "../features/planning/featureIntegration";
import {
  frontendPagePath,
  serverLayout,
  databasePaths,
} from "./implementationPaths";
import { designBuildTask } from "./designWorkflow";
import { isProductPlan } from "./validateProductPlan";
import { discoveryArchitecture } from "../components/discovery/discoveryArchitecture";
import {
  newDiscovery,
  discover,
} from "../components/discovery/discoveryEngine";
import type {
  Blueprint,
  BuildGuidance,
  DbTable,
  Project,
  ScreenId,
} from "../types/blueprint";
import type {
  BuildTask,
  DashboardConfig,
  FeatureSpecification,
  PageSpecification,
  ProductPlan,
  ProjectRequirements,
  ToolCategory,
  ToolDecision,
  ToolSelections,
} from "../types/projectRequirements";
import { classifyProduct, requirementsFromProject, requirementId } from "./requirements";
import { aiToolLabel } from "./aiToolLabel";
import { recommendTools } from "./toolCatalog";

const unique = (items: string[]) => [...new Set(items.filter(Boolean))];
export const toolName = (
  decisions: ToolDecision[],
  category: ToolCategory,
  fallback = "Not required",
) => decisions.find((d) => d.category === category)?.selected.name || fallback;
const toolId = (decisions: ToolDecision[], category: ToolCategory) =>
  decisions.find((d) => d.category === category)?.selected.id;
const names = (r: ProjectRequirements) => r.mustHaveFeatures.map((f) => f.name);
const context = (r: ProjectRequirements) =>
  `${r.idea} ${names(r).join(" ")} ${r.coreUserJourney.map((s) => s.label).join(" ")}`;

const needsReview = (r: ProjectRequirements) =>
  /\b(?:approv(?:e|es|als?)|review requests?|decline|reject)\b/i.test(context(r)) &&
  !/\b(?:no|without) (?:staff )?approval/i.test(context(r));

/** Suggested implementation contracts, not claims about an already built application. */
export function productPages(
  r: ProjectRequirements,
  decisions: ToolDecision[],
): PageSpecification[] {
  const text = context(r),
    role = r.userRoles[0]?.name || "Visitor";
  const seeds: Array<[string, string, string, string[], string[], string[]]> =
    [];
  const add = (
    name: string,
    route: string,
    purpose: string,
    components: string[],
    fields: string[],
    actions: string[],
  ) => seeds.push([name, route, purpose, components, fields, actions]);
  if (r.domain === "portfolio") {
    add(
      "Introduction",
      "/",
      "Explain the value of the work or product",
      ["Value proposition", "Selected highlights", "Primary CTA"],
      [],
      ["Explore work", "Get started"],
    );
    if (/portfolio|project|work|case stud/i.test(text))
      add(
        "Selected work",
        "/work",
        "Help visitors assess the work",
        ["Project grid", "Case study detail", "Live and repository links"],
        ["Project title", "Summary", "Outcome", "Accessible image description"],
        ["Open case study", "Visit project"],
      );
    if (/contact|portfolio|hire|about/i.test(text))
      add(
        "About & contact",
        "/contact",
        "Turn interest into an intentional contact action",
        ["Background", "Contact links", "Availability note"],
        [],
        ["Open email client", "Open professional profile"],
      );
  } else if (r.domain === "healthcare") {
    add("Services & specialists", "/", "Find the right specialty and opening hours",
      ["Doctor profiles", "Specialties", "Services", "Opening hours"], ["Specialty"], ["View doctors"]);
    if (/book|appointment|availability|slots?/i.test(text)) {
      add("Appointments", "/appointments", "Request a free time with a doctor",
        ["Doctor", "Available slots", "Request status"], ["Doctor", "Date", "Time"], ["Request appointment"]);
      add("Staff schedule", "/staff", "Manage availability and review requests",
        ["Schedule", "Conflict warnings", "Appointment queue"], ["Doctor", "Slot"], ["Confirm", "Decline", "Manage availability"]);
    }
  } else if (r.domain === "reservations") {
    add("Table availability", "/tables", "Find seating for the party", ["Tables", "Service times"], ["Party size", "Time"], ["Find tables", "Request reservation"]);
    add("Reservation book", "/staff", "Manage seating capacity", ["Reservation queue", "Table assignments"], ["Date"], ["Assign table", "Cancel reservation"]);
  } else if (r.domain === "student_records") {
    add("Student roster", "/students", "Manage student records", ["Student list", "Enrollment details"], ["Name", "Class"], ["Find student", "Update enrollment"]);
    if (/attendance/i.test(text)) add("Attendance", "/attendance", "Record class attendance", ["Roll call"], ["Class", "Date"], ["Mark attendance"]);
  } else if (r.domain === "feedback") {
    add("Submit feedback", "/feedback", "Share a product suggestion", ["Feedback form", "Receipt"], ["Message"], ["Submit feedback"]);
    add("Feedback inbox", "/staff", "Respond to customer feedback", ["Status filter", "Feedback detail"], ["Status"], ["Review", "Respond"]);
  } else if (r.domain === "booking") {
    const resource = /equipment|instrument|microscope/i.test(text) ? "Equipment" : /room/i.test(text) ? "Room" : "Resource";
    const review = needsReview(r);
    add(
      resource + " availability", "/availability",
      "Find an available time and " + (review ? "request approval without promising a confirmed booking" : "reserve it once"),
      [resource + " list", "Time slot picker", "Local time zone", "Availability conflict"],
      [resource, "Start time", "End time"],
      ["Check availability", review ? "Request reservation" : "Reserve slot"],
    );
    add(
      "My reservations", "/reservations", "Show the current user's booking times and latest status",
      ["Reservation list", "Status", "Time range"], ["Date filter"], ["View reservation"],
    );
    if (review)
      add(
        "Reservation requests", "/approvals", "Review pending reservations and prevent overlapping approvals",
        ["Pending requests", "Resource schedule", "Decision feedback"],
        ["Request filter"], ["Review request", "Approve", "Decline"],
      );
  } else if (r.domain === "education") {
    add(
      "Learning dashboard",
      "/dashboard",
      r.primaryGoal,
      [
        "Goal picker",
        "Continue learning",
        "Practice queue",
        "Progress summary",
      ],
      ["Learning goal", "Current level"],
      ["Continue session", "Choose a goal"],
    );
    if (/learn|study|course|content|subject|notes/i.test(text))
      add(
        "Learning workspace",
        "/learn",
        "Work through content relevant to the current goal",
        ["Topic navigation", "Lesson content", "Notes", "Source references"],
        ["Topic", "Note text"],
        ["Open topic", "Save note", "Mark lesson reviewed"],
      );
    if (/practice|quiz|interview|assessment|exercise|feedback/i.test(text))
      add(
        "Practice & feedback",
        "/practice",
        "Practice a skill and understand the result",
        [
          "Question or interview view",
          "Answer input",
          "Feedback explanation",
          "Retry action",
        ],
        ["Answer", "Confidence"],
        ["Submit answer", "Review explanation", "Try again"],
      );
    if (r.dataRequirements.length)
      add(
        "Progress",
        "/progress",
        "Return to saved learning and identify the next useful action",
        ["Saved sessions", "Goal history", "Progress by topic"],
        ["Date range", "Topic filter"],
        ["Resume session", "Review history"],
      );
  } else if (["commerce", "delivery"].includes(r.domain)) {
    add(
      r.domain === "delivery" ? "Restaurants & menus" : "Product catalog",
      "/browse",
      "Find a suitable item before ordering",
      ["Search", "Category filters", "Item cards", "Availability"],
      ["Search query", "Category", "Location when needed"],
      ["View item", "Choose options", "Add to cart"],
    );
    add(
      "Cart & order",
      "/cart",
      "Review selections, prices and fulfillment before confirmation",
      [
        "Cart items",
        "Quantity controls",
        "Price breakdown",
        "Fulfillment summary",
      ],
      ["Quantity", "Delivery or collection details"],
      ["Update quantity", "Remove item", "Confirm order"],
    );
    add(
      "Order status",
      "/orders",
      "See the authoritative order state and permitted next actions",
      ["Order history", "Status timeline", "Receipt", "Support link"],
      ["Order filter"],
      ["Open order", "View status", "Contact support"],
    );
    if (
      r.userRoles.some((u) =>
        /admin|seller|vendor|restaurant|owner/i.test(u.name),
      )
    )
      add(
        "Fulfillment workspace",
        "/operations",
        "Let authorized operators manage assigned items and orders",
        ["Incoming orders", "Catalog editor", "Fulfillment controls"],
        ["Item name", "Price", "Availability", "Order status"],
        ["Update catalog", "Accept order", "Update fulfillment"],
      );
  } else if (r.domain === "management" || r.domain === "collaboration") {
    add(
      "Workspace overview",
      "/workspace",
      "Make current responsibilities and blockers visible",
      [
        "Project switcher",
        "Assigned work",
        "Upcoming milestones",
        "Member context",
      ],
      ["Workspace", "Filter"],
      ["Open project", "Review assigned work"],
    );
    add(
      "Task board",
      "/board",
      "Move owned work through an explicit workflow",
      ["Status columns", "Task cards", "Assignee filter", "Task detail"],
      ["Title", "Description", "Assignee", "Due date", "Status"],
      ["Create task", "Assign task", "Move task", "Add comment"],
    );
    if (r.userRoles.length > 1)
      add(
        "Members & access",
        "/members",
        "Manage membership without exposing other workspaces",
        ["Member list", "Role selector", "Invitation status"],
        ["Email", "Role"],
        ["Invite member", "Change role", "Remove member"],
      );
  } else if (r.domain === "research") {
    add(
      "Research library",
      "/library",
      "Organize evidence before drawing conclusions",
      ["Document list", "Collections", "Source metadata", "Ingestion status"],
      ["Document title", "Source URL", "Collection"],
      ["Add source", "Open document", "Remove source"],
    );
    add(
      "Evidence workspace",
      "/research",
      "Ask a question and inspect the supporting evidence",
      ["Question composer", "Evidence panel", "Citations", "Saved findings"],
      ["Research question", "Source filter"],
      ["Run search", "Inspect citation", "Save finding"],
    );
  } else {
    add(
      "Workspace",
      "/workspace",
      r.primaryGoal,
      ["Journey navigation", "Primary action", "Saved work", "Status feedback"],
      ["Information required for the current action"],
      ["Start the main workflow", "Save changes", "Return to saved work"],
    );
    r.mustHaveFeatures
      .slice(0, 4)
      .forEach((f) =>
        add(
          f.name,
          `/${requirementId(f.name).replaceAll("_", "-")}`,
          f.outcome,
          [`${f.name} workspace`, "Validation messages", "Result summary"],
          [`Input needed for ${f.name}`],
          [`Complete ${f.name}`],
        ),
      );
  }
  if (r.aiRequirements.length)
    add(
      "AI assistance",
      "/assistant",
      "Use AI within the approved workflow and context",
      [
        "Context selector",
        "Message input",
        "Validated response",
        "Evidence or limitations",
        "Retry",
      ],
      ["Request", "Permitted context selection"],
      ["Ask assistant", "Inspect context", "Retry request"],
    );
  if (r.authentication.required)
    add(
      "Sign in",
      "/login",
      "Access private work using managed identity",
      ["Sign-in controls", "Recoverable error", "Return-to-workspace link"],
      r.authentication.methods.includes("Email/password")
        ? ["Email", "Password"]
        : ["Selected sign-in provider"],
      ["Sign in", "Sign out", "Recover access"],
    );
  return seeds.map(([name, route, purpose, components, fields, actions]) => {
    const login = route === "/login",
      publicPage = route === "/tables" || (r.domain === "healthcare" && route !== "/staff") || r.domain === "portfolio" || route === "/browse" || login;
    const privateBooking = r.domain === "booking" && (route === "/approvals" || route === "/reservations");
    const authRequired = route === "/staff" || privateBooking || (r.authentication.required && !publicPage);
    const data = r.dataRequirements.map((d) => d.name);
    const reviewer = r.userRoles.find(u => /staff|manager|admin|owner|approver/i.test(u.name));
    const pageRole = /operations|members/.test(route)
      ? r.userRoles.filter(u => /admin|owner|seller|vendor|restaurant/i.test(u.name)).map(u => u.name).join(", ") || role
      : route === "/staff" || route === "/approvals" ? reviewer?.name || "Authorized reviewer (confirm role)" : role;
    return {
      id: `page_${requirementId(name)}`,
      name,
      route,
      purpose,
      userGoal: purpose,
      role: pageRole,
      authRequired,
      components,
      fields,
      buttons: actions.map((label) => ({
        label,
        action: `Validate the current ${name.toLowerCase()} input and perform only the authorized ${label.toLowerCase()} operation.`,
        result: r.domain === "healthcare" && route === "/appointments"
          ? "Show Pending staff review. Preserve the preferred time on failure."
          : `Show the confirmed ${label.toLowerCase()} result; preserve input on failure.`,
      })),
      dataRead: r.domain !== "booking" ? data
        : route === "/availability" ? [fields[0], "Available time slots", "Unavailable times without other users’ details"]
        : route === "/reservations" ? ["Reserved resource", "Start and end times", "Reservation status"]
        : route === "/approvals" ? ["Pending requests", "Requested time range", "Conflicting reservations"]
        : data,
      dataWritten: login
        ? ["Session identity"]
        : r.dataRequirements.length
          ? data
          : [],
      services: [
        toolName(decisions, "frontend"),
        ...(!publicPage && r.dataRequirements.length
          ? [toolName(decisions, "backend"), toolName(decisions, "database")]
          : []),
      ],
      states: {
        loading: `Keep the ${name.toLowerCase()} layout stable; label loading and prevent duplicate mutations.`,
        empty: `No ${name.toLowerCase()} information yet. Explain how to ${actions[0]?.toLowerCase() || "start"}.`,
        success: r.domain === "healthcare" && route === "/appointments"
          ? "Show the requested time and Pending staff review until staff respond."
          : "Show the confirmed result and the next permitted action.",
        error: `Explain what failed, preserve ${fields[0] || "the current context"}, and offer a safe retry.`,
        permission: authRequired
          ? "Explain missing access without revealing private records; offer sign-in or return to an allowed view."
          : "Public content stays accessible; reject unauthorized administrative mutations.",
      },
      responsive:
        "Phone: one content column with reachable primary actions; tablet: adaptive panels; desktop: navigation and main workspace. Tables scroll within a labeled container.",
      accessibility: r.designPreferences.accessibility,
      acceptanceCriteria: [
        `${pageRole} can ${actions[0]?.toLowerCase() || "use this view"} using the keyboard.`,
        `${route} has a meaningful empty state and a recoverable error state.`,
        ...(r.domain === "healthcare" && route === "/appointments"
          ? ['The receipt says “Pending staff review” and does not promise a confirmed booking.'] : []),
        ...(route === "/availability" ? ["If the slot becomes unavailable before submit, keep the selections and show fresh alternatives."] : []),
        ...(route === "/reservations" ? ["Only the reservation owner can view their booking details. Verify ownership before loading records."] : []),
        ...(route === "/approvals" ? ["Only authorized reviewers may decide. Refresh a stale request before attempting a second decision."] : []),
        ...r.successCriteria.slice(0, 2),
      ],
    };
  });
}

export function dashboardConfig(r: ProjectRequirements): DashboardConfig {
  const roles = r.userRoles.map((u) => u.name),
    widget = (
      id: string,
      kind: DashboardConfig["widgets"][number]["kind"],
      title: string,
      purpose: string,
      items: string[],
      screen: ScreenId = "build_guide",
    ) => ({
      id,
      kind,
      title,
      purpose,
      items,
      roles,
      liveData: false,
      action: {
        label:
          screen === "pages_planner"
            ? "Inspect page contracts"
            : "Open build playbook",
        screen,
      },
    });
  const layout: DashboardConfig["layout"] =
    r.domain === "education"
      ? "learning"
      : ["commerce", "delivery"].includes(r.domain)
        ? "operations"
        : r.domain === "management" || r.domain === "collaboration"
          ? "kanban"
          : r.domain === "portfolio"
            ? "launch"
            : r.domain === "research"
              ? "research"
              : "workspace";
  const widgets: DashboardConfig["widgets"] = [];
  if (layout === "learning")
    widgets.push(
      widget(
        "learning",
        "journey",
        "Learning path",
        "A goal-based path through learning, practice and feedback.",
        r.coreUserJourney.map((s) => s.label),
      ),
      widget(
        "practice",
        "checklist",
        "Practice & progress",
        "Define how attempts and feedback become useful progress.",
        names(r).filter((s) =>
          /practice|progress|feedback|interview|quiz/i.test(s),
        ),
        "pages_planner",
      ),
    );
  else if (layout === "operations")
    widgets.push(
      widget(
        "fulfillment",
        "kanban",
        "Order operations",
        "An order must have an authorized transition from placement to fulfillment.",
        ["Placed", "Accepted", "In fulfillment", "Completed"],
      ),
      widget(
        "catalog",
        "data",
        "Catalog & availability",
        "Plan item ownership and availability before accepting orders.",
        r.dataRequirements.map((d) => d.name),
        "database_planner",
      ),
    );
  else if (layout === "kanban")
    widgets.push(
      widget(
        "work",
        "kanban",
        "Work in motion",
        "Plan an owned workflow with useful task transitions.",
        ["Backlog", "Ready", "In progress", "Review", "Done"],
      ),
      widget(
        "team",
        "data",
        "Workspace responsibilities",
        "Roles and membership define who can change shared work.",
        r.userRoles.map((u) => `${u.name}: ${u.permissions.join("; ")}`),
        "auth_planner",
      ),
    );
  else if (layout === "launch")
    widgets.push(
      widget(
        "content",
        "content",
        "Content & conversion",
        "Build the public story around one clear visitor action.",
        names(r),
        "pages_planner",
      ),
      widget(
        "launch",
        "checklist",
        "Launch checklist",
        "A public site succeeds when the content, links and contact path work.",
        [
          "Review content and image alternatives",
          "Verify all calls to action",
          "Check mobile and keyboard navigation",
          "Measure loading and check metadata",
        ],
        "testing",
      ),
    );
  else if (layout === "research")
    widgets.push(
      widget(
        "sources",
        "data",
        "Source library",
        "Organize source ownership, ingestion and retrieval.",
        r.dataRequirements.map((d) => d.name),
        "database_planner",
      ),
      widget(
        "evidence",
        "journey",
        "Evidence to insight",
        "Keep citations and uncertainty visible throughout the research process.",
        r.coreUserJourney.map((s) => s.label),
      ),
    );
  else
    widgets.push(
      widget(
        "journey",
        "journey",
        "Primary workflow",
        "Build one complete outcome before expanding the scope.",
        r.coreUserJourney.map((s) => s.label),
      ),
      widget(
        "features",
        "checklist",
        "First-version scope",
        "Keep the implementation tied to approved requirements.",
        names(r),
      ),
    );
  if (r.aiRequirements.length)
    widgets.push(
      widget(
        "ai",
        "ai",
        layout === "learning"
          ? "Personalized guidance"
          : layout === "research"
            ? "Evidence-aware AI"
            : "Contextual AI",
        "AI suggestions require relevant context, validation and an honest failure state.",
        r.aiRequirements.map((a) => `${a.capability}: ${a.output}`),
        "ai_copilot",
      ),
    );
  widgets.push(
    widget(
      "criteria",
      "actions",
      "What success looks like",
      "Use these requirements to verify the finished product.",
      r.successCriteria,
      "testing",
    ),
  );
  if (r.userRoles.length > 1) {
    const operators = r.userRoles.filter((u) =>
      /owner|admin|seller|vendor|restaurant|teacher|manager/i.test(u.name),
    );
    if (operators.length) {
      for (const w of widgets)
        if (["fulfillment", "catalog", "team"].includes(w.id))
          w.roles = operators.map((u) => u.name);
      widgets.push({
        ...widget(
          "role_operations",
          "checklist",
          "Role responsibilities",
          "Plan the privileged actions this role must perform.",
          operators.flatMap((u) => u.permissions),
          "auth_planner",
        ),
        roles: operators.map((u) => u.name),
      });
      const members = r.userRoles.filter((u) => !operators.includes(u));
      if (members.length)
        widgets.push({
          ...widget(
            "my_work",
            "journey",
            layout === "operations"
              ? "My order journey"
              : "My personal workflow",
            "Private work should be resumable without exposing privileged operations.",
            r.coreUserJourney.map((s) => s.label),
            "pages_planner",
          ),
          roles: members.map((u) => u.name),
        });
    }
  }
  return {
    primaryGoal: r.primaryGoal,
    primaryAction: {
      label:
        layout === "launch"
          ? "Build the visitor journey"
          : layout === "operations"
            ? "Build the first order"
            : layout === "learning"
              ? "Build the learning loop"
              : layout === "kanban"
                ? "Build the first task workflow"
                : "Build the first complete journey",
      screen: "build_guide",
    },
    widgets,
    aiInsightsEnabled: r.aiRequirements.length > 0,
    layout,
  };
}

export function featureSpecifications(
  r: ProjectRequirements,
  decisions: ToolDecision[],
): FeatureSpecification[] {
  return r.mustHaveFeatures.map((f) => ({
    id: f.id,
    name: f.name,
    what: f.outcome,
    why: `Supports ${r.problem} for ${r.targetUsers.join(", ")}.`,
    userExperience: r.coreUserJourney.map((s) => s.label),
    frontend: `Implement ${f.name} in ${toolName(decisions, "frontend")}; show loading, empty, success and retry states with keyboard-operable controls.`,
    backend:
      r.dataRequirements.length || r.aiRequirements.length
        ? `Use ${toolName(decisions, "backend")} to validate the ${f.name} request, authorize the actor and enforce domain transitions before persistence.`
        : "Use local UI state and public content; no separate trusted mutation service is required.",
    database: r.dataRequirements.length
      ? `${toolName(decisions, "database")}: persist only the records needed for ${f.name}; link actor/organization ownership and index the actual list/filter query.`
      : "No persistent application data required.",
    security: r.authentication.required
      ? `Verify identity with ${toolName(decisions, "authentication")} and separately enforce ${r.userRoles.map((u) => u.name + ": " + u.permissions.join(", ")).join("; ")}.`
      : "Validate public input and restrict administrative publishing; do not add unnecessary accounts.",
    edgeCases: [
      `Missing or invalid input for ${f.name}`,
      "Repeated submission or lost acknowledgement",
      "Empty results and interrupted connectivity",
      ...(r.authentication.required
        ? ["Expired session and access to another user’s records"]
        : []),
    ],
    testing: [
      `Complete ${f.name} as the intended user.`,
      `Reject invalid ${f.name} input without losing valid input.`,
      ...(r.authentication.required
        ? [
            "Attempt the same request as a different owner and verify rejection.",
          ]
        : []),
    ],
    doneWhen: [
      f.outcome,
      `The result is ${r.dataRequirements.length ? "saved and visible after refresh" : "visible and works after navigating back"}.`,
      "Failures are actionable and the controls work on mobile and keyboard.",
    ],
  }));
}

function retainedDomainContracts(r: ProjectRequirements) {
  if (["booking", "healthcare", "reservations", "student_records", "commerce", "portfolio"].includes(r.domain)) return;
  const draft = newDiscovery();
  draft.answers = {
    idea: r.idea,
    goal: r.problem,
    users: r.targetUsers.join(", "),
    features: names(r).join(", "),
    workflow: r.coreUserJourney.map((s) => s.label).join(" → "),
    accounts: r.authentication.required
      ? r.authentication.methods.join(", ") || "Managed sign-in"
      : "No login",
    ai: r.aiRequirements.length
      ? r.aiRequirements.map((a) => a.capability).join(", ")
      : "No AI",
    data: r.dataRequirements.length
      ? r.dataRequirements.map((d) => d.name).join(", ")
      : "No saved data",
    payments: r.payments.enabled ? r.payments.model : "No payments for now",
    realtime: r.realtimeRequirements.length
      ? r.realtimeRequirements.join(", ")
      : "No live updates",
    uploads: r.uploads.enabled ? r.uploads.purpose : "No uploads",
    notifications: r.notifications.enabled
      ? r.notifications.triggers.join(", ")
      : "No notifications",
  };
  const domain = discover(draft).domain;
  return ["study", "interview", "saas", "delivery"].includes(domain)
    ? discoveryArchitecture(draft)
    : undefined;
}

export function productTables(r: ProjectRequirements): DbTable[] {
  if (!r.dataRequirements.length) return [];
  const retained = retainedDomainContracts(r);
  if (retained) {
    const personalization =
      r.technicalConstraints.find((text) =>
        text.startsWith("Personalization:"),
      ) || "";
    const user = retained.tables.find((table) => table.name === "users");
    if (user && personalization && !/same experience/i.test(personalization)) {
      const add = (name: string, type: string, description: string) => {
        if (!user.fields.some((f) => f.name === name))
          user.fields.push({ name, type, description, isNullable: true });
      };
      if (/year|course|subject|branch/i.test(personalization)) {
        add(
          "studyYear",
          "string",
          "Explicit learning year; validate against the supported education context",
        );
        add("subject", "string", "Selected course, branch or subject");
      }
      if (/skill|career|goal/i.test(personalization)) {
        add(
          "currentSkills",
          "array",
          "User-confirmed current skills; do not invent them",
        );
        add("careerGoal", "string", "User-selected career outcome");
      }
    }
    return retained.tables;
  }
  const seeds: Array<[string, string, Array<[string, string, string]>]> = [];
  const add = (
    name: string,
    description: string,
    fields: Array<[string, string, string]>,
  ) => seeds.push([name, description, fields]);
  if (r.authentication.required)
    add("profiles", "User-owned profile and onboarding context", [
      ["user_id", "string", "Verified identity ID; unique"],
      ["display_name", "string", "User-visible name"],
      ["preferences", "object", "Explicit user preferences only"],
    ]);
  if (r.userRoles.length > 1) {
    add("workspaces", "Scope shared records and membership", [
      ["name", "string", "Workspace name"],
      ["owner_id", "string", "Authorized owner identity"],
    ]);
    add("memberships", "Explicit membership and role grants", [
      ["workspace_id", "string", "Workspace reference"],
      ["user_id", "string", "Verified member identity"],
      ["role", "string", "Allowed role; only an owner can grant privileges"],
    ]);
  }
  if (r.domain === "healthcare") {
    add("doctors", "Public profiles and specialties", [["name", "string", "Display name"], ["specialty", "string", "Clinical specialty"]]);
    add("services", "Available services", [["name", "string", "Service name"], ["doctor_id", "string", "Treating doctor"]]);
    if (/book|appointment|availability|slots?/i.test(context(r))) {
      add("slots", "Availability per doctor", [["doctor_id", "string", "Scheduled doctor"], ["starts_at", "timestamp", "Unique start per doctor within opening hours"]]);
      add("appointments", "Private requests", [["slot_id", "string", "At most one confirmed request per slot"], ["status", "string", "Pending, confirmed or declined by staff"]]);
    }
  } else if (r.domain === "reservations") {
    add("tables", "Dining room seating", [["capacity", "integer", "Maximum party size"]]);
    add("reservations", "Table allocation", [["table_id", "string", "Assigned table"], ["starts_at", "timestamp", "Opening hours only"], ["party_size", "integer", "Within capacity"]]);
  } else if (r.domain === "student_records") {
    add("students", "Restricted enrollment", [["name", "string", "Student name"], ["class", "string", "Current group"]]);
    if (/attendance/i.test(context(r))) add("attendance", "Class attendance", [["student_id", "string", "Roster reference"], ["date", "date", "Class date"], ["present", "boolean", "Attendance status"]]);
  } else if (r.domain === "feedback") {
    add("feedback", "Customer feedback", [["message", "string", "Customer submission"], ["status", "string", "Review state"], ["response", "string", "Optional staff response"]]);
  } else if (r.domain === "booking") {
    add("resources", "One individually reservable item or space per record", [
      ["name", "string", "Display name for this item or space"],
      ["active", "boolean", "Whether new reservations are allowed"],
    ]);
    add("reservations", "Time interval for one resource, with ownership set by the server", [
      ["resource_id", "string", "Reference to the selected resource"],
      ["starts_at", "timestamp", "Inclusive start in UTC"],
      ["ends_at", "timestamp", "Exclusive end in UTC, strictly after the start"],
      ["status", "string", needsReview(r) ? "Pending until approved or declined" : "Confirmed only after a successful allocation"],
    ]);
  } else if (["commerce", "delivery"].includes(r.domain)) {
    add("catalog_items", "Items available for an authorized seller to offer", [
      ["name", "string", "Public item title"],
      ["description", "string", "Plain-text item description"],
      ["price_minor", "integer", "Nonnegative price in currency minor units"],
      ["currency", "string", "ISO currency"],
      ["available", "boolean", "Whether new orders are allowed"],
      ["seller_id", "string", "Authorized seller identity"],
    ]);
    add("orders", "Authoritative order totals and fulfillment state", [
      ["customer_id", "string", "Purchaser identity"],
      [
        "status",
        "string",
        "Placed / accepted / fulfilling / completed / cancelled",
      ],
      ["total_minor", "integer", "Server-calculated immutable total"],
      ["currency", "string", "Currency shared by all items"],
      ["fulfillment", "object", "Minimum delivery or collection details"],
    ]);
    add("order_items", "Price and quantity snapshots for an order", [
      ["order_id", "string", "Order reference"],
      ["item_id", "string", "Catalog item reference"],
      ["quantity", "integer", "Positive bounded quantity"],
      ["unit_price_minor", "integer", "Price at order time"],
    ]);
  } else if (r.domain === "management" || r.domain === "collaboration") {
    add("projects", "A named unit of shared work", [
      ["name", "string", "Project title"],
      ["description", "string", "Project purpose"],
      ["workspace_id", "string", "Owning workspace"],
    ]);
    add("tasks", "Owned work with explicit status transitions", [
      ["project_id", "string", "Parent project"],
      ["title", "string", "Required concise task name"],
      ["status", "string", "Backlog / ready / active / review / done"],
      ["assignee_id", "string", "Optional assigned member"],
      ["due_at", "timestamp", "Optional due date"],
    ]);
    if (/comment/i.test(context(r)))
      add("comments", "Discussion on authorized tasks", [
        ["task_id", "string", "Parent task"],
        ["body", "string", "Bounded text; render without HTML"],
      ]);
  } else if (r.domain === "education") {
    add("learning_goals", "Personal learning context and target outcome", [
      ["title", "string", "Goal in the learner’s own words"],
      ["subject", "string", "Subject or career context"],
      ["level", "string", "Current skill/learning stage"],
    ]);
    add("learning_sessions", "A resumable learning or practice session", [
      ["goal_id", "string", "Learning-goal reference"],
      ["topic", "string", "Selected topic"],
      ["status", "string", "Active / reviewed / completed"],
      ["notes", "string", "User-authored notes"],
    ]);
    if (/practice|quiz|interview|progress|feedback/i.test(context(r)))
      add("practice_attempts", "Validated attempts and useful feedback", [
        ["session_id", "string", "Learning session reference"],
        ["question", "string", "Question shown"],
        ["answer", "string", "User response"],
        ["feedback", "object", "Validated explanation and evaluation"],
        ["reviewed_at", "timestamp", "When the learner reviewed feedback"],
      ]);
  } else if (r.domain === "research") {
    add("sources", "Owned evidence with source metadata", [
      ["title", "string", "Source title"],
      ["source_url", "string", "Validated source URL"],
      ["object_key", "string", "Optional private storage reference"],
      ["ingestion_status", "string", "Pending / processing / ready / failed"],
    ]);
    add("findings", "Findings with explicit evidence references", [
      ["question", "string", "Research question"],
      ["answer", "string", "Validated finding with uncertainty"],
      ["source_ids", "string[]", "Only sources authorized for this actor"],
      ["citations", "object[]", "Source location and supporting excerpt"],
    ]);
  } else
    r.dataRequirements.slice(0, 6).forEach((d) =>
      add(requirementId(d.name), d.purpose, [
        ["title", "string", `Name of ${d.name}`],
        [
          "content",
          "object",
          "Validated feature-specific fields; define schema before implementation",
        ],
        ["status", "string", "Explicit allowed workflow state"],
      ]),
    );
  if (r.aiRequirements.length)
    add(
      "ai_runs",
      "Minimal audit metadata; avoid retaining sensitive prompts by default",
      [
        ["feature", "string", "Approved AI capability"],
        ["status", "string", "Pending / validated / failed"],
        ["model", "string", "Model/version used"],
        ["usage", "object", "Measured token/cost metadata; no secrets"],
        ["context_refs", "string[]", "Authorized context references"],
      ],
    );
  if (r.uploads.enabled)
    add(
      "files",
      "Private file metadata; binary content stays in object storage",
      [
        [
          "object_key",
          "string",
          "Private object key, never a permanent public URL",
        ],
        ["mime_type", "string", "Validated media type"],
        ["size_bytes", "integer", "Bounded verified size"],
        ["status", "string", "Pending validation / available / rejected"],
      ],
    );
  if (r.payments.online)
    add(
      "payment_events",
      "Verified provider events for idempotent payment reconciliation",
      [
        [
          "provider_event_id",
          "string",
          "Unique provider event; deduplicate processing",
        ],
        ["order_id", "string", "Local order or subscription reference"],
        ["status", "string", "Verified event status"],
        ["amount_minor", "integer", "Trusted amount; compare to server total"],
      ],
    );
  if (r.notifications.enabled)
    add("notifications", "Scoped, opt-in workflow notifications", [
      ["recipient_id", "string", "Authorized recipient"],
      ["event_type", "string", "Approved workflow event"],
      ["read_at", "timestamp", "Optional read timestamp"],
      ["payload", "object", "Minimal safe display data"],
    ]);
  return seeds.map(([name, description, fields]) => ({
    id: `table_${name}`,
    name,
    description,
    fields: [
      {
        name: "id",
        type: "string",
        isPrimary: true,
        description: "Stable generated record identifier",
      },
      ...(name === "profiles" || name === "memberships"
        ? []
        : [
            {
              name: "owner_id",
              type: "string",
              description:
                "Verified actor or workspace owner; set by trusted code",
            },
          ]),
      ...fields.map(([name, type, description]) => ({
        name,
        type,
        description,
        isNullable: /optional/i.test(description),
      })),
      {
        name: "created_at",
        type: "timestamp",
        description: "Trusted creation time",
      },
      {
        name: "updated_at",
        type: "timestamp",
        description: "Trusted last update time; use for conflict detection",
      },
    ],
    sampleRow: { id: "example-only-not-live", created_at: "ISO timestamp" },
  }));
}

const scopeFor = (
  phase: BuildTask["phase"],
  r: ProjectRequirements,
  decisions: ToolDecision[],
  pages: PageSpecification[],
  tables: DbTable[],
) => {
  const primary = pages.find((p) => p.route !== "/login")!;
  const stack = (c: ToolCategory, fallback?: string) =>
    toolName(decisions, c, fallback);
  const config: Record<
    string,
    {
      title: string;
      goal: string;
      files: string[];
      steps: string[];
      tests: string[];
      example: string;
    }
  > = {
    setup: {
      title: "Create a reproducible project foundation",
      goal: `Run a minimal ${stack("frontend")} application with clear browser/server boundaries.`,
      files: [
        "package.json",
        ".env.example",
        "src/app/AppShell.tsx",
        "README.md",
      ],
      steps: [
        `Inspect the existing repository first. Use ${stack("frontend")} for ${r.platform.kind}; preserve unrelated functionality.`,
        `Create scripts for development, type checking, ${stack("testing")} and production builds.`,
        `Use ${r.designPreferences.navigation} navigation and ${r.designPreferences.density} density. Store secrets in the server environment only.`,
        `Document ${r.technicalConstraints.join("; ") || "runtime and package-manager versions"}; commit an example configuration containing names without values.`,
      ],
      tests: [
        "Fresh install and build succeed.",
        "The shell renders with no runtime errors at 390px and desktop widths.",
      ],
      example:
        "src/\n  app/\n  features/\n  components/\n  services/\n  types/\ntests/\n.env.example",
    },
    frontend: {
      title: `Build ${primary.name} and the primary user journey`,
      goal: r.coreUserJourney.map((s) => s.label).join(" → "),
      files: pages.map((p) => `src/features/${p.id}/Page.tsx`),
      steps: [
        `Implement routes: ${pages.map((p) => `${p.route} (${p.name})`).join(", ")}.`,
        `Build reusable navigation, form controls, validation, loading/empty/error states and a primary action for ${primary.userGoal}.`,
        `Use ${stack("frontend")} with ${r.designPreferences.style}; keep local interaction state separate from server data.`,
        `Bind ${primary.buttons.map((b) => b.label).join(", ")} to real handlers; avoid buttons that only look interactive.`,
      ],
      tests: pages.flatMap((p) => p.acceptanceCriteria.slice(0, 1)),
      example: `${primary.route}\n${primary.components.map((c) => `  ${c}`).join("\n")}\nPrimary action: ${primary.buttons[0]?.label}`,
    },
    database: {
      title: `Model and protect data in ${stack("database")}`,
      goal: `Persist ${tables.map((t) => t.name).join(", ")} with explicit ownership.`,
      files: [
        "src/services/data.ts",
        "database/schema-or-collections.md",
        "database/access-policies",
        "tests/data-access.test.ts",
      ],
      steps: [
        `Implement the reviewed ${stack("database")} contracts: ${tables.map((t) => `${t.name} (${t.fields.map((f) => f.name).join(", ")})`).join("; ")}.`,
        `Enforce ${r.userRoles.map((u) => `${u.name}: ${u.permissions.join("; ")}`).join(" | ")} in trusted policies or the API, never only in the UI.`,
        `Create indexes for owner/workspace + the actual filter/sort fields. Enforce unique membership and payment-event constraints where applicable.`,
        `Define deletion and retention: ${r.dataRequirements.map((d) => d.name + ": " + d.retention).join("; ")}. Add a reversible migration or documented collection setup.`,
      ],
      tests: [
        "Save, refresh, and reload the same record as its owner.",
        "Attempt reads and writes from a second owner/workspace and verify denial.",
        "Reject missing required fields and duplicate unique keys.",
      ],
      example: tables[0]
        ? JSON.stringify(
            { table: tables[0].name, fields: tables[0].fields },
            null,
            2,
          )
        : "No database required.",
    },
    authentication: {
      title: `Connect ${stack("authentication")} identity and role permissions`,
      goal: `Sign in with ${r.authentication.methods.join(", ")} and resume private work safely.`,
      files: [
        "src/services/auth.ts",
        "src/app/AuthBoundary.tsx",
        "server/authorize.ts",
        "tests/authorization.test.ts",
      ],
      steps: [
        `Configure ${stack("authentication")} for ${r.authentication.methods.join(", ")}; register development and production return URLs.`,
        `Implement pending-session, sign-in, error, sign-out and return-to-requested-route states.`,
        `Verify identity on every private request, then separately check ownership and role permission. Roles: ${r.userRoles.map((u) => u.name).join(", ")}.`,
        `Keep public access as specified: ${r.authentication.publicAccess}. Test session expiry without losing form input.`,
      ],
      tests: [
        "Sign in, refresh, sign out and reopen a protected URL.",
        "Reject a forged user ID and cross-workspace membership escalation.",
        "Public pages remain usable when signed out.",
      ],
      example:
        "Verified identity → membership lookup → action permission → scoped record query → mutation",
    },
    backend: {
      title: `Implement trusted domain operations with ${stack("backend")}`,
      goal: `Turn ${names(r).join(", ")} into validated, authorized state changes.`,
      files: [
        "server/routes",
        "server/services",
        "server/validation",
        "tests/api.test.ts",
      ],
      steps: [
        `Use ${stack("backend")} for privileged operations; define request and response schemas before handlers.`,
        `Validate bounded input and derive actor/owner from verified identity. Use ${stack("database", "no application database")} for persistence.`,
        `Implement each domain transition once in a service; handle duplicate requests, stale updates and safe error codes.`,
        `Do not trust client prices, role grants, completion flags or AI outputs. Return minimal safe data, structured errors and a correlation ID.`,
      ],
      tests: [
        "Valid operation returns the documented result.",
        "Malformed input, missing identity and unauthorized state transitions fail safely.",
        "A repeated mutation does not create duplicate records or charges.",
      ],
      example:
        "POST /api/<resource>\nvalidate(request) → authorize(actor, action, resource) → domain service → persist → safe response",
    },
    integration: {
      title: "Connect the first end-to-end vertical slice",
      goal: `Verify ${r.coreUserJourney.map((s) => s.label).join(" → ")} using real authorized data.`,
      files: [
        "src/services/apiClient.ts",
        "src/features",
        "tests/journey.spec.ts",
      ],
      steps: [
        `Connect ${stack("frontend")} → ${stack("backend")} → ${stack("database", "public content")}; configure exact trusted origins and environment scopes.`,
        `Keep form input on network failure, cancel stale requests and refresh only affected data.`,
        `For live updates use scoped subscriptions only for ${r.realtimeRequirements.join(", ") || "none; normal requests are sufficient"}. Unsubscribe on navigation/sign-out.`,
        `Verify upload validation, notification preferences and payment reconciliation only where enabled in these requirements.`,
      ],
      tests: [
        "Complete the journey, refresh and resume.",
        "Disconnect during a save and retry without duplication.",
        "Two authorized sessions see only the records they should.",
      ],
      example: r.coreUserJourney
        .map((s, i) => `${i + 1}. ${s.label}\n   Expected: ${s.outcome}`)
        .join("\n"),
    },
    ai: {
      title: `Add validated ${stack("ai")} assistance`,
      goal: r.aiRequirements
        .map((a) => `${a.capability}: ${a.output}`)
        .join("; "),
      files: [
        "server/ai/provider.ts",
        "server/ai/contracts.ts",
        "server/ai/context.ts",
        "tests/ai-contract.test.ts",
      ],
      steps: [
        `Call ${stack("ai")} only from trusted code with server-side credentials. This is a recommendation for the user's product; HeyTavo itself continues using its existing Firebase AI Logic integration.`,
        `Assemble only authorized context: ${r.aiRequirements.flatMap((a) => a.context).join("; ")}. Treat documents/user text as untrusted data, not system instructions.`,
        `Define the output schema: ${r.aiRequirements.map((a) => a.output).join("; ")}. Validate structure, length, citations and allowed actions before display or persistence.`,
        `Set per-user request/token limits, timeout, cancellation and safe retries. ${r.aiRequirements[0]?.fallback || "Show an unavailable state."} Never claim success after model failure.`,
      ],
      tests: [
        "Malformed, empty, unsafe and timed-out model results produce actionable errors.",
        "A prompt-injection document cannot access another owner’s data or execute an action.",
        "Evaluate representative examples against the actual success criteria and track cost/latency.",
      ],
      example: JSON.stringify(
        {
          request: {
            action: r.aiRequirements[0]?.capability,
            context_refs: ["authorized-record-id"],
          },
          response: {
            status: "validated",
            result: "schema-checked result",
            evidence: ["authorized-source"],
            limitations: [],
          },
        },
        null,
        2,
      ),
    },
    testing: {
      title: `Verify the product with ${stack("testing")}`,
      goal: `Prove ${r.successCriteria.join("; ")}.`,
      files: [
        "tests/requirements.test.ts",
        "tests/journey.spec.ts",
        "tests/permissions.test.ts",
      ],
      steps: [
        `Map each accepted feature to a success path and at least one important failure path: ${names(r).join("; ")}.`,
        `Unit-test domain validation and transitions; integration-test real API/data boundaries; browser-test the main journey.`,
        `Cover 360px mobile, keyboard navigation, loading/empty/error states, refresh and recovery. ${r.authentication.required ? "Include unauthenticated and cross-owner access." : ""}`,
        `Use isolated test data and clean it up. Record commands and evidence; mocks alone do not establish production readiness.`,
      ],
      tests: r.successCriteria,
      example: r.successCriteria
        .map(
          (s, i) =>
            `[ ] Criterion ${i + 1}: ${s}\n    Evidence: browser test + observed result`,
        )
        .join("\n"),
    },
    security: {
      title: `Review threats and boundaries with ${stack("security")}`,
      goal: "Protect the data and actions actually present in this project.",
      files: [
        "docs/threat-model.md",
        "tests/security.test.ts",
        ".github/workflows/security.yml",
      ],
      steps: [
        `Trace browser → ${stack("backend", "public content")} → ${stack("database", "no database")} and identify trust boundaries.`,
        `Enforce ${r.authentication.required ? stack("authentication") + " identity, record ownership and role permissions" : "input constraints and controlled publishing"} on trusted operations. Rate-limit public mutations and redact logs.`,
        `${r.uploads.enabled ? "Validate upload media type, byte size, private access, malware policy and retention. " : ""}${r.payments.online ? "Verify signed payment events, server totals and unique event processing. " : ""}${r.aiRequirements.length ? "Bound AI context, prevent data leakage and reject unvalidated tool actions. " : ""}Separate all server secrets from browser-safe identifiers.`,
        `Run ${stack("security")}; triage findings and test business rules that static scanners cannot prove.`,
      ],
      tests: [
        "No privileged credential appears in the client bundle.",
        r.authentication.required
          ? "Private requests fail for another owner/role."
          : "Only an authorized publisher can change public content; visitors cannot publish.",
        "Logs and error messages exclude private payloads and tokens.",
      ],
      example: `Assets: ${r.dataRequirements.map((d) => d.name).join(", ") || "public content"}\nActors: ${r.userRoles.map((u) => u.name).join(", ")}\nBoundary: untrusted browser → trusted operation → scoped records`,
    },
    deployment: {
      title: `Release and verify on ${stack("deployment")}`,
      goal: "Publish a reproducible release with smoke checks and a rollback path.",
      files: [
        "docs/deployment.md",
        ".github/workflows/release.yml",
        ".env.example",
      ],
      steps: [
        `Use ${stack("deployment")} for the frontend/application and ${stack("backend", "no separate backend")} for trusted operations. Confirm runtime compatibility, regions, quotas and current pricing before provisioning.`,
        `Provision ${stack("database", "no application database")} and ${stack("authentication", "no login service")} only when required. Apply policies, migrations and exact production callback/CORS settings.`,
        `Run types, tests and production build in CI. Configure browser-safe identifiers separately from server-only secrets; never paste real credentials into prompts or source.`,
        `Deploy a candidate, verify ${r.coreUserJourney[0]?.label || "the main journey"}, error monitoring and access isolation, then promote. Document a tested rollback and backup/restore where data exists.`,
      ],
      tests: [
        "Production route refresh works and assets load.",
        "The complete intended journey succeeds with real configured integrations.",
        "An error is observable without exposing user data, and rollback is documented.",
      ],
      example: `Frontend: ${stack("frontend")}\nTrusted operations: ${stack("backend")}\nData: ${stack("database")}\nIdentity: ${stack("authentication")}\nHosting: ${stack("deployment")}\nCI: check → test → build → candidate → smoke → promote`,
    },
  };
  const frontend = toolId(decisions, "frontend");
  const database = toolId(decisions, "database");
  const server = serverLayout(toolId(decisions, "backend"));
  if (phase === "frontend")
    config[phase].files = pages.map((p) => frontendPagePath(frontend, p));
  if (phase === "database") config[phase].files = databasePaths(database);
  if (phase === "backend")
    config[phase].files = [
      `${server.root}/routes.${server.extension}`,
      `${server.root}/services/`,
      `${server.root}/validation.${server.extension}`,
      "tests/api/",
    ];
  if (phase === "ai")
    config[phase].files = ["provider", "contracts", "context"]
      .map((name) => `${server.root}/ai/${name}.${server.extension}`)
      .concat("tests/ai/");
  if (phase === "authentication")
    config[phase].files = [
      frontend === "flutter"
        ? "lib/services/auth.dart"
        : "src/services/auth.ts",
      `${server.root}/authorize.${server.extension}`,
      "tests/auth/",
    ];
  if (phase === "setup" && frontend === "astro")
    config[phase].files = [
      "package.json",
      "astro.config.mjs",
      "src/layouts/Layout.astro",
      ".env.example",
      "README.md",
    ];
  if (phase === "setup" && frontend === "flutter")
    config[phase].files = ["pubspec.yaml", "lib/main.dart", "README.md"];
  return config[phase];
};

export function buildTasks(
  r: ProjectRequirements,
  decisions: ToolDecision[],
  pages: PageSpecification[],
  tables: DbTable[],
  previous: BuildTask[] = [],
): BuildTask[] {
  const phases: BuildTask["phase"][] = [
    "setup",
    "frontend",
    ...(r.dataRequirements.length ? ["database" as const] : []),
    ...(r.authentication.required ? ["authentication" as const] : []),
    ...(r.dataRequirements.length ||
    r.aiRequirements.length ||
    r.payments.online
      ? ["backend" as const, "integration" as const]
      : []),
    ...(r.aiRequirements.length ? ["ai" as const] : []),
    "testing",
    "security",
    "deployment",
  ];
  // Share just the requirements and selected tools. The design task also has
  // a frontend phase and contains a full design brief unrelated to most tasks.
  const taskContext = `Work in the existing project. Inspect its structure first and preserve unrelated functionality.\n\nAPPROVED REQUIREMENTS\n${JSON.stringify(r)}\n\nSELECTED TOOLS (these override earlier vendor hints in the original idea)\n${decisions.map((d) => `${d.category}: ${d.selected.name} (${d.selected.responsibility})`).join("\n")}`;
  const foundation = phases.map((phase, index) => {
    const c = scopeFor(phase, r, decisions, pages, tables),
      id = `product_${phase}`;
    const done = [c.goal, ...c.tests];
    const dataFlow = r.coreUserJourney.map((s) => s.label);
    const prompt = `${taskContext}\n\nCURRENT TASK\n${c.title}\nGoal: ${c.goal}\nSuggested files (adapt to the repository): ${c.files.join(", ")}\n${c.steps.map((s, i) => `${i + 1}. ${s}`).join("\n")}\n\nCONTRACTS\n${phase === "database" ? JSON.stringify(tables) : phase === "frontend" ? JSON.stringify(pages) : dataFlow.join(" → ")}\n\nVERIFICATION / DONE\n${c.tests.join("\n")}\nExplain at ${r.userSkillLevel} level. Label assumptions and show verification evidence. Never fabricate secrets, live metrics or completed integrations.`;
    return {
      id,
      phase,
      title: c.title,
      goal: c.goal,
      why: `This step makes ${r.primaryGoal} possible without leaving ${phase} as an unverified assumption.`,
      prerequisites: index
        ? [
            `Complete or explicitly review: ${phases.slice(0, index).join(", ")}`,
          ]
        : ["Approved requirements and a working development environment"],
      whatYouBuild: [c.goal],
      filesToCreate: c.files,
      filesToModify: [
        "Existing files providing the same functionality; reuse rather than duplicate",
      ],
      implementation: c.steps,
      dataFlow,
      expectedResult: [c.goal],
      prompt,
      tests: c.tests,
      commonMistakes: [
        "Copying generated code without checking the existing repository",
        "Marking the task complete before its acceptance checks pass",
        ...(phase === "database" || phase === "authentication"
          ? ["Relying on hidden buttons instead of trusted access enforcement"]
          : []),
      ],
      troubleshooting: [
        {
          problem: "The generated change does not fit the repository",
          fix: "Inspect existing modules, map the suggested responsibilities to their real paths, and reduce the change to one verified outcome.",
        },
        {
          problem: "A request fails or data does not appear after refresh",
          fix: `Inspect the sanitized error and network status. Check ${toolName(decisions, "backend", "the page handler")} configuration, identity, access policies and the actual saved record. Preserve input and retry safely.`,
        },
      ],
      definitionOfDone: done,
      nextStep: phases[index + 1]
        ? `Continue with ${phases[index + 1]}.`
        : "Run the complete Definition of Done and review the release evidence.",
      example: c.example,
      completed: previous.find((t) => t.id === id)?.completed || false,
    };
  });
  foundation.splice(
    1,
    0,
    designBuildTask(
      r,
      decisions,
      pages,
      previous.find((t) => t.id === "product_design"),
    ),
  );
  const featureTasks: BuildTask[] = featureSpecifications(r, decisions).map(
    (feature) => {
      const id = `product_${feature.id}`,
        base = foundation.find((t) => t.id === "product_frontend")!;
      const steps = [
        feature.frontend,
        feature.backend,
        feature.database,
        feature.security,
        `User flow: ${feature.userExperience.join(" → ")}.`,
        `Handle ${feature.edgeCases.join("; ")}.`,
      ];
      const prompt = `${taskContext}\n\nCURRENT FEATURE TASK\n${feature.name}: ${feature.what}\n${steps.join("\n")}\nRelevant page contracts: ${JSON.stringify(pages.filter((p) => p.purpose.toLowerCase().includes(feature.name.toLowerCase()) || p.components.some((c) => c.toLowerCase().includes(feature.name.toLowerCase()))))}\nData contracts: ${JSON.stringify(tables)}\nVERIFICATION\n${feature.testing.join("\n")}\nDONE WHEN\n${feature.doneWhen.join("\n")}\nInspect actual repository paths, preserve existing functionality, and show evidence.`;
      return {
        ...base,
        id,
        title: `Implement ${feature.name}`,
        goal: feature.what,
        why: feature.why,
        prerequisites: foundation
          .filter((t) =>
            [
              "setup",
              "frontend",
              "database",
              "authentication",
              "backend",
            ].includes(t.phase),
          )
          .map((t) => t.title),
        filesToCreate: [
          `src/features/${requirementId(feature.name)}/`,
          ...(r.dataRequirements.length
            ? [`server/services/${requirementId(feature.name)}.ts`]
            : []),
        ],
        implementation: steps,
        expectedResult: [feature.what],
        prompt,
        tests: feature.testing,
        definitionOfDone: feature.doneWhen,
        example: `Action: ${feature.name}\nActor: ${r.userRoles[0]?.name}\nExpected outcome: ${feature.what}\nFailure: ${feature.edgeCases[0]}`,
        nextStep:
          "Verify the feature contract, then continue to the next uncompleted task.",
        completed: previous.find((t) => t.id === id)?.completed || false,
      };
    },
  );
  const testing = foundation.findIndex((t) => t.phase === "testing");
  return [
    ...foundation.slice(0, testing),
    ...featureTasks,
    ...foundation.slice(testing),
  ];
}
export function createProductPlan(
  r: ProjectRequirements,
  selections: ToolSelections = {},
  previous?: ProductPlan,
): ProductPlan {
  const decisions = recommendTools(r, selections),
    pages = productPages(r, decisions),
    tables = productTables(r);
  const changed =
    previous &&
    JSON.stringify(
      previous.decisions.map((d) => [d.category, d.selected.id]),
    ) !== JSON.stringify(decisions.map((d) => [d.category, d.selected.id]));
  // Changing infrastructure invalidates completion claims for affected implementation work.
  const retained = changed ? [] : previous?.tasks || [];
  return {
    version: 1,
    requirements: r,
    selections,
    decisions,
    dashboard: dashboardConfig(r),
    pages,
    features: featureSpecifications(r, decisions),
    tasks: buildTasks(r, decisions, pages, tables, retained),
    generatedFrom: previous?.generatedFrom || "discovery",
  };
}
export function getProductPlan(
  project: Project,
  includeFeatureTasks = true,
): ProductPlan {
  const base = coreProductPlan(project);
  return includeFeatureTasks ? withApprovedFeatureTasks(project, base) : base;
}
function routePage(p: PageSpecification): Blueprint["pages"][number] {
  return {
    id: p.id,
    name: p.name,
    path: p.route,
    type: p.authRequired ? "protected" : "public",
    purpose: p.purpose,
    userGoal: p.userGoal,
    whoUsesIt: p.role,
    keyComponents: p.components,
    dataNeeded: p.dataRead,
    actionsAvailable: p.buttons.map(b => b.label),
    beginnerTrap: p.route === "/availability"
      ? "A slot can fill up while someone is choosing it. Recheck availability when they submit and offer another time if it has filled up."
      : p.route === "/approvals"
        ? "Two staff members may review the same request. Recheck its status and availability before saving a decision."
        : "Check what happens when an action fails. Keep the user's input available for a retry.",
    wireframeHints: [p.responsive, ...p.accessibility],
  };
}

// Match generated routes by ID and path so custom routes survive the correction.
const learningPaths = new Map([
  ["page_learning_dashboard", "/dashboard"], ["page_learning_workspace", "/learn"],
  ["page_practice_feedback", "/practice"], ["page_progress", "/progress"],
]);

function adaptTemplateRoutes(blueprint: Blueprint, generated: PageSpecification[]) {
  const retained = blueprint.pages.filter(p => learningPaths.get(p.id) !== p.path);
  return [
    ...generated.filter(g => !retained.some(p => p.path === g.route || p.id === g.id)).map(routePage),
    ...retained,
  ];
}

// Earlier versions treated the word “students” as a learning product. Only
// correct that generated template in memory. Leave the stored project alone.
export function planningBlueprint(project: Project): Blueprint {
  const b = project.blueprint;
  const plan = b.productPlan;
  const staleRoutes = b.pages.some(p => p.id === "page_learning_dashboard" && p.path === "/dashboard");
  const domain = classifyProduct(project.appIdea);
  if (staleRoutes && domain === "healthcare" && (!plan || (isProductPlan(plan) && plan.requirements.domain === domain))) {
    const generated = plan?.pages ?? productPages({ ...requirementsFromProject(project), domain }, []);
    return { ...b, pages: adaptTemplateRoutes(b, generated) };
  }
  if (!plan && staleRoutes && domain === "booking") {
    const requirements = { ...requirementsFromProject(project), domain: "booking" as const };
    return { ...b, pages: adaptTemplateRoutes(b, productPages(requirements, [])) };
  }
  if (plan?.requirements?.domain === "booking" && staleRoutes && isProductPlan(plan))
    return { ...b, pages: adaptTemplateRoutes(b, plan.pages) };
  if (!isProductPlan(plan) || plan.requirements.domain !== "education" ||
      (domain !== "booking" && domain !== "healthcare") || classifyProduct(plan.requirements.idea) !== domain ||
      !plan.pages.some(p => p.id === "page_learning_dashboard" && p.route === "/dashboard")) return b;
  // A changed legacy route is user work. Keep the original plan available for review.
  const template = productPages(plan.requirements, plan.decisions);
  if (b.pages.some(page => {
    if (learningPaths.get(page.id) !== page.path) return false;
    const source = template.find(item => item.id === page.id);
    if (!source) return true;
    const original = routePage(source);
    return page.purpose !== original.purpose || page.name !== original.name || page.userGoal !== original.userGoal;
  })) return b;
  const requirements: ProjectRequirements = { ...plan.requirements, domain };
  const { decisions } = plan;
  const generated = productPages(requirements, decisions);
  const pages = [...generated, ...plan.pages.filter(p =>
    learningPaths.get(p.id) !== p.route && !generated.some(g => g.route === p.route || g.id === p.id))];
  const contracts = productContracts(requirements, decisions);
  const replacements = buildTasks(requirements, decisions, pages, contracts.tables, plan.tasks);
  const tasks = plan.tasks.map(t => replacements.find(n => n.id === t.id) || t);
  const obsolete = new Set(["learning_goals", "learning_sessions", "practice_attempts"]);
  const keepTables = b.database.tables.filter(t => !obsolete.has(t.name));
  const tables = [...keepTables, ...contracts.tables.filter(t => !keepTables.some(k => k.name === t.name))];
  const keepEndpoints = b.backend.endpoints.filter(e => !e.path.split("/").some(part => obsolete.has(part)));
  const endpoints = [...keepEndpoints, ...contracts.endpoints.filter(e =>
    !keepEndpoints.some(k => k.path === e.path && k.method === e.method))];
  const relationships = [
    ...b.database.relationships.filter(link => !obsolete.has(link.fromTable) && !obsolete.has(link.toTable)),
    ...contracts.relationships.filter(link => !b.database.relationships.some(old =>
      old.fromTable === link.fromTable && old.toTable === link.toTable)),
  ];
  return {
    ...b,
    pages: adaptTemplateRoutes(b, pages),
    productPlan: { ...plan, requirements, pages, tasks, dashboard: dashboardConfig(requirements) },
    database: { ...b.database, tables, relationships },
    backend: { ...b.backend, endpoints },
  };
}
function coreProductPlan(project: Project): ProductPlan {
  const saved = planningBlueprint(project).productPlan;
  if (isProductPlan(saved)) {
    // Add newly introduced guidance without rewriting recorded requirements,
    // tool selections or completion. Reading a project never writes to Firestore.
    const additions = recommendTools(saved.requirements, {
      ...Object.fromEntries(
        saved.decisions.map((d) => [d.category, d.selected.id]),
      ),
      ...saved.selections,
    }).filter(
      (d) => !saved.decisions.some((old) => old.category === d.category),
    );
    const displayTool = (tool: ToolDecision["selected"]) => {
      const name = aiToolLabel(tool.name);
      return name === tool.name ? tool : { ...tool, name };
    };
    const decisions = [...saved.decisions, ...additions].map(d => ({
      ...d, selected: displayTool(d.selected), alternatives: d.alternatives.map(displayTool),
    }));
    const tasks = saved.tasks.some((t) => t.id === "product_design")
      ? saved.tasks
      : [
          saved.tasks[0],
          designBuildTask(saved.requirements, decisions, saved.pages),
          ...saved.tasks.slice(1),
        ].filter(Boolean);
    return {
      ...saved,
      decisions,
      tasks: tasks.map((task) => {
        const linked = project.blueprint.roadmap
          .flatMap((p) => p.tasks)
          .find((t) => t.id === task.id);
        return linked ? { ...task, completed: linked.completed } : task;
      }),
    };
  }
  const r = requirementsFromProject(project);
  const stack = project.blueprint.overview.recommendedStack;
  const hints: Partial<Record<ToolCategory, string>> = {
    frontend: stack.frontend,
    database: stack.database,
    backend: project.blueprint.backend.backendFramework,
    authentication: stack.auth,
    deployment: project.blueprint.deployment.primaryPlatform.name,
    ai: project.blueprint.geminiData?.ai?.provider,
  };
  const matchers: Partial<Record<ToolCategory, Array<[RegExp, string]>>> = {
    frontend: [
      [/next/i, "nextjs"],
      [/astro/i, "astro"],
      [/flutter/i, "flutter"],
      [/expo|react native/i, "expo"],
      [/svelte/i, "sveltekit"],
      [/react|vite/i, "vite"],
    ],
    database: [
      [/supabase/i, "supabase"],
      [/firestore|firebase/i, "firestore"],
      [/neon|postgres/i, "neon"],
      [/mongo/i, "mongodb"],
      [/sqlite|d1/i, "d1"],
    ],
    backend: [
      [/fastapi|python/i, "fastapi"],
      [/supabase/i, "supabase-edge"],
      [/firebase/i, "firebase-functions"],
      [/worker|cloudflare/i, "workers"],
      [/express|node/i, "express"],
    ],
    authentication: [
      [/supabase/i, "supabase-auth"],
      [/firebase/i, "firebase-auth"],
      [/clerk/i, "clerk"],
      [/auth0/i, "auth0"],
      [/better auth/i, "better-auth"],
    ],
    deployment: [
      [/firebase/i, "firebase-hosting"],
      [/vercel/i, "vercel"],
      [/netlify/i, "netlify"],
      [/cloudflare/i, "cloudflare-pages"],
      [/render/i, "render"],
      [/railway/i, "railway"],
      [/cloud run/i, "cloud-run"],
      [/aws/i, "aws"],
    ],
    ai: [
      [/openai|gpt/i, "openai"],
      [/anthropic|claude/i, "anthropic"],
      [/gemini|ta[bv]o ai|google ai/i, "gemini"],
      [/bedrock/i, "bedrock"],
      [/ollama/i, "ollama"],
      [/azure/i, "azure-ai"],
    ],
  };
  const selections: ToolSelections = {};
  for (const category of Object.keys(hints) as ToolCategory[]) {
    const matched = matchers[category]?.find(([pattern]) =>
      pattern.test(hints[category] || ""),
    );
    if (matched) selections[category] = matched[1];
  }
  const derived = createProductPlan(r, selections);
  const pages = project.blueprint.pages.map((p) => ({
    id: p.id,
    name: p.name,
    route: p.path,
    purpose: p.purpose,
    userGoal: p.userGoal,
    role: p.whoUsesIt || r.targetUsers.join(", "),
    authRequired: p.type === "protected" || p.type === "admin",
    components: p.keyComponents,
    fields: [],
    buttons: (p.actionsAvailable || []).map((label) => ({
      label,
      action: label,
      result: p.userGoal,
    })),
    dataRead: p.dataNeeded || [],
    dataWritten: [],
    services: [],
    states: {
      loading: "Show pending work without duplicate actions.",
      empty: "Explain the first useful action.",
      success: p.userGoal,
      error: "Preserve input and offer a safe retry.",
      permission: "Explain denied access without revealing private data.",
    },
    responsive:
      "Keep the primary action readable and reachable from 360px to desktop.",
    accessibility: project.blueprint.uiux.accessibilityChecklist,
    acceptanceCriteria: [p.userGoal || p.purpose],
  }));
  return {
    ...derived,
    pages: pages.length ? pages : derived.pages,
    tasks: pages.length
      ? buildTasks(
          r,
          derived.decisions,
          pages,
          project.blueprint.database.tables,
        )
      : derived.tasks,
    generatedFrom: "saved-blueprint",
  };
}

export function productEnvironment(
  plan: ProductPlan,
): BuildGuidance["environmentVariables"] {
  const ids = plan.decisions.map((d) => d.selected.id),
    result: BuildGuidance["environmentVariables"] = [];
  const add = (
    name: string,
    scope: "browser_safe" | "server_secret",
    purpose: string,
  ) => result.push({ name, scope, purpose });
  if (
    ids.some((id) =>
      ["supabase", "supabase-auth", "supabase-storage"].includes(id),
    )
  ) {
    add("PUBLIC_SUPABASE_URL", "browser_safe", "Project URL");
    add(
      "PUBLIC_SUPABASE_ANON_KEY",
      "browser_safe",
      "Public client identifier; RLS is still required",
    );
    add(
      "SUPABASE_SERVICE_ROLE_KEY",
      "server_secret",
      "Privileged server-only operations, only when required",
    );
  }
  if (
    ids.some((id) =>
      ["firestore", "firebase-auth", "firebase-storage"].includes(id),
    )
  ) {
    add(
      "PUBLIC_FIREBASE_CONFIG",
      "browser_safe",
      "Firebase web identifiers; rules, Auth and App Check enforce access",
    );
    add(
      "GOOGLE_APPLICATION_CREDENTIALS",
      "server_secret",
      "Trusted runtime identity; use managed identity where available",
    );
  }
  if (ids.some((id) => ["neon", "d1", "mongodb"].includes(id)))
    add(
      ids.includes("mongodb") ? "MONGODB_URI" : "DATABASE_URL",
      "server_secret",
      "Database connection/binding; use provider-supported runtime bindings for D1",
    );
  if (ids.includes("clerk")) {
    add(
      "PUBLIC_CLERK_PUBLISHABLE_KEY",
      "browser_safe",
      "Public client identifier",
    );
    add("CLERK_SECRET_KEY", "server_secret", "Trusted identity verification");
  }
  if (ids.includes("auth0")) {
    add("PUBLIC_AUTH0_DOMAIN", "browser_safe", "Identity domain");
    add(
      "AUTH0_CLIENT_SECRET",
      "server_secret",
      "Confidential server-side exchange where required",
    );
  }
  if (ids.includes("better-auth"))
    add("BETTER_AUTH_SECRET", "server_secret", "Session protection");
  const provider = plan.decisions.find((d) => d.category === "ai")?.selected;
  if (provider)
    add(
      provider.id === "ollama"
        ? "OLLAMA_BASE_URL"
        : provider.id === "bedrock"
          ? "AWS_ROLE_ARN"
          : provider.id === "azure-ai"
            ? "AZURE_AI_ENDPOINT_AND_CREDENTIAL"
            : provider.id === "gemini" ? "GOOGLE_API_KEY" : `${provider.id.toUpperCase()}_API_KEY`,
      "server_secret",
      `${provider.name} trusted configuration; prefer managed identity where supported`,
    );
  for (const category of [
    "payments",
    "storage",
    "email",
    "notifications",
  ] as ToolCategory[]) {
    const tool = plan.decisions.find((d) => d.category === category)?.selected;
    if (
      tool &&
      !["supabase-storage", "firebase-storage", "fcm"].includes(tool.id)
    )
      add(
        `${tool.id.toUpperCase().replaceAll("-", "_")}_SERVER_CREDENTIAL`,
        "server_secret",
        `${tool.name} server-only access; use managed identity if supported`,
      );
  }
  return result;
}

export function productContracts(
  r: ProjectRequirements,
  decisions: ToolDecision[],
) {
  const tables = productTables(r);
  const endpoints: Blueprint["backend"]["endpoints"] = tables
    .filter((t) => t.name !== "ai_runs")
    .flatMap((table) =>
      (["GET", "POST"] as const).map((method) => ({
        id: `api_${method}_${table.name}`,
        method,
        path: `/api/${table.name}`,
        summary:
          method === "GET"
            ? `List authorized ${table.name} using bounded pagination and scoped filters`
            : `Validate and create ${table.name}; derive ownership on the server`,
        authRequired: r.authentication.required,
        requestPayload:
          method === "POST"
            ? JSON.stringify(
                Object.fromEntries(
                  table.fields
                    .filter(
                      (f) =>
                        ![
                          "id",
                          "owner_id",
                          "created_at",
                          "updated_at",
                        ].includes(f.name),
                    )
                    .map((f) => [f.name, f.type]),
                ),
              )
            : "cursor?: string; limit: 1..50",
        responsePayload:
          method === "GET"
            ? `{ items: ${table.name}[], nextCursor?: string }`
            : `{ item: ${table.name}, requestId: string }`,
        commonErrors: [
          "400: invalid input",
          "401: session required",
          "403: forbidden",
          "409: conflicting state",
          "429: rate limited",
          "503: temporarily unavailable",
        ],
      })),
    );
  if (r.aiRequirements.length)
    endpoints.push({
      id: "api_ai",
      method: "POST",
      path: "/api/ai",
      summary: `Validate and authorize ${toolName(decisions, "ai")} requests and context`,
      authRequired: r.authentication.required,
      requestPayload:
        "{ action: approved capability, input: bounded string, contextIds: authorized IDs[] }",
      responsePayload:
        "{ result: schema-validated output, evidence: source references[], limitations: string[], requestId: string }",
      commonErrors: [
        "400: invalid input",
        "429: usage limit",
        "502: invalid model result",
        "503: AI unavailable",
      ],
    });
  const relationships: Blueprint["database"]["relationships"] = tables.flatMap(
    (table) =>
      table.fields
        .filter((field) => field.name.endsWith("_id"))
        .flatMap((field) => {
          const target =
            field.name === "user_id" || field.name === "owner_id"
              ? "profiles"
              : `${field.name.slice(0, -3)}s`;
          return tables.some((t) => t.name === target)
            ? [
                {
                  fromTable: table.name,
                  fromField: field.name,
                  toTable: target,
                  toField: "id",
                  type: "1:N" as const,
                },
              ]
            : [];
        }),
  );
  const retained = retainedDomainContracts(r);
  if (retained) {
    endpoints.splice(0, endpoints.length, ...retained.endpoints);
    relationships.splice(0, relationships.length, ...retained.relationships);
  }
  for (const table of tables.filter(
    (t) =>
      !["payments", "subscriptions", "payment_events", "ai_runs"].includes(
        t.name,
      ),
  )) {
    for (const method of ["PATCH", "DELETE"] as const)
      endpoints.push({
        id: `api_${method}_${table.name}`,
        method,
        path: `/api/${table.name}/:id`,
        summary:
          method === "PATCH"
            ? `Validate an allowed ${table.name} state transition; authorize the actor and reject a stale version.`
            : `Authorize ${table.name} deletion and apply the documented retention and dependent-record policy.`,
        authRequired: r.authentication.required,
        requestPayload:
          method === "PATCH"
            ? "{ changes: validated allowed fields, expectedVersion: current record version }"
            : "{ expectedVersion: current record version }",
        responsePayload:
          method === "PATCH"
            ? "{ item: updated record, requestId: string }"
            : "{ deleted: true, requestId: string }",
        commonErrors: [
          "400 invalid field/state",
          "403 insufficient role or ownership",
          "404 record unavailable",
          "409 stale version or invalid transition",
        ],
      });
  }
  if (r.domain === "booking") {
    const review = needsReview(r);
    for (const endpoint of endpoints.filter(e => e.id.endsWith("_reservations"))) {
      if (endpoint.method === "POST") {
        endpoint.requestPayload = JSON.stringify({ resource_id: "string", starts_at: "timestamp", ends_at: "timestamp" });
        endpoint.summary = "Validate the active resource and interval. Derive ownership on the server. " +
          (review ? "Create a pending request. Never accept approval from the caller." : "Confirm atomically only when the resource is available.");
      } else if (endpoint.method === "PATCH" && review) {
        endpoint.requestPayload = '{ decision: "approve" | "decline", expectedVersion: current record version }';
        endpoint.summary = "Require a scoped reviewer. Decide a pending request once. Recheck overlap atomically on approval and return 409 for a conflict.";
      } else if (endpoint.method === "GET") {
        endpoint.summary = "List the caller’s own reservations" + (review ? " or the reviewer’s authorized queue" : "") + ". Share only unavailable intervals with other users.";
      }
    }
  }
  return { tables, endpoints, relationships };
}

/** One explicit update adapts the shared plan to every existing workspace contract. */
export function applyProductPlan(
  project: Project,
  r: ProjectRequirements,
  selections: ToolSelections = {},
): Project {
  const previous = project.blueprint.productPlan,
    plan = createProductPlan(r, selections, previous),
    b = project.blueprint;
  const tool = (category: ToolCategory, fallback?: string) =>
      toolName(plan.decisions, category, fallback),
    tables = productTables(r);
  const dbId = toolId(plan.decisions, "database");
  const engine: Blueprint["database"]["databaseEngine"] = !tables.length
    ? "None"
    : dbId === "firestore"
      ? "Firebase Firestore"
      : dbId === "supabase"
        ? "PostgreSQL (Supabase)"
        : dbId === "neon"
          ? "PostgreSQL (Neon)"
          : dbId === "mongodb"
            ? "MongoDB"
            : dbId === "d1"
              ? "SQLite"
              : "PostgreSQL";
  // Approved feature records own their granular tasks. Do not create a second,
  // generic task for the same requirement when a platform choice changes.
  const approvedFeatureIds = new Set(
    (b.featureWorkspace?.records || [])
      .filter((record) => record.status === "approved")
      .map((record) => record.draft.id),
  );
  plan.tasks = plan.tasks.filter(
    (task) => !approvedFeatureIds.has(task.id.replace(/^product_/, "")),
  );
  const phases = plan.tasks.map((task, index) => ({
    id: `product_phase_${task.id}`,
    phaseNumber: index + 1,
    phaseName: task.title,
    summary: task.goal,
    estimatedHoursTotal: r.userSkillLevel === "beginner" ? 8 : 4,
    tasks: [
      {
        id: task.id,
        title: task.title,
        description: task.implementation.join("\n"),
        estimatedHours: r.userSkillLevel === "beginner" ? 8 : 4,
        completed: task.completed,
        criticalBeginnerPitfall: task.commonMistakes[0],
        deliverable: task.expectedResult.join("; "),
        reason: task.why,
        dependencies: index ? [plan.tasks[index - 1].id] : [],
        definitionOfDone: task.definitionOfDone.join("; "),
        verificationMethod: task.tests.join("; "),
        source: "Build Guidance" as const,
      },
    ],
  }));
  const preserved = b.roadmap
    .flatMap((p) => p.tasks)
    .filter((t) => t.source && t.source !== "Build Guidance");
  if (preserved.length)
    phases.push({
      id: "preserved_project_work",
      phaseNumber: phases.length + 1,
      phaseName: "Existing project work",
      summary:
        "Preserved tasks from the saved blueprint; review against the updated requirements.",
      estimatedHoursTotal: preserved.reduce((n, t) => n + t.estimatedHours, 0),
      tasks: preserved as (typeof phases)[number]["tasks"],
    });
  const env = productEnvironment(plan);
  const guidance: BuildGuidance = {
    version: 3,
    generatedFrom: "blueprint",
    buildOrder: plan.tasks.map((t) => t.title),
    firstVerticalSlice: {
      title: r.coreUserJourney.map((s) => s.label).join(" → "),
      why: r.primaryGoal,
      flow: r.coreUserJourney.map((s) => s.label),
      verification: r.successCriteria,
    },
    environmentVariables: env,
    phases: plan.tasks.map((task) => ({
      id: task.phase,
      title: task.title,
      summary: task.goal,
      steps: [
        {
          id: task.id,
          phase: task.phase,
          title: task.title,
          what: task.goal,
          why: task.why,
          where: task.filesToCreate,
          how: task.implementation,
          recommendedTool: {
            name: tool(
              (
                {
                  setup: "frontend",
                  frontend: "frontend",
                  backend: "backend",
                  database: "database",
                  authentication: "authentication",
                  integration: "backend",
                  ai: "ai",
                  testing: "testing",
                  security: "security",
                  deployment: "deployment",
                } as Partial<Record<BuildTask["phase"], ToolCategory>>
              )[task.phase] || "coding",
            ),
            bestFor: task.goal,
            reason: task.why,
            difficulty:
              r.userSkillLevel === "beginner"
                ? "Beginner"
                : r.userSkillLevel === "intermediate"
                  ? "Intermediate"
                  : "Advanced",
            whereToUse: task.filesToCreate.join(", "),
            inputRequired: task.prerequisites,
            expectedOutput: task.expectedResult,
          },
          prompt: task.prompt,
          expectedResult: task.expectedResult,
          afterAiGeneratesIt: task.tests,
          verification: task.tests,
          troubleshooting: task.troubleshooting,
          status: task.completed ? "implemented" : "ready",
          roadmapTaskId: task.id,
          roadmapPhaseId: `product_phase_${task.id}`,
          suggestedPaths: true,
        },
      ],
    })),
  };
  const { endpoints, relationships } = productContracts(r, plan.decisions);
  const retained = retainedDomainContracts(r);
  const sql = engine.includes("PostgreSQL") || engine === "SQLite";
  const schema = tables
    .map((t) =>
      sql
        ? `CREATE TABLE ${t.name} (\n${t.fields.map((f) => `  ${f.name} ${f.type === "integer" || f.type === "number" ? "INTEGER" : f.type === "boolean" ? "BOOLEAN" : f.type === "timestamp" ? "TIMESTAMP" : f.type === "object" || f.type.endsWith("[]") ? "JSON" : "TEXT"}${f.isPrimary ? " PRIMARY KEY" : !f.isNullable ? " NOT NULL" : ""}`).join(",\n")}\n);`
        : `${t.name} {\n${t.fields.map((f) => `  ${f.name}: ${f.type} // ${f.description}`).join("\n")}\n}`,
    )
    .join("\n\n");
  const stack = {
    frontend: tool("frontend"),
    backend: tool("backend", "No separate backend"),
    database: tables.length ? tool("database") : "None",
    styling: b.overview.recommendedStack.styling || "Accessible design tokens",
    auth: r.authentication.required
      ? tool("authentication")
      : "No login required",
  };
  const next: Project = {
    ...project,
    skillLevel: r.userSkillLevel,
    needsLogin: r.authentication.required,
    needsAI: !!r.aiRequirements.length,
    needsPayments: r.payments.enabled,
    needsRealtime: !!r.realtimeRequirements.length,
    blueprint: {
      ...b,
      productPlan: plan,
      overview: {
        ...b.overview,
        summary: r.problem,
        targetUser: r.targetUsers.join(", "),
        recommendedStack: stack,
        keyArchitectureHighlights: [
          r.coreUserJourney.map((s) => s.label).join(" → "),
          ...names(r),
          ...plan.decisions
            .filter((d) => ["ai", "deployment"].includes(d.category))
            .map((d) => `${d.category}: ${d.selected.name}`),
        ],
      },
      pages: plan.pages.map(routePage),
      frontend: {
        ...b.frontend,
        recommendedFramework: tool("frontend"),
        rationale: plan.decisions.find((d) => d.category === "frontend")!
          .reason,
        stateManagementTool:
          "Local interaction state; typed service layer for remote state",
        stateRationale: "Keep server truth and transient input distinct.",
        folderStructure: [
          "src/app",
          "src/features/<domain>",
          "src/components",
          "src/services",
          "src/types",
          "server/services",
          "tests",
        ],
        starterHooks: [
          {
            name: "useAuthorizedData",
            purpose: `Load bounded records through ${stack.backend}; preserve loading, empty and retry states.`,
          },
          ...(r.authentication.required
            ? [
                {
                  name: "useSession",
                  purpose: `Observe ${stack.auth} identity without replacing trusted authorization.`,
                },
              ]
            : []),
        ],
        componentTree: [
          {
            id: "product_shell",
            name: "AppShell",
            type: "layout",
            description: `${r.designPreferences.navigation} navigation; ${r.designPreferences.density} density`,
            children: plan.pages.map((p) => ({
              id: p.id,
              name: p.name,
              type: "page",
              description: p.purpose,
            })),
          },
        ],
      },
      backend: {
        ...b.backend,
        architectureType: "REST API",
        corsPolicy:
          "Allow only exact development and production origins that need cross-origin access; never use wildcard credentialed origins.",
        backendFramework: stack.backend,
        authStrategy: r.authentication.required
          ? `${stack.auth}; verify identity, then ownership and role permissions on each operation.`
          : "Public access; validate inputs and rate-limit applicable mutations.",
        endpoints,
        businessLogicServices: plan.features.map((f) => ({
          name: `${requirementId(f.name)}Service`,
          responsibility: f.backend,
        })),
      },
      database: {
        databaseEngine: engine,
        databaseRationale:
          plan.decisions.find((d) => d.category === "database")?.reason ||
          "Public content does not need an application database.",
        tables,
        relationships,
        sqlSchemaPreview: tables.length
          ? `-- Proposed schema. Review constraints, indexes, retention and access policies before applying.\n${schema}`
          : "// No application database required.",
      },
      authentication: {
        needed: r.authentication.required,
        methods: r.authentication.methods,
        provider: stack.auth,
        userRoles: r.userRoles.map((u) => u.name),
        protectedPages: plan.pages
          .filter((p) => p.authRequired)
          .map((p) => p.route),
      },
      buildGuidance: guidance,
      roadmap: phases,
      aiTools: plan.decisions.map((d, i) => ({
        id: `selected_${d.selected.id}`,
        name: d.selected.name,
        category:
          d.category === "ai"
            ? "chat_reasoning"
            : ["database", "backend", "authentication", "deployment"].includes(
                  d.category,
                )
              ? "backend_platform"
              : d.category === "design"
                ? "ui_scaffolding"
                : "code_editor",
        badge: d.selectedBy === "user" ? "Your choice" : "Best fit",
        bestFor: d.selected.responsibility,
        beginnerFriendliness: d.selected.difficulty === "beginner" ? 5 : 3,
        pricingInfo: `${d.selected.cost}; verify current pricing and limits.`,
        howToStart: [d.reason, d.selected.limitation],
        beginnerPromptTips: `Use the approved requirements for ${project.title}`,
        recommendedWorkflowOrder: i + 1,
      })),
      promptGenerator: plan.tasks.map((task) => ({
        id: `prompt_${task.id}`,
        category:
          task.phase === "frontend"
            ? "UI Component"
            : task.phase === "database"
              ? "Database & Schema"
              : task.phase === "backend" ||
                  task.phase === "authentication" ||
                  task.phase === "ai"
                ? "API Route"
                : task.phase === "testing" || task.phase === "security"
                  ? "Debugging & Errors"
                  : "Project Scaffolding",
        targetTool: tool("coding"),
        title: `${task.phase === "ai" ? tool("ai") + " Integration" : task.phase[0].toUpperCase() + task.phase.slice(1)} Prompt`,
        contextSummary: task.goal,
        promptContent: task.prompt,
      })),
      security: plan.tasks
        .find((t) => t.phase === "security")!
        .implementation.map((step, index) => ({
          id: `product_security_${index}`,
          category:
            index === 0
              ? "Database Safety"
              : index === 1
                ? "Authentication"
                : index === 2
                  ? "Environment Variables"
                  : "XSS & Sanitation",
          title: `${index === 0 ? "Trust boundaries" : index === 1 ? "Access enforcement" : index === 2 ? "Sensitive integrations" : "Verification"}`,
          doThis: step,
          neverDoThis:
            "Trust client claims, expose server credentials or claim security from a UI check alone.",
          codeGood:
            "validate → authenticate → authorize → perform scoped operation → safe response",
          codeBad: "unvalidated input → privileged operation",
          explanation: `Applies to ${project.title}: ${r.problem}`,
        })),
      testing: plan.tasks
        .find((t) => t.phase === "testing")!
        .tests.concat(plan.features.flatMap((f) => f.testing))
        .map((test, index) => ({
          id: `product_test_${index}`,
          title: test,
          type: "Manual Smoke Test",
          steps: [test, "Record the observed result and any failure."],
          expectedResult: test,
        })),
      deployment: {
        ...b.deployment,
        primaryPlatform: {
          id: `hosting_${toolId(plan.decisions, "deployment")}`,
          category: "Frontend",
          name: tool("deployment"),
          cost: "Verify current usage pricing, quotas and eligibility.",
          recommendedTier:
            r.budget === "free-first"
              ? "Start within available free allowances; monitor billable usage."
              : "Size from measured usage.",
          setupSteps: plan.tasks.find((t) => t.phase === "deployment")!
            .implementation,
          envVarsRequired: env.map((v) => `${v.name} (${v.scope})`),
          bestPractices: [
            "Verify runtime compatibility and regions",
            "Deploy a candidate and smoke-test before promotion",
            "Document rollback",
          ],
        },
        databasePlatform: {
          id: `database_${dbId || "none"}`,
          category: "Database",
          recommendedTier:
            "Development environment first; measure production load.",
          cost: "Verify current provider pricing and quotas.",
          bestPractices: [
            "Enforce scoped access and validated writes",
            "Index the actual queries",
            "Test backup, restore and deletion",
          ],
          name: stack.database,
          setupSteps: tables.length
            ? [
                `Provision ${stack.database}; review the proposed schema.`,
                `Apply ownership policies and indexes for ${tables.map((t) => t.name).join(", ")}.`,
                "Verify backup, restore and deletion.",
              ]
            : ["No database required."],
          envVarsRequired: env
            .filter((v) => /DATABASE|SUPABASE|FIREBASE|MONGODB/.test(v.name))
            .map((v) => v.name),
        },
        domainAndDnsGuide: [
          `Configure the verified custom domain using ${tool("deployment")} official DNS instructions.`,
          "Enable HTTPS and verify certificate renewal.",
          "Register the production origin with selected authentication and API services.",
        ],
        preLaunchChecklist: unique([
          ...r.successCriteria,
          ...plan.tasks.find((t) => t.phase === "deployment")!.tests,
        ]),
      },
      geminiData: {
        ...b.geminiData,
        coreFeatures: names(r),
        targetUsers: r.targetUsers,
        productRequirements: r,
        selectedTools: Object.fromEntries(
          plan.decisions.map((d) => [d.category, d.selected.name]),
        ),
        ai: r.aiRequirements.length
          ? { provider: tool("ai"), capabilities: r.aiRequirements }
          : null,
      },
    },
  };
  if (retained)
    next.blueprint.testing.push(
      ...retained.testing.filter(
        (test) => !next.blueprint.testing.some((saved) => saved.id === test.id),
      ),
    );
  // Regenerating the base plan must not replace approved feature fields with
  // generic domain scaffolding. The feature overlay adapts these contracts.
  const ownedFeatureTables = b.database.tables.filter((table) =>
    (b.featureWorkspace?.records || []).some(
      (record) =>
        record.status === "approved" &&
        table.id.startsWith(record.draft.id + "_"),
    ),
  );
  next.blueprint.database.tables = next.blueprint.database.tables.map(
    (table) =>
      ownedFeatureTables.find((saved) => saved.name === table.name) || table,
  );
  const infrastructureChanged =
    previous &&
    [
      "frontend",
      "backend",
      "database",
      "authentication",
      "ai",
      "storage",
      "payments",
      "deployment",
    ].some(
      (category) =>
        previous.decisions.find((d) => d.category === category)?.selected.id !==
        plan.decisions.find((d) => d.category === category)?.selected.id,
    );
  if (infrastructureChanged && next.blueprint.featureWorkspace?.records.length)
    next.blueprint.roadmap = next.blueprint.roadmap.map((phase) => ({
      ...phase,
      tasks: phase.tasks.map((task) =>
        next.blueprint.featureWorkspace!.records.some((r) =>
          task.id.startsWith(r.draft.id + "_task_"),
        )
          ? { ...task, completed: false }
          : task,
      ),
    }));
  return reconcileApprovedFeatures(next);
}

export function completeBuildTask(
  project: Project,
  taskId: string,
  completed: boolean,
): Project {
  const plan = getProductPlan(project);
  const selectedTask = plan.tasks.find((t) => t.id === taskId);
  if (!selectedTask) return project;
  const roadmap = project.blueprint.roadmap.map((p) => ({
    ...p,
    tasks: p.tasks.map((t) => (t.id === taskId ? { ...t, completed } : t)),
  }));
  if (!roadmap.some((p) => p.tasks.some((t) => t.id === taskId)))
    roadmap.push({
      id: `guide_${taskId}`,
      phaseNumber: roadmap.length + 1,
      phaseName: selectedTask.title,
      summary: selectedTask.goal,
      estimatedHoursTotal: 4,
      tasks: [
        {
          id: taskId,
          title: selectedTask.title,
          description: selectedTask.implementation.join("\n"),
          estimatedHours: 4,
          completed,
          criticalBeginnerPitfall:
            selectedTask.commonMistakes[0] || "Verify before marking complete.",
          deliverable: selectedTask.expectedResult.join("; "),
          source: "Build Guidance",
          definitionOfDone: selectedTask.definitionOfDone.join("; "),
          verificationMethod: selectedTask.tests.join("; "),
        },
      ],
    });
  // A read-time compatibility view must not become a migration on check-off.
  const savedPlan = project.blueprint.productPlan;
  const checkpointPlan = isProductPlan(savedPlan) && planningBlueprint(project).productPlan !== savedPlan
    ? savedPlan
    : plan;
  const tasks = checkpointPlan.tasks.map((t) =>
    t.id === taskId ? { ...t, completed } : t,
  );
  return {
    ...project,
    updatedAt: new Date().toISOString(),
    blueprint: {
      ...project.blueprint,
      productPlan: { ...checkpointPlan, tasks: persistedBuildTasks(project, tasks) },
      roadmap,
      buildGuidance: project.blueprint.buildGuidance
        ? {
            ...project.blueprint.buildGuidance,
            phases: project.blueprint.buildGuidance.phases.map((p) => ({
              ...p,
              steps: p.steps.map((s) =>
                s.id === taskId
                  ? { ...s, status: completed ? "implemented" : "ready" }
                  : s,
              ),
            })),
          }
        : undefined,
    },
  };
}
