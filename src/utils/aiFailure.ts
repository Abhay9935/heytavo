/** Map SDK failures to actionable, safe diagnostics. Never render/log raw SDK
 * messages: they can contain request URLs, keys, prompts or provider payloads. */
export type AIFailureKind =
  | "setup"
  | "app-check"
  | "api-key"
  | "billing"
  | "quota"
  | "permission"
  | "authentication"
  | "model"
  | "timeout"
  | "network"
  | "response"
  | "input"
  | "unknown";
export interface AIFailure {
  kind: AIFailureKind;
  message: string;
  diagnostic: string;
  status?: number;
  setupPage?: "ailogic" | "appcheck" | "settings/general";
  tryAnotherModel: boolean;
  stage?: "app-check-initialization" | "app-check-token" | "ai-request";
}
const knownCodes = new Set([
  "error",
  "request-error",
  "response-error",
  "fetch-error",
  "api-not-enabled",
  "no-api-key",
  "no-app-id",
  "no-model",
  "no-project-id",
  "parse-failed",
  "invalid-content",
  "invalid-schema",
  "unsupported",
  "configuration-missing",
  "fetch-network-error",
  "fetch-status-error",
  "recaptcha-error",
  "initial-throttle",
  "throttled",
  "token-unavailable",
  "token-timeout",
]);
const messages: Record<AIFailureKind, string> = {
  setup:
    "Firebase AI Logic setup is incomplete or its API is disabled. The project owner needs to complete AI Logic setup in Firebase Console before tutoring can answer.",
  "app-check":
    "Firebase App Check could not verify this website. Reload and retry. If this continues, the project owner should check the web app registration, reCAPTCHA site key and allowed domains in App Check.",
  "api-key":
    "Firebase rejected the browser API key or its website/API restrictions. The project owner should check the existing Firebase key’s restrictions for this site and Firebase AI Logic.",
  billing:
    "The AI provider rejected the project’s billing configuration. The project owner needs to review the provider setup in Firebase AI Logic.",
  quota:
    "The AI request limit or quota has been reached. Wait before retrying; the project owner can review quota and usage in Firebase AI Logic.",
  permission:
    "Firebase denied this AI request. The project owner should review AI Logic access, API restrictions and App Check configuration.",
  authentication:
    "Firebase rejected authentication for this AI request. Sign out, sign in again, and retry. If it continues, the project owner should review AI Logic access.",
  model:
    "The configured AI models are unavailable to this Firebase project. The project owner should check supported model access in Firebase AI Logic.",
  timeout:
    "The AI request timed out. Retry when the connection is stable, or ask a shorter question.",
  network:
    "HeyTavo couldn’t connect to Firebase AI Logic. Check your connection and whether browser extensions or network filters block Google AI services, then retry.",
  response:
    "The AI provider returned no usable answer. Try rephrasing the question or requesting a smaller response.",
  input:
    "This tutoring request is too large or invalid. Shorten the question, code or diagnostic text and retry.",
  unknown:
    "The AI request failed for an unrecognized reason. Retry, or share the support code below with the project owner.",
};
export function describeAIFailure(error: unknown): AIFailure {
  const e =
    error && typeof error === "object" ? (error as Record<string, any>) : {};
  const code =
    typeof e.code === "string"
      ? e.code.replace(/^(?:ai|vertexai|appCheck)\//, "")
      : "";
  const data = e.customErrorData || e.customData || {};
  const message =
    typeof e.message === "string" ? e.message.slice(0, 20000) : "";
  const details = Array.isArray(data.errorDetails)
    ? data.errorDetails.slice(0, 20)
    : [];
  const reasons = details
    .map((d: any) => (typeof d?.reason === "string" ? d.reason : ""))
    .join(" ");
  const text = `${code} ${message} ${reasons}`;
  const parsedStatus =
    data.status ??
    (Number(data.httpStatus) || undefined) ??
    e.status ??
    Number(message.match(/\[(\d{3})\s/)?.[1]);
  const status =
    Number.isInteger(parsedStatus) && parsedStatus >= 100 && parsedStatus <= 599
      ? parsedStatus
      : undefined;
  let kind: AIFailureKind = "unknown";
  if (typeof e.code === "string" && e.code.startsWith("appCheck/"))
    kind = "app-check";
  else if (
    /api-not-enabled|SERVICE_DISABLED|configuration-missing|no-api-key|no-app-id|no-project-id|Firebase is not configured/i.test(
      text,
    )
  )
    kind = "setup";
  else if (/app[ _-]?check|attestation|recaptcha/i.test(text))
    kind = "app-check";
  else if (
    /API_KEY_|API key (?:not valid|invalid|expired)|(?:invalid|expired) API key|HTTP_REFERRER_BLOCKED|refer(?:er|rer).*blocked/i.test(
      text,
    )
  )
    kind = "api-key";
  else if (
    /BILLING_DISABLED|billing (?:account|configuration|not enabled|disabled)/i.test(
      text,
    )
  )
    kind = "billing";
  else if (status === 429 || /RESOURCE_EXHAUSTED|quota|rate.limit/i.test(text))
    kind = "quota";
  else if (
    status === 401 ||
    /unauthenticated|auth\/user-token-expired/i.test(text)
  )
    kind = "authentication";
  else if (status === 403 || /PERMISSION_DENIED|permission.denied/i.test(text))
    kind = "permission";
  else if (
    status === 404 ||
    /no-model|model.*(?:not found|not supported|unavailable)|NOT_FOUND/i.test(
      text,
    )
  )
    kind = "model";
  else if (
    e.name === "AbortError" ||
    status === 408 ||
    status === 504 ||
    /timed?\s*out|timeout/i.test(text)
  )
    kind = "timeout";
  else if (
    (status && status >= 500) ||
    /network|failed to fetch|fetch failed|offline|temporarily unavailable/i.test(
      text,
    )
  )
    kind = "network";
  else if (
    status === 400 ||
    /context is too large|between 1 and 4,000|exceeds.*limit/i.test(text)
  )
    kind = "input";
  else if (
    /response-error|parse-failed|invalid-content|empty response|no usable|SAFETY|blocked.*content/i.test(
      text,
    )
  )
    kind = "response";
  const safeCode = knownCodes.has(code) ? code : "unclassified";
  const setupPage =
    kind === "app-check"
      ? "appcheck"
      : kind === "api-key"
        ? "settings/general"
        : ["setup", "billing", "quota", "permission", "model"].includes(kind)
          ? "ailogic"
          : undefined;
  return {
    kind,
    message:
      kind === "app-check" && status === 403 && e.verificationStage === "app-check-token"
        ? "Firebase App Check rejected this browser. Allow reCAPTCHA in your browser and wait before retrying. If this persists, the project owner should check the App Check registration and allowed domains."
        : messages[kind],
    diagnostic: `AI_${kind.toUpperCase().replaceAll("-", "_")} · ${safeCode}${status ? ` · HTTP ${status}` : ""}`,
    ...(status ? { status } : {}),
    ...(setupPage ? { setupPage } : {}),
    tryAnotherModel: [
      "model",
      "network",
      "timeout",
      "response",
      "unknown",
    ].includes(kind),
    ...(["app-check-initialization", "app-check-token"].includes(
      e.verificationStage,
    )
      ? {
          stage: e.verificationStage as
            "app-check-initialization" | "app-check-token",
        }
      : typeof e.code === "string" && e.code.startsWith("ai/")
        ? { stage: "ai-request" as const }
        : {}),
  };
}
export function aiSetupUrl(
  failure: AIFailure,
  projectId: string,
): string | undefined {
  if (!failure.setupPage) return undefined;
  return /^[a-z0-9-]{1,63}$/.test(projectId)
    ? `https://console.firebase.google.com/project/${projectId}/${failure.setupPage}`
    : "https://console.firebase.google.com/";
}
