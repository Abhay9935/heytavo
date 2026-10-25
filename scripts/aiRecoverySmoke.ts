import assert from "node:assert/strict";
import { describeAIFailure, aiSetupUrl } from "../src/utils/aiFailure";
import { runAIModels } from "../src/firebase/aiModelRunner";
import { prepareTutorTurn, inferTutorIntent } from "../src/utils/tutorPolicy";
const sdkError = (status: number, reason = "", code = "ai/fetch-error") =>
  Object.assign(new Error("Provider rejected this request"), {
    code,
    customErrorData: { status, errorDetails: [{ reason }] },
  });
for (const [error, expected] of [
  [sdkError(403, "SERVICE_DISABLED", "ai/api-not-enabled"), "setup"],
  [sdkError(403, "APP_CHECK_TOKEN_INVALID"), "app-check"],
  [sdkError(403, "API_KEY_SERVICE_BLOCKED"), "api-key"],
  [sdkError(403, "BILLING_DISABLED"), "billing"],
  [sdkError(429, "RESOURCE_EXHAUSTED"), "quota"],
  [sdkError(401), "authentication"],
  [sdkError(403), "permission"],
  [sdkError(404), "model"],
  [new DOMException("Aborted", "AbortError"), "timeout"],
  [new TypeError("Failed to fetch"), "network"],
  [
    Object.assign(new Error("Content blocked by SAFETY"), {
      code: "ai/response-error",
    }),
    "response",
  ],
  [new Error("Tutor context is too large."), "input"],
  [new Error("Unexpected provider error"), "unknown"],
] as const)
  assert.equal(describeAIFailure(error).kind, expected);
const privateText = "DO_NOT_RENDER_SAMPLE_PROVIDER_PAYLOAD";
const safe = describeAIFailure(
  Object.assign(
    new Error(`Error requesting https://provider.invalid?key=${privateText}`),
    {
      code: privateText,
      customErrorData: { status: 403, errorDetails: [{ reason: privateText }] },
    },
  ),
);
assert.ok(!JSON.stringify(safe).includes(privateText));
assert.equal(safe.diagnostic, "AI_PERMISSION · unclassified · HTTP 403");
assert.match(
  aiSetupUrl(
    describeAIFailure(sdkError(403, "SERVICE_DISABLED")),
    "devblueprint-ai-abk-1022",
  )!,
  /\/devblueprint-ai-abk-1022\/ailogic$/,
);
assert.equal(
  aiSetupUrl(safe, "../../untrusted?key=sample"),
  "https://console.firebase.google.com/",
);
assert.equal(
  aiSetupUrl(describeAIFailure(new TypeError("Failed to fetch")), "project"),
  undefined,
);
for (const error of [
  sdkError(403, "SERVICE_DISABLED", "ai/api-not-enabled"),
  sdkError(403, "APP_CHECK_TOKEN_INVALID"),
  sdkError(429),
  sdkError(401),
]) {
  const attempted: string[] = [];
  await assert.rejects(
    () =>
      runAIModels(["primary", "fallback"], async (model) => {
        attempted.push(model);
        throw error;
      }),
    (e) => e === error,
  );
  assert.deepEqual(
    attempted,
    ["primary"],
    "Changing models must not hide a project-wide setup/access failure",
  );
}
for (const firstError of [sdkError(404), sdkError(503)]) {
  const attempted: string[] = [];
  const result = await runAIModels(["primary", "fallback"], async (model) => {
    attempted.push(model);
    if (model === "primary") throw firstError;
    return "actual transport response";
  });
  assert.equal(result, "actual transport response");
  assert.deepEqual(attempted, ["primary", "fallback"]);
}
const aborted = new AbortController();
aborted.abort();
let calls = 0;
await assert.rejects(() =>
  runAIModels(
    ["primary"],
    async () => {
      calls++;
      return "unused";
    },
    aborted.signal,
  ),
);
assert.equal(calls, 0);
const during = new AbortController();
await assert.rejects(() =>
  runAIModels(
    ["primary", "fallback"],
    async () => {
      calls++;
      during.abort();
      throw new Error("aborted");
    },
    during.signal,
  ),
);
assert.equal(calls, 1);
let duplicateCalls = 0;
await assert.rejects(() =>
  runAIModels(["same", "same"], async () => {
    duplicateCalls++;
    throw sdkError(404);
  }),
);
assert.equal(duplicateCalls, 1);
const pending = [
  { role: "assistant" as const, text: "What are you working on?" },
  { role: "user" as const, text: "Give only a hint." },
];
const retry = prepareTutorTurn(pending, "Give only a hint.");
assert.equal(retry.next.length, 2);
assert.equal(retry.history.length, 1);
assert.deepEqual(pending.length, 2);
assert.equal(
  prepareTutorTurn(
    [...pending, { role: "assistant", text: "Start with a loop." }],
    "Give only a hint.",
  ).next.length,
  4,
);
assert.equal(prepareTutorTurn(pending, "Explain arrays.").history.length, 2);
assert.equal(
  inferTutorIntent(
    "I explicitly request the full solution: approach, code and complexity.",
  ),
  "solution",
);
assert.equal(
  inferTutorIntent("Do not request the full solution; just a hint"),
  "hint",
);
console.log(
  "AI recovery checks passed: real SDK error shapes, safe diagnostics, terminal setup/access/quota failures, model fallback, cancellation, retry history and explicit hint/solution intent. No live provider success is implied.",
);
