import type { DiscoveryDraft, DiscoveryQuestion } from "./discoveryEngine";
type Understanding = {
  simple: boolean;
  domain: string;
  users: string;
  needsLogin: boolean;
  aiRequired: boolean;
  features: string[];
  uploads: boolean;
  notifications: boolean;
};
export function interviewQuestions(
  draft: DiscoveryDraft,
  d: Understanding,
): DiscoveryQuestion[] {
  const a = draft.answers,
    text = [a.idea, a.features, a.workflow, a.users, a.users_context]
      .filter(Boolean)
      .join(" ");
  const q = (
    id: DiscoveryQuestion["id"],
    stage: DiscoveryQuestion["stage"],
    label: string,
    prompt: string,
    replies: string[],
    hint: string,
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
  const questions: DiscoveryQuestion[] = [];
  if (
    /^(students?|learners?|users?|people|businesses)$/i.test(d.users.trim()) ||
    a.users_context
  )
    questions.push(
      q(
        "users_context",
        "Users",
        "User context",
        "Which people are you focusing on first, and what is difficult for them today?",
        [
          "School students",
          "College students preparing for placements",
          "Fresh graduates",
          "Working professionals",
        ],
        "A narrower first audience helps us build the right experience.",
      ),
    );
  if (/college|placement|career/i.test(text) && !d.simple)
    questions.push(
      q(
        "personalization",
        "Users",
        "Personalization",
        "Should the experience adapt to someone’s study year, subject, skills or career goal?",
        [
          "Career goal and current skills",
          "Course, year and subject",
          "Same experience for everyone",
        ],
        "This affects onboarding, recommendations and what appears on the dashboard.",
        true,
      ),
    );
  if (!d.simple)
    questions.push(
      q(
        "reason",
        "Idea",
        "Current solution",
        "How do people handle this today, and what should your product make easier?",
        [
          "Scattered notes and spreadsheets → one clear workflow",
          "Generic advice → guidance tied to each person",
          "Manual coordination → a shared workspace",
        ],
        "Tell me the frustration that makes this worth building.",
        true,
      ),
    );
  questions.push(
    q(
      "journey",
      "Features",
      "Core user journey",
      d.simple
        ? "When someone visits, what should they understand or do before leaving?"
        : "Walk me through a normal five-minute session. What should someone do first, next, and before leaving?",
      d.simple
        ? [
            "Understand my work → explore projects → contact me",
            "Understand the product → explore features → get started",
          ]
        : /placement|study|learn|education|interview/i.test(text)
          ? [
              "Choose a goal → learn → practice → get feedback → save progress",
              "Open saved work → ask a mentor → act on advice → return later",
            ]
          : /shop|commerce|food|order/i.test(text)
            ? [
                "Browse → choose items → order → track status",
                "Review orders → fulfill → update the customer",
              ]
            : [
                "Sign in → open workspace → complete the main action → save → return",
              ],
      "Use ordinary actions. I’ll translate the journey into screens and services.",
    ),
  );
  const multiple =
    /team|organization|marketplace|teacher|seller|vendor|restaurant|admin|school|college|student|management/i.test(
      text,
    );
  if (!d.simple && multiple)
    questions.push(
      q(
        "roles",
        "Users",
        "User roles",
        "Who can use the product, and are there different kinds of users?",
        [
          "One primary user role",
          "Members and workspace owners",
          "Students and teachers",
          "Customers, sellers and administrators",
        ],
        "Only include roles your first version needs. Public visitors do not need an account just to browse.",
      ),
    );
  const roles = (a.roles || "").split(/[,;]| and /).filter(Boolean);
  if (
    !d.simple &&
    ((a.roles && !/one|single|same/i.test(a.roles) && roles.length > 1) ||
      /admin|owner|teacher|seller/i.test(a.roles || ""))
  )
    questions.push(
      q(
        "permissions",
        "Users",
        "Ownership & permissions",
        "What may each role see or change? Which information should stay private?",
        [
          "People manage their own data; admins manage shared content",
          "Members see their organization; owners manage membership",
          "Students see their progress; teachers manage assigned courses",
        ],
        "For example: an editor can update content, while a reader can only view it.",
      ),
    );
  if (!d.simple)
    questions.push(
      q(
        "priorities",
        "Features",
        "Version-one essentials",
        "What absolutely needs to work in version one?",
        [
          "Keep the core features we discussed",
          "One complete user journey first",
          "A small working prototype",
        ],
        "List the essentials. Everything else can wait.",
      ),
    );
  if (!d.simple)
    questions.push(
      q(
        "future",
        "Features",
        "Later scope",
        "What would be useful later, but should stay out of the first release?",
        [
          "Advanced analytics and integrations",
          "Additional roles and automation",
          "Nothing else for now",
        ],
        "We’ll keep these in a future list, outside the implementation plan.",
        true,
      ),
    );
  if (!d.simple)
    questions.push(
      q(
        "scope",
        "Tech",
        "Project context",
        "What kind of project is this?",
        [
          "Personal project",
          "College submission",
          "Hackathon prototype",
          "Startup MVP",
          "Production product",
        ],
        "This helps size the first version and its verification work.",
      ),
    );
  if (!d.simple)
    questions.push(
      q(
        "constraints",
        "Tech",
        "Practical constraints",
        "What constraints should I work within: time, budget, team size, or tools you already use?",
        [
          "Free tier first; solo builder; no fixed deadline",
          "Small team; two-week MVP",
          "Use the existing stack; prioritize reliability",
          "I'm not sure",
        ],
        "You can mention an existing stack or hosting requirement. We won’t add complexity just for its own sake.",
        true,
      ),
    );
  if (d.aiRequired)
    questions.push(
      q(
        "ai_context",
        "AI",
        "AI context & behavior",
        "What information should AI consider, and what should a useful answer or recommendation look like?",
        [
          "The user’s goals, history and current progress",
          "Only uploaded documents, with source references",
          "Current project data and the action being attempted",
        ],
        "Tell me what it should use, what it should return, and what it should never assume.",
      ),
    );
  if (
    !d.simple &&
    /learn|study|research|document|interview|portfolio|file|photo/i.test(text)
  )
    questions.push(
      q(
        "uploads",
        "Features",
        "Files & uploads",
        "Will users bring their own files, images, notes or recordings?",
        [
          "No uploads in version one",
          "Private documents and notes",
          "Images with a size limit",
          "Session recordings with consent",
        ],
        "Files need explicit access, type, size and retention rules.",
        true,
      ),
    );
  if (
    !d.simple &&
    /order|delivery|team|collaborat|task|deadline|booking|notification/i.test(
      text,
    )
  )
    questions.push(
      q(
        "notifications",
        "Features",
        "Notifications",
        "When should the product notify someone, and how?",
        [
          "In-app updates for important changes",
          "Email reminders with opt-in preferences",
          "No notifications in version one",
        ],
        "Only notify people about changes that help them act.",
        true,
      ),
    );
  if (!d.simple)
    questions.push(
      q(
        "design",
        "Tech",
        "UI direction",
        "How should this product feel while someone uses it?",
        [
          "Professional and minimal",
          "Friendly and educational",
          "Futuristic, focused workspace",
          "Compact enterprise workspace",
        ],
        "We’ll choose navigation and density around the user journey, then make the full design system expandable.",
        true,
      ),
    );
  questions.push(
    q(
      "success",
      "Review",
      "Success criteria",
      "What must happen for you to say: “Yes, this product works”?",
      [
        "A new user completes the main journey and finds their saved work tomorrow",
        "The first user goal works on mobile with clear errors and accessible controls",
        "The core workflow works without accounts or unnecessary services",
      ],
      "This becomes your project-specific acceptance checklist.",
    ),
  );
  return questions;
}
export const interviewPriority = [
  "idea",
  "users",
  "users_context",
  "personalization",
  "goal",
  "reason",
  "journey",
  "roles",
  "permissions",
  "features",
  "workflow",
  "priorities",
  "future",
  "data",
  "accounts",
  "ai",
  "ai_context",
  "realtime",
  "payments",
  "uploads",
  "notifications",
  "platform",
  "scope",
  "constraints",
  "experience",
  "design",
  "security",
  "deployment",
  "success",
];
