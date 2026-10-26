import type { PracticeLanguage } from "../data/academy/types";
export interface CodeforcesMapping {
  platform: "codeforces";
  contestId: number;
  problemIndex: string;
}
export interface CompetitiveProblem {
  mapping: CodeforcesMapping;
  name: string;
  url: string;
  contestName?: string;
  rating?: number;
}
export interface CompetitiveSubmission {
  id: number;
  contestId: number;
  problemIndex: string;
  creationTimeSeconds: number;
  programmingLanguage: string;
  verdict: string;
  timeConsumedMillis: number;
  memoryConsumedBytes: number;
  url: string;
}
export interface CompetitivePlatformAdapter {
  supportsSubmission: false;
  getProblem: (mapping: CodeforcesMapping) => Promise<CompetitiveProblem>;
  getSubmissions: (handle: string) => Promise<CompetitiveSubmission[]>;
  submitSolution?: never;
}
export const codeforcesLanguage = (
  language: PracticeLanguage,
): { label: string; matches: (name: string) => boolean } | undefined => {
  const labels: Partial<Record<PracticeLanguage, string>> = {
    c: "GNU C (for example GNU C17)",
    cpp: "GNU C++ (for example GNU C++17)",
    java: "Java",
    python: "Python 3 or PyPy 3",
    javascript: "JavaScript (Node.js)",
  };
  if (!labels[language]) return;
  const patterns: Partial<Record<PracticeLanguage, RegExp>> = {
    c: /^(?:GNU\s+)?C(?:\d|\s|$)(?!\+)/i,
    cpp: /C\+\+/i,
    java: /Java/i,
    python: /Python\s*3|PyPy\s*3/i,
    javascript: /JavaScript|Node\.js/i,
  };
  return {
    label: labels[language]!,
    matches: (name) => patterns[language]!.test(name),
  };
};
export function codeforcesLinks(mapping: CodeforcesMapping) {
  if (
    !Number.isInteger(mapping.contestId) ||
    mapping.contestId < 1 ||
    mapping.contestId > 999999 ||
    !/^[A-Z][0-9]?$/.test(mapping.problemIndex)
  )
    throw new Error(
      "Enter a valid contest ID and problem index (for example 4 and A).",
    );
  return {
    problem: `https://codeforces.com/contest/${mapping.contestId}/problem/${mapping.problemIndex}`,
    submit: `https://codeforces.com/contest/${mapping.contestId}/submit?problemIndex=${encodeURIComponent(mapping.problemIndex)}`,
  };
}
export function matchCodeforcesSubmissions(
  submissions: CompetitiveSubmission[],
  mapping: CodeforcesMapping,
  language: PracticeLanguage,
  after: number,
) {
  const family = codeforcesLanguage(language);
  return submissions.filter(
    (s) =>
      s.contestId === mapping.contestId &&
      s.problemIndex === mapping.problemIndex &&
      s.creationTimeSeconds >= after &&
      s.creationTimeSeconds <= Date.now() / 1000 + 60 &&
      family?.matches(s.programmingLanguage),
  );
}
