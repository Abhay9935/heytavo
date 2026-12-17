import { isIntakePlan } from "./projectIntake";
import { session, storage } from "../../utils/browserStorage";
import {
  newDiscovery,
  type DiscoveryDraft,
  type QuestionId,
} from "./discoveryEngine";

export const guestDraftKey = "devmentor_discovery:guest:v1";
export const handoffKey = "devmentor_discovery:sign-in-handoff";
export const draftKey = (uid?: string, projectId?: string) =>
  uid ? `devmentor_discovery:${uid}:v1${projectId ? `:${projectId}` : ""}` : guestDraftKey;
const validId = /^proj_[a-f0-9-]{36}$/i;

export function parseDiscovery(raw: string | null): DiscoveryDraft | null {
  try {
    const value = JSON.parse(raw || "null");
    if (
      value?.version !== 1 ||
      typeof value.id !== "string" ||
      !validId.test(value.id) ||
      !value.answers ||
      typeof value.answers !== "object" ||
      Array.isArray(value.answers)
    )
      return null;
    const base = newDiscovery();
    const ids: QuestionId[] = [
      "idea",
      "goal",
      "users",
      "features",
      "workflow",
      "platform",
      "accounts",
      "ai",
      "data",
      "realtime",
      "payments",
      "security",
      "experience",
      "deployment",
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
    ];
    const answers = Object.fromEntries(
      Object.entries(value.answers)
        .filter(
          ([id, answer]) =>
            ids.includes(id as QuestionId) && typeof answer === "string",
        )
        .map(([id, answer]) => [id, (answer as string).slice(0, 4000)]),
    );
    const details = { ...base.details };
    for (const key of Object.keys(details) as Array<keyof typeof details>) {
      if (key !== "techStack" && typeof value.details?.[key] === "string")
        details[key] = value.details[key].slice(
          0,
          key === "title" ? 120 : 4000,
        );
    }
    if (
      [
        "react_vite_tailwind",
        "nextjs_supabase",
        "mern_stack",
        "python_fastapi_react",
      ].includes(value.details?.techStack)
    )
      details.techStack = value.details.techStack;
    return {
      version: 1,
      id: value.id,
      intake: isIntakePlan(value.intake) ? value.intake : undefined,
      answers,
      skipped: Array.isArray(value.skipped)
        ? value.skipped.filter((id: unknown) => ids.includes(id as QuestionId))
        : [],
      details,
      knownSkill: ["beginner", "intermediate", "advanced"].includes(
        value.knownSkill,
      )
        ? value.knownSkill
        : undefined,
      selections:
        value.selections &&
        typeof value.selections === "object" &&
        !Array.isArray(value.selections)
          ? Object.fromEntries(
              Object.entries(value.selections).filter(
                ([, v]) => typeof v === "string" && /^[a-z0-9-]+$/.test(v),
              ),
            )
          : {},
      acceptedRecommendations:
        value.acceptedRecommendations &&
        typeof value.acceptedRecommendations === "object"
          ? Object.fromEntries(
              Object.entries(value.acceptedRecommendations).filter(
                (entry): entry is [string, boolean] =>
                  typeof entry[1] === "boolean",
              ),
            )
          : {},
    };
  } catch {
    return null;
  }
}
export function loadDiscovery(uid?: string, projectId?: string): DiscoveryDraft {
  if (uid && !projectId && session.getItem(handoffKey) === "1") {
    const guest = parseDiscovery(session.getItem(guestDraftKey));
    if (guest) return guest;
  }
  const restored = parseDiscovery(
    (uid ? storage : session).getItem(draftKey(uid, projectId)),
  );
  if (restored) return restored;
  const draft = newDiscovery();
  const skill = (uid ? storage : session).getItem(
    `devmentor_discovery_skill:${uid || "guest"}`,
  );
  if (skill === "beginner" || skill === "intermediate" || skill === "advanced")
    draft.knownSkill = skill;
  return draft;
}
export function saveDiscovery(draft: DiscoveryDraft, uid?: string, projectId?: string): boolean {
  if (draft.answers.experience) {
    const text = draft.answers.experience;
    const skill = /advanced|expert/i.test(text)
      ? "advanced"
      : /intermediate/i.test(text)
        ? "intermediate"
        : /beginner|learning/i.test(text)
          ? "beginner"
          : null;
    if (skill)
      (uid ? storage : session).setItem(
        `devmentor_discovery_skill:${uid || "guest"}`,
        skill,
      );
  }
  return (uid ? storage : session).setItem(
    draftKey(uid, projectId),
    JSON.stringify(draft),
  );
}
export function clearDiscovery(uid?: string, projectId?: string) {
  (uid ? storage : session).removeItem(draftKey(uid, projectId));
}

// Keep the legacy active slot for reload and sign-in. Park each draft together
// with its unsent reply before explicitly opening another project.
const shelfPrefix = (uid?: string) => draftKey(uid) + ':parked:';
export function parkedDrafts(uid?: string) {
  const store = uid ? storage : session;
  return store.keys().filter(key => key.startsWith(shelfPrefix(uid))).flatMap(key => {
    try {
      const value = JSON.parse(store.getItem(key) || 'null');
      const draft = parseDiscovery(JSON.stringify(value?.draft));
      return draft && key === shelfPrefix(uid) + draft.id && typeof value.reply === 'string'
        ? [{draft, reply: value.reply}] : [];
    } catch { return []; }
  });
}

export function parkDiscovery(uid?: string) {
  const store = uid ? storage : session;
  const key = draftKey(uid);
  const raw = store.getItem(key);
  if (!raw) return true;
  const draft = parseDiscovery(raw);
  if (!draft) return false;
  const reply = store.getItem(key + ':reply') || '';
  if ((draft.intake || draft.answers.idea || reply || draft.details.title) &&
      !store.setItem(shelfPrefix(uid) + draft.id, JSON.stringify({draft, reply}))) return false;
  store.removeItem(key);
  store.removeItem(key + ':reply');
  return true;
}

export function forgetParked(id: string, uid?: string) {
  (uid ? storage : session).removeItem(shelfPrefix(uid) + id);
}
