import { storage } from "./browserStorage";
import type { PracticeLanguage } from "../data/academy/types";
export interface PracticeHandoff {
  mode: "filter" | "playground";
  language: PracticeLanguage;
  topic?: string;
  lessonTitle?: string;
  code?: string;
  stdin?: string;
}
export const practiceHandoffKey = (uid?: string) =>
  `devmentor_practice_handoff:${uid || "guest"}`;
export function readPracticeHandoff(uid?: string): PracticeHandoff | null {
  const key = practiceHandoffKey(uid);
  try {
    const raw = JSON.parse(
      storage.getItem(key) ||
        (new URLSearchParams(location.search).get("playground") === "1"
          ? storage.getItem(`${key}:active`)
          : null) ||
        "null",
    );
    storage.removeItem(key);
    if (raw?.mode === "playground")
      storage.setItem(`${key}:active`, JSON.stringify(raw));
    if (
      raw &&
      ["filter", "playground"].includes(raw.mode) &&
      [
        "c",
        "cpp",
        "javascript",
        "python",
        "typescript",
        "java",
        "sql",
      ].includes(raw.language)
    )
      return {
        mode: raw.mode,
        language: raw.language,
        ...(typeof raw.topic === "string"
          ? { topic: raw.topic.slice(0, 100) }
          : {}),
        ...(typeof raw.lessonTitle === "string"
          ? { lessonTitle: raw.lessonTitle.slice(0, 200) }
          : {}),
        ...(typeof raw.code === "string"
          ? { code: raw.code.slice(0, 64000) }
          : {}),
        ...(typeof raw.stdin === "string"
          ? { stdin: raw.stdin.slice(0, 16000) }
          : {}),
      };
  } catch {
    storage.removeItem(key);
  }
  return null;
}
