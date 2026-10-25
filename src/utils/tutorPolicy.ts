export type TutorIntent =
  "hint" | "topic" | "solution" | "debug" | "design" | "question";
export function inferTutorIntent(
  message: string,
  fallback: TutorIntent = "question",
): TutorIntent {
  if (
    /\b(?:do not|don['’]t|without|avoid|no)\s+(?:(?:give|giving|show|showing|provide|providing|reveal|revealing)\s+)?(?:(?:me|the|a|any)\s+)*(?:(?:full|complete)\s+)?(?:solution|answer)\b/i.test(
      message,
    )
  )
    return /teach|from basics/i.test(message) ? "topic" : "hint";
  if (
    /(?:give|show|provide|write|want)\s+(?:me\s+)?(?:the\s+)?(?:(?:full|complete)\s+)?(?:solution|answer)\b/i.test(
      message,
    )
  )
    return "solution";
  if (/\bhint\b/i.test(message)) return "hint";
  if (
    /teach|from basics|learn this topic|explain (?:loops|pointers|oop|recursion|vectors|arrays)/i.test(
      message,
    )
  )
    return "topic";
  return fallback;
}

export const tutorSessionKey = (uid: string | undefined, scope: string) =>
  `devmentor_tutor:${uid || "guest"}:${scope}`;
export function parseTutorHistory(
  raw: string | null,
): Array<{ role: "user" | "assistant"; text: string }> {
  try {
    const value = JSON.parse(raw || "[]");
    return Array.isArray(value)
      ? value
          .filter(
            (m) =>
              m &&
              ["user", "assistant"].includes(m.role) &&
              typeof m.text === "string",
          )
          .slice(-20)
          .map((m) => ({ role: m.role, text: m.text.slice(0, 18000) }))
      : [];
  } catch {
    return [];
  }
}
