import { containsCredentialMaterial } from "../src/utils/credentialMaterial";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import {
  securityHeaders,
  hostingHeaders,
  publicHttpsOrigin,
} from "../security/headers.mjs";
import { createWindowLimiter, rateLimitScope } from "../server/rateLimit";
import {
  assertJsonObject,
  validateBlueprintInput,
  validateImage,
} from "../server/requestValidation";
import { parsePublicGitHubUrl } from "../src/utils/publicRepositoryUrl";
import { authFailure } from "../server/authFailure";
import { logServerFailure } from "../server/securityLog";
import { readLimitedText } from "../server/boundedResponse";

const config = JSON.parse(readFileSync("firebase.json", "utf8"));
assert.deepEqual(
  config.hosting.headers,
  hostingHeaders(),
  "Committed Hosting policy must match the shared security policy",
);
assert.equal(config.hosting.rewrites.at(-1).destination, "/index.html");
const required = [
  "Content-Security-Policy",
  "X-Frame-Options",
  "X-Content-Type-Options",
  "Referrer-Policy",
  "Permissions-Policy",
  "Cross-Origin-Opener-Policy",
  "Cross-Origin-Resource-Policy",
];
for (const path of [
  "/",
  "/index.html",
  "/?screen=create_project",
  "/assets/entry-fingerprint.js",
  "/assets/font-fingerprint.woff2",
  "/sandbox/runner.html",
]) {
  const headers = Object.assign(
    {},
    ...config.hosting.headers
      .filter(
        (rule: any) =>
          rule.source === "**" ||
          path.startsWith(rule.source.replace("**", "")),
      )
      .map((rule: any) =>
        Object.fromEntries(rule.headers.map((h: any) => [h.key, h.value])),
      ),
  );
  for (const key of required) assert.ok(headers[key], `${path} has ${key}`);
  const server = createServer((_req, res) => {
    for (const [key, value] of Object.entries(headers))
      res.setHeader(key, String(value));
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end("<!doctype html><title>Security response fixture</title>");
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const response = await fetch(
      `http://127.0.0.1:${(server.address() as any).port}${path}`,
    );
    for (const key of required)
      assert.equal(
        response.headers.get(key),
        headers[key],
        `${path}: actual HTTP ${key}`,
      );
    assert.equal(
      response.headers.get("cache-control")?.includes("immutable"),
      path.startsWith("/assets/"),
    );
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
}
const policy = securityHeaders()["Content-Security-Policy"];
assert.ok(!policy.includes("unsafe-eval") && !policy.includes("*"));
assert.ok(
  policy.includes("script-src-attr 'none'") &&
    policy.includes("style-src 'self'"),
);
assert.ok(
  policy.includes("font-src 'self'") &&
    !policy.includes("fonts.googleapis.com"),
);
for (const name of [
  "apis.google.com",
  "identitytoolkit.googleapis.com",
  "securetoken.googleapis.com",
  "firestore.googleapis.com",
  "firebasevertexai.googleapis.com",
  "firebaseappcheck.googleapis.com",
  "www.google.com/recaptcha/",
  "www.gstatic.com/recaptcha/",
])
  assert.ok(policy.includes(name), `Required Firebase/Google origin: ${name}`);
assert.ok(
  !("Cross-Origin-Embedder-Policy" in securityHeaders()),
  "COEP must not break Firebase popup/frames",
);
assert.throws(() => publicHttpsOrigin("https://127.0.0.1/api"), /HTTPS/);
assert.throws(
  () => publicHttpsOrigin("https://metadata.google.internal/api"),
  /HTTPS/,
);
assert.throws(
  () => publicHttpsOrigin("https://user:secret@example.com/api"),
  /HTTPS/,
);
const custom = securityHeaders({
  executionUrl: "https://runner.example.com/api/code-execution",
  authDomain: "custom.example.com",
});
assert.ok(
  custom["Content-Security-Policy"].includes("https://runner.example.com"),
);
assert.ok(
  custom["Content-Security-Policy"].includes("https://custom.example.com"),
);
assert.ok(
  securityHeaders({ nonce: "1234567890abcdef" })[
    "Content-Security-Policy"
  ].includes("'nonce-1234567890abcdef'"),
);
const sandbox = securityHeaders({ sandbox: true })["Content-Security-Policy"];
assert.ok(
  sandbox.includes("connect-src 'none'") &&
    sandbox.includes("sandbox allow-scripts"),
);
assert.ok(
  !sandbox.includes("allow-same-origin") && !sandbox.includes("unsafe-eval"),
);
assert.ok(!readFileSync("index.html", "utf8").includes("fonts.googleapis.com"));
for (const font of ["jetbrains-mono", "plus-jakarta-sans"])
  assert.ok(
    readFileSync(`src/assets/fonts/${font}-OFL.txt`, "utf8").includes(
      "SIL OPEN FONT LICENSE",
    ),
  );

const limiter = createWindowLimiter(2);
assert.equal(
  rateLimitScope("/API/PROJECT-ASSISTANT/?cache=123"),
  "/api/project-assistant",
);
assert.equal(
  rateLimitScope("/api/integrations/github/status?cache=123"),
  "integrations",
);
assert.equal(rateLimitScope("/unrecognized/arbitrary/path"), "/api/other");
limiter("a", 2, 10000);
limiter("a", 2, 10000);
assert.throws(
  () => limiter("a", 2, 10000),
  (e: any) => e.statusCode === 429,
);
limiter("b", 2, 10000);
assert.throws(
  () => limiter("c", 2, 10000),
  (e: any) => e.statusCode === 429,
);
limiter("c", 2, 80000);
for (const url of [
  "http://github.com/a/b",
  "https://github.com.evil.test/a/b",
  "https://github.com@127.0.0.1/a/b",
  "https://github.com:4430/a/b",
  "file:///etc/passwd",
  "https://169.254.169.254/a/b",
  "https://github.com/a/b/../c/d",
  "https://github.com/a/b?next=evil",
])
  assert.equal(parsePublicGitHubUrl(url), null, url);
assert.deepEqual(
  parsePublicGitHubUrl("https://github.com/Abhay9935/devmentor-ai.git"),
  { owner: "Abhay9935", repo: "devmentor-ai" },
);
for (const bad of [null, [], 1, "text"])
  assert.throws(() => assertJsonObject(bad));
let deep: any = {};
for (let i = 0; i < 40; i++) deep = { child: deep };
assert.throws(() => assertJsonObject(deep));
for (const bad of [
  { title: {} },
  { needsAI: "false" },
  { experienceLevel: "admin" },
  { targetPlatform: "shell" },
  { techStack: [] },
  { discoveryPlan: [] },
  { uiReferenceImage: "data:image/svg+xml;base64,AAAA" },
])
  assert.throws(() => validateBlueprintInput(bad));
validateBlueprintInput({
  title: "Campus notes",
  experienceLevel: "junior_coder",
  targetPlatform: "web_app",
  needsAI: true,
});
validateImage("data:image/png;base64,aGVsbG8=");
assert.equal(await readLimitedText(new Response("small"), 10), "small");
await assert.rejects(readLimitedText(new Response("too much data"), 3));

const fakeCredential = "gh" + "p_" + "x".repeat(40);
assert.ok(containsCredentialMaterial(fakeCredential));
assert.ok(
  !containsCredentialMaterial(
    JSON.stringify({
      firebaseConfig: {
        apiKey: "AI" + "za" + "x".repeat(35),
        authDomain: "public.firebaseapp.com",
      },
    }),
  ),
  "Public Firebase web config is not a private credential",
);
const previousWindow = globalThis.window;
const disk = new Map<string, string>();
const fakeStore = {
  getItem: (k: string) => disk.get(k) ?? null,
  setItem: (k: string, v: string) => disk.set(k, v),
  removeItem: (k: string) => disk.delete(k),
};
Object.assign(globalThis, {
  window: { localStorage: fakeStore, sessionStorage: fakeStore },
});
const { storage, session } = await import("../src/utils/browserStorage");
try {
  assert.equal(
    storage.setItem("security-ordinary-draft", "Normal project requirements"),
    true,
  );
  assert.equal(
    disk.get("security-ordinary-draft"),
    "Normal project requirements",
  );
  assert.equal(
    storage.setItem("security-credential-draft", fakeCredential),
    false,
  );
  assert.equal(disk.has("security-credential-draft"), false);
  assert.equal(
    storage.getItem("security-credential-draft"),
    fakeCredential,
    "Current-tab work is preserved without persisting a credential",
  );
  disk.set("security-legacy-cache", fakeCredential);
  assert.equal(storage.getItem("security-legacy-cache"), fakeCredential);
  assert.ok(
    !disk.has("security-legacy-cache"),
    "Recognized credentials in existing app caches are removed from disk",
  );
  assert.equal(
    session.setItem("security-session-credential", fakeCredential),
    false,
  );
  assert.ok(!disk.has("security-session-credential"));
} finally {
  for (const key of [
    "security-ordinary-draft",
    "security-credential-draft",
    "security-legacy-cache",
    "security-session-credential",
  ]) {
    storage.removeItem(key);
    session.removeItem(key);
  }
  if (previousWindow === undefined) delete (globalThis as any).window;
  else Object.assign(globalThis, { window: previousWindow });
}

process.env.NODE_ENV = "test";
process.env.RATE_LIMIT_BACKEND = "memory";
process.env.FIREBASE_PROJECT_ID = "demo-devmentor-security";
const { default: app } = await import("../server/index");
const { enforceRateLimit, verifyFirebaseRequest } = await import(
  "../server/security"
);
const previousMode = process.env.NODE_ENV;
process.env.NODE_ENV = "production";
try {
  let checkRevoked = false;
  const actor = await verifyFirebaseRequest(
    {
      headers: { authorization: "Bearer controlled-test-token" },
      url: "/api/security-test",
      body: { uid: "attacker" },
    } as any,
    async (_token, check) => {
      checkRevoked = check;
      return { uid: "verified-owner" } as any;
    },
  );
  assert.equal(actor?.uid, "verified-owner");
  assert.equal(
    checkRevoked,
    true,
    "Production ID verification must request revocation checks",
  );
  for (const code of [
    "auth/id-token-expired",
    "auth/id-token-revoked",
    "auth/user-disabled",
    "auth/invalid-id-token",
  ])
    await assert.rejects(
      verifyFirebaseRequest(
        { headers: { authorization: "Bearer controlled-test-token" } } as any,
        async () => {
          throw Object.assign(new Error("SDK-private-detail"), { code });
        },
      ),
      (error: any) =>
        error.statusCode === 401 &&
        !error.message.includes("SDK-private-detail"),
    );
} finally {
  process.env.NODE_ENV = previousMode;
}
const originalWarn = console.warn;
const logs: unknown[] = [];
console.warn = (...args: unknown[]) => {
  logs.push(args);
};
try {
  logServerFailure(
    "redaction-test",
    Object.assign(new Error("PRIVATE_REQUEST_SENTINEL"), {
      statusCode: 503,
      request: { authorization: "PRIVATE_HEADER_SENTINEL" },
    }),
  );
} finally {
  console.warn = originalWarn;
}
assert.equal(
  authFailure({
    code: "auth/insufficient-permission",
    message: "PRIVATE_SDK_SENTINEL",
  }).statusCode,
  503,
);
assert.equal(authFailure({ code: "auth/id-token-revoked" }).statusCode, 401);
assert.ok(
  !authFailure({
    code: "auth/internal-error",
    message: "PRIVATE_SDK_SENTINEL",
  }).message.includes("SENTINEL"),
);
assert.ok(!JSON.stringify(logs).includes("SENTINEL"));
assert.ok(JSON.stringify(logs).includes("503"));

for (let i = 0; i < 120; i++)
  enforceRateLimit({
    headers: { "x-forwarded-for": `spoof-${i}` },
    socket: { remoteAddress: "test-connection" },
  } as any);
assert.throws(
  () =>
    enforceRateLimit({
      headers: { "x-forwarded-for": "new-spoof" },
      socket: { remoteAddress: "test-connection" },
    } as any),
  (e: any) => e.statusCode === 429,
  "Forging forwarding headers cannot reset the connection budget",
);
const server = app.listen(0, "127.0.0.1");
await new Promise<void>((resolve) => server.once("listening", resolve));
const base = `http://127.0.0.1:${(server.address() as any).port}`;
try {
  for (const route of [
    "/api/generate-blueprint",
    "/api/project-assistant",
    "/api/repository-audit",
    "/api/code-execution",
    "/api/notifications/project-created",
    "/api/notifications/sync-achievements",
    "/api/internal/product-updates",
    "/api/internal/system-announcement",
    "/api/internal/notification-digest",
  ]) {
    for (const method of ["GET", "PUT", "PATCH", "DELETE"]) {
      const response = await fetch(base + route, { method });
      assert.equal(response.status, 405, route + " " + method);
      assert.equal(response.headers.get("Allow"), "POST");
      assert.ok(!response.headers.has("x-powered-by"));
      assert.equal(response.headers.get("cache-control"), "no-store");
    }
  }
  for (const token of [
    "",
    "Basic abc",
    "Bearer  abc",
    "Bearer invalid-token",
    "Bearer a.b.c",
  ]) {
    const response = await fetch(base + "/api/generate-blueprint", {
      method: "POST",
      headers: { Authorization: token, "Content-Type": "application/json" },
      body: JSON.stringify({ uid: "forged-owner", idea: "private data" }),
    });
    assert.equal(response.status, 401, token);
    const text = await response.text();
    assert.ok(!/stack|\/workspace|private_key|invalid-token/.test(text));
  }
  const denied = await fetch(base + "/api/project-assistant", {
    method: "POST",
    headers: { Origin: "https://attacker.example" },
    body: "{}",
  });
  assert.equal(denied.status, 403);
  const preflight = await fetch(base + "/api/project-assistant", {
    method: "OPTIONS",
    headers: { Origin: "https://devblueprint-ai-abk-1022.web.app" },
  });
  assert.equal(preflight.status, 204);
  assert.equal(
    preflight.headers.get("access-control-allow-origin"),
    "https://devblueprint-ai-abk-1022.web.app",
  );
  assert.ok(!preflight.headers.has("access-control-allow-credentials"));
  const internal = await fetch(base + "/api/internal/product-updates", {
    method: "POST",
    body: "{}",
  });
  assert.ok([401, 503].includes(internal.status));
} finally {
  await new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
}
console.log(
  "Security checks passed: Hosting HTTP headers/cache/SPA, strict CSP and scoped sandbox policies, local licensed fonts, dynamic service allowlists, bounded quotas/spoofed forwarding, SSRF URL rejection, body/enums/image/depth bounds, upstream response bounds, all API methods, invalid bearer rejection, protected internal routes and CORS. No production identity or data was used.",
);
