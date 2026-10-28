import type { Project } from "../../types/blueprint";
import type {
  FeatureDraft,
  FeatureKind,
  FeatureQuestion,
  FeatureWorkspace,
} from "../../types/featureImplementation";
import { getProductPlan } from "../../project/productPlan";
const rules: Array<[FeatureKind, RegExp]> = [
  ["resume", /resum[eé]|\bcv\b/],
  ["chat", /\bchat\b|messag(?:ing|es)|conversation/],
  ["subscription", /subscri|billing|payment|checkout/],
  ["notifications", /notif|email alert|push alert/],
  ["recommendations", /recommend|personaliz|suggestion engine/],
  ["booking", /book(?:ing|ings)|appointment|reservation/],
  ["authentication", /log[ -]?in|sign[ -]?in|authenticat|sign[ -]?up/],
  ["admin", /admin|moderation dashboard/],
  ["upload", /upload|file storage/],
  ["search", /search|filter/],
  ["appearance", /dark mode|light mode|theme|appearance/],
];
export function featureKind(request: string): FeatureKind {
  const text = request.toLowerCase();
  return rules.find(([, pattern]) => pattern.test(text))?.[0] || "custom";
}
export function newFeatureDraft(request = ""): FeatureDraft {
  return {
    version: 1,
    id: `feature_${crypto.randomUUID()}`,
    request: request.slice(0, 6000),
    answers: {},
    tools: {},
    createdAt: new Date().toISOString(),
  };
}
export function featureQuestions(
  project: Project,
  draft: FeatureDraft,
): FeatureQuestion[] {
  const r = getProductPlan(project).requirements,
    text = draft.request.toLowerCase(),
    kind = featureKind(text),
    q: FeatureQuestion[] = [];
  const ask = (
    id: string,
    text: string,
    options: string[],
    recommendation: string,
  ) => {
    if (!draft.answers[id]) q.push({ id, text, options, recommendation });
  };
  if (kind === "resume") {
    if (
      !/history|previous|save.*analys|no.*sav|without.*sav/.test(text) &&
      !r.dataRequirements.some((d) => /resume.*analys/i.test(d.name))
    )
      ask(
        "history",
        "Should users be able to see previous resume analyses?",
        ["Yes", "No", "I'm not sure"],
        "Yes — private history helps compare revisions. This adds owner-scoped storage.",
      );
    if (!/job description|specific job|general.*role/.test(text))
      ask(
        "target",
        "What should the resume feedback be evaluated against?",
        [
          "General software roles",
          "Specific job descriptions",
          "Both",
          "I'm not sure",
        ],
        "Start with general software roles, then add job-specific comparison.",
      );
  }
  if (
    kind === "chat" &&
    !/direct|one.to.one|group|team|project chat/.test(text)
  )
    ask(
      "audience",
      "Who should be able to talk to each other?",
      ["Direct conversations", "Project/team members", "Both", "I'm not sure"],
      r.userRoles.length > 1
        ? "Start with authorized project/team members."
        : "Start with direct conversations between opted-in members.",
    );
  if (
    kind === "subscription" &&
    !/monthly|annual|yearly|one.time/.test(text) &&
    !r.payments.online
  )
    ask(
      "billing",
      "What should users pay for?",
      ["Monthly subscription", "One-time purchase", "I'm not sure"],
      "A monthly subscription fits recurring access; confirm region and provider eligibility before implementation.",
    );
  if (kind === "upload" && !/pdf|docx|image|photo|video|document/.test(text))
    ask(
      "files",
      "What will people upload?",
      ["Documents (PDF/DOCX)", "Images", "Other files", "I'm not sure"],
      "Start with a small allow-list of documents; validate content and size on the server.",
    );
  if (
    kind === "notifications" &&
    !/email|push|in.app/.test(text) &&
    !r.notifications.enabled
  )
    ask(
      "channel",
      "Where should users receive notifications?",
      ["In-app inbox", "Email", "Push notifications", "I'm not sure"],
      "Start with an in-app inbox and user preferences; add external delivery later.",
    );
  if (kind === "admin" && !r.userRoles.some((u) => /admin|owner/i.test(u.name)))
    ask(
      "admin",
      "Who may use the administration controls?",
      ["A new administrator role", "Workspace owners", "I'm not sure"],
      "Use an explicitly granted administrator role; never infer it from a hidden navigation link.",
    );
  if (
    kind === "booking" &&
    !/room|appointment|event|seat|session|consult|hotel|table/.test(text)
  )
    ask(
      "resource",
      "What are people booking?",
      ["Appointments", "Rooms", "Events", "I'm not sure"],
      "Begin with appointments and explicit availability; prevent simultaneous bookings for the same slot.",
    );
  if (
    kind === "recommendations" &&
    !r.aiRequirements.length &&
    !/based on|using.*(?:history|profile|activity|preferences)/.test(text)
  )
    ask(
      "signals",
      "Which information should recommendations use?",
      [
        "Saved activity",
        "Profile preferences",
        "Public catalogue",
        "I'm not sure",
      ],
      "Use explicitly consented preferences first; do not infer sensitive attributes.",
    );
  if (
    kind === "authentication" &&
    !r.authentication.methods.length &&
    !/google|email|github|sso|password/.test(text)
  )
    ask(
      "methods",
      "How should users sign in?",
      ["Email/password", "Google", "GitHub", "I'm not sure"],
      "Use the existing identity provider if one is selected; email/password is a conservative starting method.",
    );
  if (kind === "custom")
    ask(
      "outcome",
      "What should the user do, and what result should they receive?",
      ["I'm not sure"],
      "Keep one small user-visible action and a testable result for the first version.",
    );
  return q;
}
export function answerFeature(
  draft: FeatureDraft,
  question: FeatureQuestion,
  answer: string,
): FeatureDraft {
  return {
    ...draft,
    answers: {
      ...draft.answers,
      [question.id]: /not sure/i.test(answer)
        ? `Recommended: ${question.recommendation}`
        : answer.trim().slice(0, 1000),
    },
  };
}
export function parseFeatureDraft(value: unknown): FeatureDraft | null {
  const d = value as FeatureDraft;
  if (
    !d ||
    d.version !== 1 ||
    typeof d.id !== "string" ||
    !/^feature_[a-zA-Z0-9_-]{1,100}$/.test(d.id) ||
    typeof d.request !== "string" ||
    d.request.length > 6000 ||
    typeof d.createdAt !== "string" ||
    d.createdAt.length > 64 ||
    !Number.isFinite(Date.parse(d.createdAt)) ||
    !d.answers ||
    typeof d.answers !== "object" ||
    Array.isArray(d.answers)
  )
    return null;
  return {
    version: 1,
    id: d.id,
    request: d.request,
    createdAt: d.createdAt,
    answers: Object.fromEntries(
      Object.entries(d.answers).filter(
        ([k, v]) =>
          /^[a-z_]{1,30}$/.test(k) && typeof v === "string" && v.length <= 1000,
      ),
    ),
    tools: Object.fromEntries(
      Object.entries(d.tools || {}).filter(
        ([k, v]) =>
          ["design", "ui", "coding"].includes(k) &&
          typeof v === "string" &&
          /^[a-z0-9-]{1,60}$/.test(v),
      ),
    ),
  };
}
export function parseFeatureWorkspace(value: unknown): FeatureWorkspace {
  const v = value as FeatureWorkspace;
  const seen = new Set<string>();
  return {
    version: 1,
    records:
      v?.version === 1 && Array.isArray(v.records)
        ? v.records.slice(0, 20).flatMap((record) => {
            const draft = parseFeatureDraft(record?.draft);
            if (
              !draft ||
              seen.has(draft.id) ||
              !["draft", "approved"].includes(record.status)
            )
              return [];
            seen.add(draft.id);
            return [
              {
                version: 1 as const,
                draft,
                status: record.status,
                title: String(record.title || draft.request).slice(0, 150),
                ...(typeof record.approvedAt === "string"
                  ? { approvedAt: record.approvedAt }
                  : {}),
              },
            ];
          })
        : [],
  };
}
