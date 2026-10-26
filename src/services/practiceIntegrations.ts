import type { User } from "firebase/auth";
import { executionEndpoint, editorLanguages } from "../utils/nativeEditor";
import type { PracticeLanguage } from "../data/academy/types";
export interface GitHubRepository {
  fullName: string;
  defaultBranch: string;
  private: boolean;
}
export interface GitHubTarget {
  repository: string;
  branch: string;
  path: string;
  message: string;
}
export interface GitHubConnection {
  configured: boolean;
  connected: boolean;
  login?: string;
}
export * from "../utils/competitivePlatforms";
export class IntegrationError extends Error {
  constructor(
    message: string,
    public status: number,
    public reason?: string,
  ) {
    super(message);
  }
}
function validResponse(action: string, data: any) {
  const str = (v: unknown) => typeof v === "string" && v.length < 1000;
  const githubUrl = (v: unknown) => {
    try {
      const u = new URL(String(v));
      return u.origin === "https://github.com" && !u.username && !u.password;
    } catch {
      return false;
    }
  };
  const cfUrl = (v: unknown) => {
    try {
      return new URL(String(v)).origin === "https://codeforces.com";
    } catch {
      return false;
    }
  };
  if (!data || typeof data !== "object" || Array.isArray(data)) return false;
  switch (action) {
    case "github/status":
      return (
        typeof data.configured === "boolean" &&
        typeof data.connected === "boolean" &&
        (!data.connected || str(data.login))
      );
    case "github/connect":
      return (
        githubUrl(data.url) &&
        new URL(data.url).pathname === "/login/oauth/authorize"
      );
    case "github/disconnect":
      return data.connected === false;
    case "github/repositories":
      return (
        Array.isArray(data.repositories) &&
        data.repositories.length <= 1000 &&
        data.repositories.every(
          (r: any) =>
            r &&
            str(r.fullName) &&
            str(r.defaultBranch) &&
            typeof r.private === "boolean",
        )
      );
    case "github/branches":
      return (
        Array.isArray(data.branches) &&
        data.branches.length <= 500 &&
        data.branches.every(str)
      );
    case "github/preview":
      return (
        data.sha === null ||
        (typeof data.sha === "string" && /^[\w-]{1,100}$/.test(data.sha))
      );
    case "github/push":
      return (
        str(data.path) &&
        str(data.branch) &&
        githubUrl(data.fileUrl) &&
        (!data.prUrl || githubUrl(data.prUrl))
      );
    case "codeforces/profile":
      return (
        str(data.handle) &&
        str(data.rank) &&
        (data.rating === null || Number.isFinite(data.rating)) &&
        cfUrl(data.url)
      );
    case "codeforces/problem":
      return (
        str(data.name) &&
        data.mapping?.platform === "codeforces" &&
        Number.isInteger(data.mapping.contestId) &&
        str(data.mapping.problemIndex) &&
        cfUrl(data.url)
      );
    case "codeforces/submissions":
      return (
        data.supportsSubmission === false &&
        Array.isArray(data.submissions) &&
        data.submissions.length <= 100 &&
        data.submissions.every(
          (s: any) =>
            s &&
            Number.isInteger(s.id) &&
            Number.isInteger(s.contestId) &&
            str(s.problemIndex) &&
            Number.isFinite(s.creationTimeSeconds) &&
            str(s.programmingLanguage) &&
            str(s.verdict) &&
            Number.isFinite(s.timeConsumedMillis) &&
            Number.isFinite(s.memoryConsumedBytes) &&
            cfUrl(s.url),
        )
      );
    default:
      return false;
  }
}
export async function integrationRequest<T>(
  user: User | null,
  action: string,
  payload: unknown = {},
): Promise<T> {
  if (!user)
    throw new Error("Sign in before connecting a practice integration.");
  const execution = executionEndpoint(import.meta.env?.VITE_CODE_EXECUTION_URL);
  const base = execution.replace(/\/api\/code-execution$/, "");
  const response = await fetch(`${base}/api/integrations/${action}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${await user.getIdToken()}`,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(30000),
  });
  if (!response.headers.get("content-type")?.includes("application/json"))
    throw new IntegrationError(
      "The integrations backend is not connected to this deployment. Your source is preserved. See the practice integrations setup guide.",
      503,
    );
  const reader = response.body?.getReader();
  if (!reader) throw new Error("The integration returned no data.");
  let text = "",
    bytes = 0;
  const decoder = new TextDecoder();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 1000000)
        throw new Error("The integration returned too much data.");
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
  } finally {
    await reader.cancel();
  }
  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("The integration returned an invalid response.");
  }
  if (!response.ok)
    throw new IntegrationError(
      typeof data?.error === "string"
        ? data.error
        : "The integration request failed.",
      response.status,
      typeof data?.reason === "string" ? data.reason : undefined,
    );
  if (!validResponse(action, data))
    throw new IntegrationError(
      "The integration returned an invalid response. Your source is preserved.",
      502,
    );
  return data as T;
}
export const solutionPath = (slug: string, language: PracticeLanguage) =>
  `solutions/devmentor/${slug.replace(/[^a-zA-Z0-9-]/g, "-").slice(0, 100)}${editorLanguages.find((l) => l.id === language)?.extension || ".txt"}`;
