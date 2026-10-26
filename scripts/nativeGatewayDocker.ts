import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
const name = `devmentor-gateway-smoke-${process.pid}`;
try {
  execFileSync(
    "docker",
    [
      "run",
      "--rm",
      "-d",
      "--name",
      name,
      "--read-only",
      "--cap-drop=ALL",
      "--security-opt=no-new-privileges:true",
      "--memory=256m",
      "--pids-limit=64",
      "--cpus=1",
      "-p",
      "127.0.0.1:3347:8080",
      "-e",
      "FIREBASE_PROJECT_ID=devblueprint-ai-abk-1022",
      "-e",
      "ALLOWED_ORIGINS=https://devblueprint-ai-abk-1022.web.app",
      "devmentor-execution-gateway:local",
    ],
    { stdio: "pipe", timeout: 10000 },
  );
  const base = "http://127.0.0.1:3347";
  let ready = false;
  for (let i = 0; i < 40; i++) {
    try {
      ready = (await fetch(`${base}/health`)).ok;
    } catch {}
    if (ready) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.ok(ready, "Gateway should start without Firebase private credentials");
  const health = await (await fetch(`${base}/health`)).json();
  assert.equal(health.service, "DevMentor execution gateway");
  assert.equal(health.runnerConfigured, false);
  const headers = {
    "Content-Type": "application/json",
    Origin: "https://devblueprint-ai-abk-1022.web.app",
  };
  const preflight = await fetch(`${base}/api/code-execution`, {
    method: "OPTIONS",
    headers,
  });
  assert.equal(preflight.status, 204);
  assert.equal(
    preflight.headers.get("access-control-allow-origin"),
    headers.Origin,
  );
  const denied = await fetch(`${base}/api/code-execution`, {
    method: "POST",
    headers: { ...headers, Origin: "https://untrusted.example" },
    body: "{}",
  });
  assert.equal(denied.status, 403);
  for (const auth of [undefined, "Bearer invalid-fixture-token"]) {
    const res = await fetch(`${base}/api/code-execution`, {
      method: "POST",
      headers: { ...headers, ...(auth ? { Authorization: auth } : {}) },
      body: JSON.stringify({
        language: "c",
        source: "int main(void){return 0;}",
        stdin: "",
        mode: "run",
      }),
    });
    assert.equal(res.status, 401);
    const body = await res.json();
    assert.ok(!JSON.stringify(body).includes("stack"));
    const integration=await fetch(`${base}/api/integrations/github/status`,{method:'POST',headers:{...headers,...(auth?{Authorization:auth}:{})},body:'{}'});
    assert.equal(integration.status,401);
    assert.ok(!JSON.stringify(await integration.json()).includes('stack'));
  }
  const invalidCallback=await fetch(`${base}/api/integrations/github/callback?state=invalid&code=invalid`,{redirect:'manual'});
  assert.equal(invalidCallback.status,400);
  execFileSync(
    "docker",
    [
      "exec",
      name,
      "node",
      "-e",
      "const f=require('node:fs'); if(process.getuid()===0||f.existsSync('/usr/bin/gcc')||f.existsSync('/usr/bin/g++'))process.exit(1);",
    ],
    { stdio: "pipe", timeout: 10000 },
  );
  console.log(
    "Production gateway image checks passed: nonroot startup without private Firebase credentials, no installed compiler, exact-origin CORS, health, and rejection of missing/invalid Firebase tokens. Live valid-token/provider execution remains unverified.",
  );
} finally {
  try {
    execFileSync("docker", ["rm", "-f", name], {
      stdio: "ignore",
      timeout: 10000,
    });
  } catch {}
}
