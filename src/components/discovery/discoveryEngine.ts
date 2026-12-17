import type { IntakePlan } from "./projectIntake";
import type {
  ExperienceLevel,
  TargetPlatform,
  TechStackPreference,
} from "../../types/blueprint";
import { createProjectId } from "../../utils/clientId";
import { discoveryFacts } from "./discoveryFacts";
import { interviewQuestions, interviewPriority } from "./discoveryInterview";
import type {
  SkillLevel,
  ToolSelections,
} from "../../types/projectRequirements";
export { discoveryFacts } from "./discoveryFacts";

export type DiscoveryStage =
  "Idea" | "Users" | "Features" | "AI" | "Tech" | "Review";
export type QuestionId =
  | "idea"
  | "goal"
  | "users"
  | "features"
  | "workflow"
  | "platform"
  | "accounts"
  | "ai"
  | "data"
  | "realtime"
  | "payments"
  | "security"
  | "experience"
  | "deployment"
  | "users_context"
  | "personalization"
  | "reason"
  | "journey"
  | "roles"
  | "permissions"
  | "priorities"
  | "future"
  | "scope"
  | "constraints"
  | "ai_context"
  | "uploads"
  | "notifications"
  | "design"
  | "success";
export interface DiscoveryQuestion {
  id: QuestionId;
  stage: DiscoveryStage;
  label: string;
  prompt: string;
  hint: string;
  replies: string[];
  optional?: boolean;
}
export interface DiscoveryDraft {
  version: 1;
  intake?: IntakePlan;
  id: string;
  knownSkill?: SkillLevel;
  selections?: ToolSelections;
  acceptedRecommendations?: Record<string, boolean>;
  answers: Partial<Record<QuestionId, string>>;
  skipped: QuestionId[];
  details: {
    title: string;
    designStyle: string;
    colorPreference: string;
    inspiration: string;
    deadline: string;
    frontendRequirements: string;
    backendRequirements: string;
    databaseRequirements: string;
    securityRequirements: string;
    techStack: TechStackPreference | "";
  };
}
export const stages: DiscoveryStage[] = [
  "Idea",
  "Users",
  "Features",
  "AI",
  "Tech",
  "Review",
];
export const examples = [
  "AI study assistant for college students",
  "Food delivery app for my campus",
  "SaaS product for collecting customer feedback",
  "Portfolio website with an AI chatbot",
];
export const initialQuestion: DiscoveryQuestion = {
  id: "idea",
  stage: "Idea",
  label: "Your idea",
  prompt:
    "Hi! 👋 I'm your HeyTavo project architect.\n\nTell me what you're thinking of building — even if your idea is incomplete. I'll ask you a few short questions and turn it into a complete development blueprint.",
  hint: "A sentence is enough to start. What would you like to build?",
  replies: examples,
};
export function newDiscovery(): DiscoveryDraft {
  return {
    version: 1,
    id: createProjectId(),
    answers: {},
    skipped: [],
    details: {
      title: "",
      designStyle: "",
      colorPreference: "",
      inspiration: "",
      deadline: "",
      frontendRequirements: "",
      backendRequirements: "",
      databaseRequirements: "",
      securityRequirements: "",
      techStack: "",
    },
  };
}
const uncertain = (text = "") =>
  /^(not sure|i.?m not sure|help me decide|you decide|recommend|i don.t know)/i.test(
    text.trim(),
  );
const negative = (text = "") =>
  /^(no\b|none\b|not needed|no thanks|skip\b|static only|public only|i (do not|don.t|won.t) (want|need))/i.test(
    text.trim(),
  );
const list = (text = "") =>
  text
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
export function discover(draft: DiscoveryDraft) {
  const facts = discoveryFacts(draft);
  const a = {
    ...facts,
    ...Object.fromEntries(
      Object.entries(draft.answers).filter(([, value]) => value?.trim()),
    ),
  } as DiscoveryDraft["answers"];
  const corpus =
    `${a.idea || ""} ${a.features || ""} ${a.goal || ""}`.toLowerCase();
  const domain = /\b(?:clinic|medical practice|student management|student records)\b/.test(corpus) ||
    (/restaurant/.test(corpus) && /reserv|book/.test(corpus)) ? "custom" : /food|restaurant|delivery|takeaway/.test(corpus)
    ? "delivery"
    : /interview/.test(corpus)
      ? "interview"
      : /study|learning|learn|quiz|education|college students|course notes/.test(
            corpus,
          )
        ? "study"
        : /feedback|saas|subscription|multi.tenant/.test(corpus)
          ? "saas"
          : /portfolio/.test(corpus)
            ? "portfolio"
            : /landing page|brochure|static (site|website)/.test(corpus)
              ? "landing"
              : "custom";
  const simple = domain === "portfolio" || domain === "landing";
  const hasAI = /\bai\b|chatbot|rag\b|recommendation|intelligen|gemini/.test(
    corpus,
  );
  const aiRequired = a.ai && !uncertain(a.ai) ? !negative(a.ai) : hasAI;
  const inferredUsers =
    facts.users || (simple ? "Visitors and prospective clients" : "");
  const users =
    a.users_context && !uncertain(a.users_context)
      ? a.users_context
      : a.users && !uncertain(a.users)
        ? a.users
        : inferredUsers || "To be refined";
  const managedRecords = /student (?:records?|management|attendance)|school management|customer feedback|feedback (?:platform|portal|dashboard|system|app)/i.test(corpus) ||
    (/restaurant/i.test(corpus) && /book|reserv/i.test(corpus)) ||
    (/clinic|medical practice/i.test(corpus) && /appointment|book|slots?|availability/i.test([corpus,a.journey,a.data].join(" ")));
  const needsLogin =
    a.accounts && !uncertain(a.accounts)
      ? !negative(a.accounts)
      : managedRecords || /sav|progress|profile|private|member|account|own data|sign.in|log.in/i.test(
          `${corpus} ${a.data || ""} ${a.journey || ""}`,
        );
  const selectedMethods = [
    ...(/google/i.test(a.accounts || "") ? ["Google"] : []),
    ...(/email|password/i.test(a.accounts || "") ? ["Email/password"] : []),
    ...(/github/i.test(a.accounts || "") ? ["GitHub"] : []),
  ];
  const authMethods = !needsLogin
    ? []
    : !a.accounts || uncertain(a.accounts)
      ? ["Google"]
      : selectedMethods.length
        ? selectedMethods
        : ["Managed sign-in (provider to confirm)"];
  const content = `${corpus} ${a.workflow || ""} ${a.data || ""}`.toLowerCase();
  const inferredData =
    !simple ||
    needsLogin ||
    /sav|upload|progress|message|order|database|contact form|collect.*(email|lead)/.test(
      content,
    );
  const savesData =
    a.data && !uncertain(a.data) ? !negative(a.data) : inferredData;
  const needsRealtime =
    a.realtime && !uncertain(a.realtime)
      ? !negative(a.realtime)
      : /real.?time|live (?:order )?tracking|live chat|collaborat|live notifications/.test(
          content,
        );
  const needsPayments =
    a.payments && !uncertain(a.payments)
      ? !negative(a.payments)
      : /payment|checkout|paid|subscription/.test(corpus);
  const onlinePayments =
    needsPayments &&
    !/pay on delivery|cash on delivery/i.test(a.payments || "");
  const platformText =
    a.platform && !uncertain(a.platform)
      ? a.platform
      : /mobile|android|ios/i.test(a.idea || "")
        ? "Mobile app"
        : /api|backend service/i.test(a.idea || "")
          ? "API"
          : "Web application";
  const platform: TargetPlatform = /api/i.test(platformText)
    ? "api_backend"
    : /mobile|android|ios/i.test(platformText)
      ? "mobile_first"
      : domain === "saas"
        ? "fullstack_saas"
        : "web_app";
  const experience: ExperienceLevel = /beginner|learning|new to/i.test(
    a.experience || "",
  )
    ? "absolute_beginner"
    : /advanced|intermediate/i.test(a.experience || "")
      ? "intermediate"
      : /design/i.test(a.experience || "")
        ? "designer_switching"
        : "junior_coder";
  const stack: TechStackPreference =
    draft.details.techStack ||
    (domain === "saas" || domain === "delivery"
      ? "nextjs_supabase"
      : platform === "api_backend"
        ? "python_fastapi_react"
        : "react_vite_tailwind");
  const database = !savesData
    ? "None for the first version"
    : stack === "nextjs_supabase" || stack === "python_fastapi_react"
      ? "PostgreSQL (Supabase)"
      : stack === "mern_stack"
        ? "MongoDB"
        : "Firebase Firestore";
  const frontend =
    stack === "nextjs_supabase"
      ? "Next.js + React"
      : platform === "api_backend"
        ? "API documentation / optional React client"
        : /desktop/i.test(platformText)
          ? "React + Vite with an Electron desktop shell"
          : "React + Vite";
  const backend =
    !savesData && !aiRequired && !needsPayments
      ? "No separate backend for the first version"
      : stack === "nextjs_supabase"
        ? "Next.js server routes"
        : stack === "python_fastapi_react"
          ? "Python FastAPI"
          : stack === "mern_stack"
            ? "Node.js + Express"
            : "Firebase Functions / Node.js";
  const deploymentChoice =
    a.deployment && !uncertain(a.deployment)
      ? a.deployment
      : simple && !aiRequired
        ? "Vercel"
        : stack === "nextjs_supabase"
          ? "Vercel + Supabase"
          : stack === "python_fastapi_react"
            ? "Google Cloud Run"
            : "Firebase Hosting + Cloud Functions";
  const deployment = /^firebase$/i.test(deploymentChoice)
    ? !savesData && !aiRequired
      ? "Firebase Hosting"
      : "Firebase Hosting + Cloud Functions"
    : /^google cloud$/i.test(deploymentChoice)
      ? "Google Cloud Run"
      : /^vercel$/i.test(deploymentChoice) && /Firebase/.test(backend)
        ? "Vercel frontend + Firebase backend"
        : deploymentChoice;
  const aiCapabilities = aiRequired
    ? a.ai && !uncertain(a.ai)
      ? list(a.ai)
      : [
          domain === "interview"
            ? "Interview feedback and evaluation"
            : domain === "study"
              ? "Study assistant and explanations"
              : "Project-specific AI assistant",
        ]
    : [];
  const features =
    a.priorities &&
    !uncertain(a.priorities) &&
    !/keep|core features|one complete|small working|all/i.test(a.priorities)
      ? list(a.priorities)
      : a.features && !uncertain(a.features)
        ? list(a.features)
        : [];
  const dataRequirements = a.data || "";
  const workflow = a.workflow || "";
  const privacy = a.security || "";
  const payments = a.payments || "";
  const realtime = a.realtime || "";
  const title =
    draft.details.title.trim() ||
    (a.idea || "Untitled project")
      .replace(/^(i (want|would like) to (build|create)|a |an )\s*/i, "")
      .split(/[.!?\n]/)[0]
      .trim()
      .slice(0, 70);
  const uploads =
    a.uploads && !uncertain(a.uploads)
      ? !negative(a.uploads)
      : !/^no uploads/i.test(a.workflow || "") &&
        /upload|pdf|document|\bfiles?\b|photo|image|resume/.test(content);
  const notifications =
    a.notifications && !uncertain(a.notifications)
      ? !negative(a.notifications)
      : /notification|alert|status update/.test(
          `${content} ${a.realtime || ""}`,
        );
  const adminDashboard = /admin|restaurant|vendor|organization|dashboard/.test(
    content,
  );
  return {
    domain,
    simple,
    users,
    inferredUsers,
    title,
    features,
    needsLogin,
    authMethods,
    aiRequired,
    aiCapabilities,
    savesData,
    needsRealtime,
    needsPayments,
    onlinePayments,
    platform,
    platformText,
    experience,
    stack,
    database,
    frontend,
    backend,
    deployment,
    uploads,
    notifications,
    adminDashboard,
    facts,
    dataRequirements,
    workflow,
    privacy,
    payments,
    realtime,
  };
}

/** A local policy engine: the question plan is recomputed from the current brief.
 * Explicit answers override inferred defaults; optional integrations never require AI. */
export function discoveryQuestions(draft: DiscoveryDraft): DiscoveryQuestion[] {
  const d = discover(draft),
    a = draft.answers;
  const q = (
    id: QuestionId,
    stage: DiscoveryStage,
    label: string,
    prompt: string,
    replies: string[],
    hint = "Choose a suggestion or answer in your own words.",
    optional = false,
  ): DiscoveryQuestion => ({
    id,
    stage,
    label,
    prompt,
    replies,
    hint,
    optional,
  });
  const questions: DiscoveryQuestion[] = [initialQuestion];
  if (!/\b(help|solve|so that|in order to)\b/i.test(a.idea || ""))
    questions.push(
      q(
        "goal",
        "Idea",
        "Purpose",
        `What would make ${d.simple ? "this site" : "this product"} useful? What problem should it solve first?`,
        d.simple
          ? [
              "Showcase my work and get hired",
              "Explain a product and collect interest",
              "Help people contact me",
            ]
          : [
              "Save people time",
              "Make a difficult task easier",
              "Help people learn",
            ],
        "Think about the one outcome that would make it worth building.",
        true,
      ),
    );
  if (!d.inferredUsers || a.users || d.facts.users)
    questions.push(
      q(
        "users",
        "Users",
        "Target users",
        d.domain === "delivery"
          ? "Who is part of your delivery service — customers, restaurants, delivery partners, or all three?"
          : d.domain === "saas"
            ? "Who will collect and manage feedback — solo makers, teams, or separate organizations?"
            : "Who will mainly use this? Tell me a little about them.",
        d.domain === "delivery"
          ? [
              "Customers, restaurants & delivery partners",
              "Customers & my restaurant",
              "Campus students & food vendors",
            ]
          : d.domain === "saas"
            ? [
                "Teams in separate organizations",
                "Solo product makers",
                "Internal team only",
              ]
            : ["Students", "Professionals", "Customers", "Myself"],
        "This helps me design the right journeys and access rules.",
      ),
    );
  questions.push(
    q(
      "features",
      "Features",
      "Core features",
      d.domain === "study"
        ? "What are the three most useful study features — and what subjects or study content should they work with?"
        : d.domain === "delivery"
          ? "What must the first order experience include? Think menus, placing orders, and restaurant management."
          : d.domain === "interview"
            ? "What kind of interviews should people practice, and what should they be able to do?"
            : d.domain === "saas"
              ? "What should teams do with feedback — collect it, organize it by project, prioritize it, or share a roadmap?"
              : "What are the three most important things visitors or users should be able to do?",
      d.domain === "study"
        ? [
            "Course-note Q&A, practice quizzes, progress tracking",
            "Explain programming, flashcards, revision plans",
          ]
        : d.domain === "delivery"
          ? [
              "Browse menus, place orders, restaurant dashboard",
              "Food search, cart, order history",
            ]
          : d.domain === "interview"
            ? [
                "Technical mock interviews, AI feedback, saved sessions",
                "Behavioral questions, voice practice, progress tracking",
              ]
            : d.domain === "saas"
              ? [
                  "Feedback board, project workspaces, admin dashboard",
                  "Collect feedback, vote, prioritize a roadmap",
                ]
              : d.simple
                ? [
                    "About me, project showcase, contact links",
                    "Product story, features, call to action",
                  ]
                : ["Dashboard, create and save records, search"],
      "A short list is perfect. Include uploads or admin tools if they matter.",
    ),
  );
  if (["study", "interview", "delivery"].includes(d.domain))
    questions.push(
      q(
        "workflow",
        "Features",
        "Key workflow",
        d.domain === "study"
          ? "How should learners work with content and keep their progress — uploaded notes, guided lessons, saved sessions?"
          : d.domain === "interview"
            ? "Should practice use text, voice, or both? Should sessions and evaluation scores be saved?"
            : "How will fulfillment work — delivery, pickup, or both? Do you need maps and live order tracking?",
        d.domain === "delivery"
          ? [
              "Delivery with maps and live order tracking",
              "Pickup with order-status notifications",
              "Both delivery and pickup",
            ]
          : d.domain === "interview"
            ? [
                "Text practice, AI evaluation, saved sessions",
                "Voice and text, AI feedback, progress tracking",
              ]
            : [
                "Upload course notes and save learning progress",
                "Guided lessons, quizzes and saved sessions",
                "No uploads; practice without saving",
              ],
        "We will use this to scope the data, integrations, and privacy rules.",
      ),
    );
  if (
    (!d.simple &&
      !/\b(website|web app|mobile|android|ios|api)\b/i.test(a.idea || "")) ||
    a.platform ||
    d.facts.platform
  )
    questions.push(
      q(
        "platform",
        "Tech",
        "Platform",
        "Where should people use the first version?",
        ["Website", "Mobile app", "Desktop app", "API", "Not sure"],
      ),
    );
  if (
    !d.simple ||
    /account|login|profile/i.test(`${a.idea} ${a.features}`) ||
    a.accounts ||
    d.facts.accounts
  )
    questions.push(
      q(
        "accounts",
        "Users",
        "Accounts & sign-in",
        "Will people need personal accounts? If so, how would you like them to sign in?",
        ["Google", "Email/password", "GitHub", "No login", "Not sure"],
        "Personal accounts help keep saved work private. Public pages can stay open.",
      ),
    );
  if (!d.simple || d.aiRequired || a.ai || d.facts.ai)
    questions.push(
      q(
        "ai",
        "AI",
        "AI capabilities",
        d.domain === "study"
          ? "How should AI help students: explain their notes, generate quizzes, or recommend what to study next?"
          : d.domain === "interview"
            ? "What should AI evaluate — answer quality, technical accuracy, or practice recommendations?"
            : "Would AI make this product more useful? Choose a capability or describe your own.",
        [
          "AI assistant",
          "Recommendations",
          "Content generation",
          "Search/RAG",
          "Image analysis",
          "Automation",
          "No AI",
          "Help me decide",
        ],
        "I will compare model providers only when an AI capability serves your idea.",
        true,
      ),
    );
  if (!d.simple || d.savesData || a.data || d.facts.data)
    questions.push(
      q(
        "data",
        "Tech",
        "Saved information",
        "Will people create and save information such as profiles, posts, messages, orders, or progress? What should be kept?",
        d.domain === "delivery"
          ? [
              "Profiles, restaurants, menus, orders & delivery locations",
              "Menus and orders only",
              "No saved data",
            ]
          : d.domain === "saas"
            ? [
                "Organizations, projects, feedback & votes",
                "Feedback and team profiles",
                "No saved data",
              ]
            : [
                "Profiles and progress",
                "User content and saved sessions",
                "No saved data",
                "Not sure",
              ],
        "No database expertise needed. I will match storage to the information you describe.",
      ),
    );
  if (
    d.domain === "delivery" ||
    /(?:user|group|team) chat|chat between|collaborat|real.?time|live |notification/i.test(
      `${a.idea} ${a.features} ${a.workflow}`,
    ) ||
    a.realtime
  )
    questions.push(
      q(
        "realtime",
        "Features",
        "Live updates",
        d.domain === "delivery"
          ? "Which updates should arrive live for customers and delivery partners?"
          : "What should update live while people use the app?",
        d.domain === "delivery"
          ? [
              "Order tracking, driver location & notifications",
              "Order-status notifications only",
              "No live updates",
            ]
          : [
              "Realtime chat",
              "Live notifications",
              "Collaboration",
              "Live dashboard",
              "No live updates",
            ],
        "Live updates add complexity; we can leave them out of the first version.",
        true,
      ),
    );
  if (
    d.domain === "delivery" ||
    d.domain === "saas" ||
    /pay|checkout|purchase|shop|store|subscri/i.test(
      `${a.idea} ${a.features}`,
    ) ||
    a.payments
  )
    questions.push(
      q(
        "payments",
        "Features",
        "Payments",
        d.domain === "saas"
          ? "Should organizations subscribe to a paid plan, or should the first version stay free?"
          : "Will people purchase something or subscribe? How should payment work?",
        [
          "One-time checkout",
          "Subscriptions",
          "Pay on delivery",
          "No payments for now",
          "Not sure",
        ],
        "Payment details stay with a trusted payment provider, not your app database.",
        true,
      ),
    );
  if (
    d.uploads ||
    /health|medical|child|minor|patient|financial|sensitive|voice|location|maps|resume/i.test(
      `${a.idea} ${a.features} ${a.workflow} ${a.data} ${a.realtime}`,
    ) ||
    a.security
  )
    questions.push(
      q(
        "security",
        "Tech",
        "Privacy & safety",
        "Will this include sensitive information or people under 18? What should stay private or be deleted after use?",
        [
          "Private to each user; allow deletion",
          "Team-only access with admin roles",
          "No sensitive information",
          "Help me decide",
        ],
        "For example: location, recordings, student content, or personal documents.",
        true,
      ),
    );
  questions.push(
    q(
      "experience",
      "Tech",
      "Building experience",
      "What best describes your experience? I will tune the build guidance to you.",
      ["Beginner", "Intermediate", "Advanced", "I'm learning while building"],
      "This changes the guidance, not what you are allowed to build.",
      true,
    ),
  );
  questions.push(
    q(
      "deployment",
      "Tech",
      "Deployment",
      "Where would you like this to go live eventually?",
      ["Vercel", "Firebase", "Google Cloud", "AWS", "Not sure"],
      "Not sure is fine — I will recommend a fit and explain why.",
      true,
    ),
  );
  questions.push(...interviewQuestions(draft, d));
  return [
    ...new Map(questions.map((question) => [question.id, question])).values(),
  ].sort(
    (left, right) =>
      interviewPriority.indexOf(left.id) - interviewPriority.indexOf(right.id),
  );
}
export const isAnswered = (draft: DiscoveryDraft, id: QuestionId) =>
  Boolean(draft.answers[id]?.trim()) || draft.skipped.includes(id);
export const isResolved = (draft: DiscoveryDraft, id: QuestionId) =>
  (isAnswered(draft, id) &&
    (![
      "idea",
      "goal",
      "users",
      "users_context",
      "features",
      "journey",
      "priorities",
      "success",
    ].includes(id) ||
      !uncertain(draft.answers[id]))) ||
  Boolean(discoveryFacts(draft)[id]);
export const nextQuestion = (draft: DiscoveryDraft) =>
  discoveryQuestions(draft).find((q) => !isResolved(draft, q.id));
export function answerQuestion(
  draft: DiscoveryDraft,
  id: QuestionId,
  answer: string,
  skip = false,
): DiscoveryDraft {
  const next = {
    ...draft,
    answers: {
      ...draft.answers,
      [id]: skip ? "" : answer.trim().slice(0, 4000),
    },
    skipped: [
      ...draft.skipped.filter((key) => key !== id),
      ...(skip ? [id] : []),
    ],
  };
  // Remove answers that only belonged to an old domain, e.g. delivery → portfolio.
  // Keep user-requested capabilities, but do not let stale domain follow-ups drive a new idea.
  if (
    id === "idea" &&
    discover({ ...draft, answers: { idea: draft.answers.idea } }).domain !==
      discover({ ...next, answers: { idea: answer } }).domain
  ) {
    next.selections = {};
    next.acceptedRecommendations = {};
    for (const key of [
      "goal",
      "features",
      "workflow",
      "users",
      "accounts",
      "ai",
      "data",
      "realtime",
      "payments",
      "security",
      "users_context",
      "personalization",
      "reason",
      "journey",
      "roles",
      "permissions",
      "priorities",
      "future",
      "scope",
      "constraints",
      "ai_context",
      "uploads",
      "notifications",
      "design",
      "success",
    ] as QuestionId[]) {
      delete next.answers[key];
      next.skipped = next.skipped.filter((k) => k !== key);
    }
  }
  return next;
}
export function discoveryProgress(draft: DiscoveryDraft) {
  const questions = discoveryQuestions(draft);
  const weight = (q: DiscoveryQuestion) => (q.optional ? 1 : 3);
  return Math.round(
    (questions
      .filter((q) => isResolved(draft, q.id))
      .reduce((n, q) => n + weight(q), 0) /
      questions.reduce((n, q) => n + weight(q), 0)) *
      100,
  );
}
export function acknowledgement(draft: DiscoveryDraft, id: QuestionId) {
  const answer = draft.answers[id] || "";
  if (uncertain(answer) || draft.skipped.includes(id))
    return "No problem — I'll recommend an option from the rest of your project. You can change it in the review.";
  const d = discover(draft);
  if (id === "idea" && Object.keys(d.facts).length >= 3)
    return `I picked up ${d.features.length ? d.features.join(", ") : "your main requirements"}${d.facts.accounts ? `; sign-in: ${d.facts.accounts}` : ""}${d.facts.payments ? `; payments: ${d.facts.payments}` : ""}. I’ll keep those in the plan and only ask about the gaps.`;
  if (id === "idea")
    return d.simple
      ? "A focused site — let’s keep the first version light and useful."
      : d.domain === "delivery"
        ? "That involves people ordering food and people fulfilling orders. Let’s make those journeys clear."
        : d.domain === "study"
          ? `A learning companion${d.inferredUsers ? ` for ${d.inferredUsers}` : ""}. Let’s work out the study experience before choosing tools.`
          : d.domain === "saas"
            ? "Let’s shape the feedback workflow first, then choose how teams and their data stay separate."
            : "Let’s turn that into a focused first version.";
  if (id === "accounts")
    return d.needsLogin
      ? "I’ll include managed sign-in and access rules for private work."
      : "Public access it is. I won’t add an unnecessary sign-in flow.";
  if (id === "data")
    return d.savesData
      ? `${d.database} looks like a fit for this data. I’ll explain that recommendation in your review.`
      : "We can keep the first version free of a database.";
  if (id === "ai" && !d.aiRequired)
    return "We’ll keep this version focused on the core product, without an AI integration.";
  return "";
}
export function discoveryBrief(draft: DiscoveryDraft) {
  const d = discover(draft);
  return (
    discoveryQuestions(draft)
      .filter((q) => draft.answers[q.id] || d.facts[q.id])
      .map(
        (q) =>
          `${q.label}: ${draft.answers[q.id] || d.facts[q.id]}${draft.answers[q.id] ? "" : " (from your brief)"}`,
      )
      .join("\n") +
    `\nRecommended stack: ${d.frontend}; ${d.backend}; ${d.database}.\nRecommended deployment: ${d.deployment}.\nUnresolved / delegated choices: ${
      discoveryQuestions(draft)
        .filter(
          (q) => draft.skipped.includes(q.id) || uncertain(draft.answers[q.id]),
        )
        .map((q) => q.label)
        .join(", ") || "None"
    }`
  );
}

export function questionRecommendation(
  draft: DiscoveryDraft,
  question: DiscoveryQuestion,
) {
  const d = discover(draft);
  const selected =
    question.id === "ai"
      ? d.aiRequired
        ? d.domain === "study"
          ? "Explain selected content and help with practice"
          : "AI assistant for the approved user journey"
        : "No AI"
      : question.id === "accounts"
        ? d.savesData &&
          /private|progress|profile|session|order/i.test(
            d.dataRequirements + d.workflow,
          )
          ? "Email/password"
          : "No login"
        : question.id === "payments"
          ? "No payments for now"
          : question.id === "realtime"
            ? "No live updates"
            : question.id === "deployment"
              ? "Decide from the selected stack and hosting constraints"
              : question.id === "experience"
                ? draft.knownSkill || "Beginner"
                : question.id === "data"
                  ? d.simple
                    ? "No saved data"
                    : d.features.join(", ") + " with explicit ownership"
                  : question.id === "constraints"
                    ? "Free tier first; solo builder; no fixed deadline"
                    : question.replies.find(
                        (reply) => !/not sure|help me/i.test(reply),
                      ) || "Start with one complete user journey";
  return {
    answer: selected,
    reason: `For ${d.title}, this keeps the first version focused on ${d.features[0] || draft.answers.idea}. It is a proposed starting point; you can choose an alternative or describe your own answer.`,
  };
}
