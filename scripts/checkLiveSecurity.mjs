import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
const origin = "https://devblueprint-ai-abk-1022.web.app";
const evidence = [];
for (const path of ["/", "/index.html", "/?screen=create_project"]) {
  const response = await fetch(origin + path, {
    redirect: "error",
    signal: AbortSignal.timeout(20000),
  });
  assert.equal(response.status, 200);
  const headers = Object.fromEntries(
    [
      "content-security-policy",
      "x-frame-options",
      "x-content-type-options",
      "referrer-policy",
      "permissions-policy",
      "cross-origin-opener-policy",
      "cross-origin-resource-policy",
      "cache-control",
    ].map((k) => [k, response.headers.get(k)]),
  );
  assert.equal(headers["x-frame-options"], "DENY");
  assert.equal(headers["x-content-type-options"], "nosniff");
  assert.equal(headers["referrer-policy"], "strict-origin-when-cross-origin");
  assert.ok(headers["permissions-policy"]?.includes("camera=()"));
  assert.equal(
    headers["cross-origin-opener-policy"],
    "same-origin-allow-popups",
  );
  assert.equal(headers["cross-origin-resource-policy"], "same-origin");
  const policy = headers["content-security-policy"] || "";
  for (const directive of [
    "default-src 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "font-src 'self'",
    "form-action 'self'",
  ])
    assert.ok(policy.includes(directive), directive);
  assert.ok(!policy.includes("unsafe-eval") && !policy.includes("*"));
  assert.ok(headers["cache-control"]?.includes("no-store"));
  const html = await response.text();
  assert.ok(!html.includes("fonts.googleapis.com"));
  evidence.push({ path, status: response.status, headers });
}
await mkdir(".debug/security", { recursive: true });
await writeFile(
  ".debug/security/live-headers.json",
  JSON.stringify(
    { checkedAt: new Date().toISOString(), origin, evidence },
    null,
    2,
  ),
);
console.log(
  "Permanent deployment: required security headers, CSP, no-store HTML and local-font HTML verified. No authenticated operation was performed.",
);
