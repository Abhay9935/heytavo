import assert from "node:assert/strict";
import { build } from "esbuild";
import { runVerifiedAI } from "../src/utils/verifiedAI";
import { describeAIFailure } from "../src/utils/aiFailure";
import {
  checkProductionFirebase,
  productionFirebaseNames,
} from "./productionFirebaseConfig.mjs";
const state = {
  calls: [] as boolean[],
  error: null as any,
  token: "fixture-private-token-not-for-logging",
};
Object.assign(globalThis, { __VERIFICATION_FIXTURE__: state });
async function moduleFor(configured = true, sameApp = true) {
  const compiled = await build({
    entryPoints: ["src/firebase/appVerification.ts"],
    bundle: true,
    platform: "node",
    format: "esm",
    write: false,
    plugins: [
      {
        name: "isolated-verification-fixture",
        setup(builder) {
          builder.onResolve({ filter: /^\.\/config$/ }, () => ({
            path: "config",
            namespace: "fixture",
          }));
          builder.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({
            contents: `export const app={name:'fixture'};export const appCheck={app:${sameApp ? "app" : "{name:'other-app'}"}};export const isAppCheckConfigured=${configured};`,
            loader: "js",
          }));
          builder.onResolve({ filter: /^firebase\/app-check$/ }, () => ({
            path: "sdk",
            namespace: "sdk-fixture",
          }));
          builder.onLoad({ filter: /.*/, namespace: "sdk-fixture" }, () => ({
            contents: `export async function getToken(instance,force){const state=globalThis.__VERIFICATION_FIXTURE__;state.calls.push(force);if(state.error)throw state.error;return {token:state.token};}`,
            loader: "js",
          }));
        },
      },
    ],
  });
  return import(
    "data:text/javascript;base64," +
      Buffer.from(compiled.outputFiles[0].text).toString("base64")
  );
}
const realModule = await moduleFor();
assert.equal(await realModule.verifyAppForAI(false), undefined);
await realModule.verifyAppForAI(true);
assert.deepEqual(state.calls, [false, true]);
state.error = Object.assign(new Error("DO_NOT_EXPOSE_PROVIDER_OR_TOKEN"), {
  code: "appCheck/fetch-status-error",
  customData: { httpStatus: 403 },
});
await assert.rejects(
  () => realModule.verifyAppForAI(true),
  (e: any) => {
    assert.ok(!e.message.includes("DO_NOT_EXPOSE"));
    const failure = describeAIFailure(e);
    assert.equal(failure.kind, "app-check");
    assert.equal(failure.status, 403);
    assert.equal(failure.stage, "app-check-token");
    return true;
  },
);
for (const code of ["appCheck/initial-throttle", "appCheck/throttled"]) {
  state.error = Object.assign(new Error("private provider details"), {
    code,
    customData: { httpStatus: 403 },
  });
  await assert.rejects(() => realModule.verifyAppForAI(false), (error) => {
    const failure = describeAIFailure(error);
    assert.match(failure.message, /wait before retrying/);
    assert.equal(failure.tryAnotherModel, false);
    assert.equal(failure.stage, "app-check-token");
    assert.doesNotMatch(JSON.stringify(failure), /private provider details/);
    return true;
  });
}
state.error = Object.assign(new Error("private SDK payload"), {
  code: "appCheck/fetch-status-error",
  customData: { httpStatus: 401 },
});
await assert.rejects(
  () => realModule.verifyAppForAI(true),
  (e: any) => {
    assert.equal(describeAIFailure(e).status, 401);
    assert.equal(describeAIFailure(e).kind, "app-check");
    return true;
  },
);
assert.equal(
  describeAIFailure(
    Object.assign(new Error("Firebase App Check token is invalid."), {
      code: "ai/fetch-error",
      customErrorData: {
        status: 401,
        errorDetails: [{ reason: "APP_CHECK_TOKEN_INVALID" }],
      },
    }),
  ).stage,
  "ai-request",
);
state.error = null;
state.token = "";
await assert.rejects(() => realModule.verifyAppForAI(false));
state.token = "fixture-token";
for (const [configured, same] of [
  [false, true],
  [true, false],
]) {
  const module = await moduleFor(configured, same),
    before = state.calls.length;
  await assert.rejects(
    () => module.verifyAppForAI(false),
    (e: any) => e.verificationStage === "app-check-initialization",
  );
  assert.equal(state.calls.length, before);
}
const order: string[] = [];
const response = await runVerifiedAI({
  verify: async (force) => {
    order.push(`verify:${force}`);
  },
  generate: async () => {
    order.push("initialize-and-generate");
    return "real transport fixture";
  },
  forceRefresh: true,
});
assert.equal(response, "real transport fixture");
assert.deepEqual(order, ["verify:true", "initialize-and-generate"]);
let generated = 0;
await assert.rejects(() =>
  runVerifiedAI({
    verify: async () => {
      throw new Error("attestation rejected");
    },
    generate: async () => {
      generated++;
    },
  }),
);
assert.equal(generated, 0, "no AI request with a rejected/dummy token");
const abort = new AbortController();
let release!: () => void;
const pending = runVerifiedAI({
  signal: abort.signal,
  verify: () =>
    new Promise<void>((r) => {
      release = r;
    }),
  generate: async () => {
    generated++;
  },
});
await Promise.resolve();
abort.abort();
await assert.rejects(() => pending);
release();
await Promise.resolve();
assert.equal(generated, 0, "aborted verification cannot later send AI");
await assert.rejects(
  () =>
    runVerifiedAI({
      verify: () => new Promise(() => {}),
      generate: async () => {
        generated++;
      },
      timeoutMs: 5,
    }),
  (e: any) => e.code === "appCheck/token-timeout",
);
assert.equal(generated, 0);
const env = Object.fromEntries(
  productionFirebaseNames.map((name) => [name, "configured-fixture"]),
);
Object.assign(env, {
  VITE_FIREBASE_PROJECT_ID: "devblueprint-ai-abk-1022",
  VITE_FIREBASE_AUTH_DOMAIN: "devblueprint-ai-abk-1022.firebaseapp.com",
  VITE_FIREBASE_APP_ID: "1:123456:web:abc123",
  VITE_FIREBASE_MESSAGING_SENDER_ID: "123456",
});
assert.deepEqual(checkProductionFirebase(env).problems, []);
assert.ok(
  checkProductionFirebase({
    ...env,
    VITE_RECAPTCHA_ENTERPRISE_SITE_KEY: "",
  }).problems.includes("VITE_RECAPTCHA_ENTERPRISE_SITE_KEY is missing"),
);
assert.ok(
  checkProductionFirebase({
    ...env,
    VITE_FIREBASE_PROJECT_ID: "another-project",
  }).problems.length,
);
assert.ok(
  checkProductionFirebase({
    ...env,
    VITE_FIREBASE_MESSAGING_SENDER_ID: "other",
  }).problems.length,
);
assert.ok(
  !JSON.stringify(checkProductionFirebase(env)).includes("configured-fixture"),
);
assert.equal(
  describeAIFailure(
    Object.assign(new Error("Unauthenticated"), {
      code: "ai/fetch-error",
      customErrorData: { status: 401 },
    }),
  ).kind,
  "authentication",
  "an AI 401 alone is not labeled App Check",
);
delete (globalThis as any).__VERIFICATION_FIXTURE__;
console.log(
  "App verification checks passed: same app, public getToken gate, no dummy-token generation, force refresh, safe acquisition stage/status, cancellation/deadline, and deployment rejection for missing/mismatched Firebase config. Provider responses are controlled fixtures, not live attestation.",
);

for (const origin of ["http://api.example.org", "https://api.example.org/path", "https://name@api.example.org"]) {
  assert.ok(checkProductionFirebase({...env,VITE_WORKSPACE_API_ORIGIN:origin}).problems.length);
}
assert.deepEqual(checkProductionFirebase({...env,VITE_WORKSPACE_API_ORIGIN:"https://api.example.org"}).problems,[]);
