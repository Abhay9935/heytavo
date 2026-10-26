import type {
  PracticeProgressRecord,
  PracticeSubmissionRecord,
} from "../firebase/academyService";
/** Preserve legacy solved progress while counting authoritative acceptances in
 * each language independently. Visible sample passes never count as solutions. */
export function solvedProblemIdsForLanguage(
  records: PracticeProgressRecord[],
  submissions: PracticeSubmissionRecord[],
  language: string,
): Set<string> {
  return new Set([
    ...records
      .filter(
        (r) =>
          r.status === "solved" &&
          (Array.isArray(r.solvedLanguages)
            ? r.solvedLanguages.includes(language)
            : r.language === language),
      )
      .map((r) => r.problemId),
    ...submissions
      .filter((s) => s.status === "Accepted" && s.language === language)
      .map((s) => s.problemId),
  ]);
}

export function nextNativePracticeProgress(
  current: Partial<PracticeProgressRecord> | undefined,
  problemId: string,
  language: "c" | "cpp",
  accepted: boolean,
  now = new Date().toISOString(),
): PracticeProgressRecord {
  const languages = Array.isArray(current?.solvedLanguages)
    ? current.solvedLanguages.filter((l) => typeof l === "string").slice(0, 7)
    : current?.status === "solved" && current.language
      ? [current.language]
      : [];
  if (accepted) languages.push(language);
  return {
    problemId,
    status: accepted || current?.status === "solved" ? "solved" : "attempted",
    bookmarked: Boolean(current?.bookmarked),
    attempts:
      (Number.isInteger(current?.attempts) && current!.attempts! >= 0
        ? Math.min(current!.attempts!, 1000000)
        : 0) + 1,
    language,
    solvedLanguages: [...new Set(languages)],
    lastOpenedAt: now,
    ...(current?.solvedAt
      ? { solvedAt: current.solvedAt }
      : accepted
        ? { solvedAt: now }
        : {}),
  };
}
