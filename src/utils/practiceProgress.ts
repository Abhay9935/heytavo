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
      .filter((r) => r.status === "solved" && r.language === language)
      .map((r) => r.problemId),
    ...submissions
      .filter((s) => s.status === "Accepted" && s.language === language)
      .map((s) => s.problemId),
  ]);
}
