import { existsSync } from "node:fs";
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { build } from "esbuild";
import { chromium } from "playwright-core";
import { createServer } from "node:http";
import { securityHeaders } from "../security/headers.mjs";

process.env.NODE_ENV = "test";
const { default: app } = await import("../server/index");
await mkdir(".debug/security", { recursive: true });
await build({
  stdin: {
    contents: `import {runJavaScriptSampleTests} from './src/utils/browserJudge';import {SandboxPreview} from './src/components/ui/SandboxPreview';import React from 'react';import {createRoot} from 'react-dom/client';const root=createRoot(document.getElementById('preview'));window.runSample=runJavaScriptSampleTests;window.preview=(props)=>root.render(React.createElement(SandboxPreview,props));window.evalBlocked=()=>{try{(0,eval)('1+1');return false;}catch{return true;}};document.getElementById('check-eval').addEventListener('click',()=>document.getElementById('check-eval').dataset.blocked=String(window.evalBlocked()));`,
    resolveDir: process.cwd(),
    loader: "tsx",
  },
  bundle: true,
  format: "esm",
  platform: "browser",
  outfile: ".debug/security/harness.js",
  define: { "process.env.NODE_ENV": '"production"' },
});
const requests: string[] = [];
const server = createServer(async (req, res) => {
  requests.push(req.url || "");
  if (
    req.url === "/__security_harness.html" ||
    req.url === "/__security_harness.js"
  ) {
    for (const [key, value] of Object.entries(securityHeaders()))
      res.setHeader(key, value);
    res.setHeader("Cache-Control", "no-store");
    if (req.url.endsWith(".js")) {
      res.setHeader("Content-Type", "text/javascript");
      res.end(await readFile(".debug/security/harness.js"));
    } else {
      res.setHeader("Content-Type", "text/html");
      res.end(
        '<!doctype html><html><head><title>Security harness</title></head><body><button id="check-eval">Check evaluation policy</button><div id="preview"></div><script type="module" src="/__security_harness.js"></script></body></html>',
      );
    }
  } else app(req, res);
});
await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${(server.address() as any).port}`;
const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM_PATH ||
    (existsSync("/usr/bin/chromium")
      ? "/usr/bin/chromium"
      : chromium.executablePath()),
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const page = await browser.newPage();
const consoleErrors: string[] = [];
page.on("pageerror", (e) => consoleErrors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") consoleErrors.push(m.text());
});
try {
  await page.goto(base);
  await page.getByRole("heading", { level: 1 }).first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  assert.ok(
    await page.evaluate(() =>
      document.fonts.check('600 16px "Plus Jakarta Sans"'),
    ),
    "Local body font loads under CSP",
  );
  for (const width of [1920, 1440, 1366, 1280, 1024, 768, 430, 390, 360]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      `Landing fits ${width}`,
    );
  }
  assert.deepEqual(
    consoleErrors,
    [],
    "Production frontend must boot without CSP/runtime errors",
  );
  console.log(
    "Production frontend/fonts: 9 widths and no console/CSP failures.",
  );
  await page.goto(base + "/__security_harness.html");
  await page.waitForFunction(
    () => typeof (window as any).runSample === "function",
  );
  await page.getByRole("button", { name: "Check evaluation policy" }).click();
  assert.equal(
    await page.locator("#check-eval").getAttribute("data-blocked"),
    "true",
    "CSP blocks string evaluation in a real browser event, independent of DevTools evaluation privileges",
  );
  const run = async (
    source: string,
    input: unknown[] = [],
    expected: unknown = 0,
    timeout = 1200,
  ) =>
    page.evaluate(
      async ({ source, input, expected, timeout }) =>
        (window as any).runSample(
          source,
          "solution",
          [{ input, expected, label: "Security sample" }],
          timeout,
        ),
      { source, input, expected, timeout },
    );
  const sample = await run("function solution(a,b){return a+b}", [2, 3], 5);
  assert.equal(sample.passed, 1);
  const isolation = await run(
    `async function solution(){
  let origin=self.origin, storage=false, network=false;
  // Bypass the convenience own-property shims; the browser origin/CSP must enforce denial.
  for(let proto=Object.getPrototypeOf(self);proto;proto=Object.getPrototypeOf(proto)){
   const idb=Object.getOwnPropertyDescriptor(proto,'indexedDB');try{const factory=idb?.get?.call(self);if(factory)storage=await new Promise(resolve=>{try{const request=factory.open('__devmentor_isolation_probe');request.onsuccess=()=>{request.result.close();resolve(true)};request.onerror=()=>resolve(false);}catch{resolve(false)}});}catch{}
   const fetcher=Object.getOwnPropertyDescriptor(proto,'fetch');try{if(fetcher?.value){await fetcher.value.call(self,'${base}/__security_exfil');network=true;}}catch{}
  }
  return {origin,storage,network};
 }`,
    [],
    { origin: "null", storage: false, network: false },
  );
  assert.equal(isolation.passed, 1, JSON.stringify(isolation));
  assert.ok(
    !requests.some((p) => p.startsWith("/__security_exfil")),
    "Native fetch bypass cannot reach the app",
  );
  let malformed = false;
  try {
    await run(
      "self.postMessage({ok:true,results:[{error:42}]});function solution(){return 0}",
      [],
      0,
    );
  } catch {
    malformed = true;
  }
  assert.ok(
    malformed,
    "Malformed learner messages reject without hanging or crashing the page",
  );
  let timedOut = false;
  try {
    await run("function solution(){while(true){}}", [], 0, 300);
  } catch (e) {
    timedOut = /Execution stopped/.test(String(e));
  }
  assert.ok(timedOut, "Infinite loops terminate");
  assert.equal(
    await page
      .locator('iframe[title="Isolated JavaScript practice worker"]')
      .count(),
    0,
    "Worker frames are cleaned up",
  );
  let syntax = "";
  try {
    await run("function solution(){\n const x = ;\n}", [], 0);
  } catch (e) {
    syntax = String(e);
  }
  assert.ok(/main\.js:2:/.test(syntax), syntax);
  await page.evaluate(() =>
    (window as any).preview({
      html: '<button id="go">Test preview</button><p id="result">Ready</p>',
      css: "body{color:rgb(1, 2, 3)}",
      source:
        'document.querySelector("#go").onclick=()=>document.querySelector("#result").textContent="Done";',
      width: "100%",
    }),
  );
  const preview = page.frameLocator(
    'iframe[title="Local Vibe Workspace preview"]',
  );
  await preview.getByRole("button", { name: "Test preview" }).click();
  assert.equal(
    await preview.locator("#result").innerText(),
    "Done",
    "Isolated user JavaScript runs without weakening main CSP",
  );
  const previewBoundary = await preview.locator("body").evaluate(() => {
    let parentDenied = false,
      storageDenied = false;
    try {
      void parent.document.body;
    } catch {
      parentDenied = true;
    }
    try {
      void localStorage.length;
    } catch {
      storageDenied = true;
    }
    return { origin: window.origin, parentDenied, storageDenied };
  });
  assert.deepEqual(previewBoundary, {
    origin: "null",
    parentDenied: true,
    storageDenied: true,
  });
  await page.screenshot({ path: ".debug/security/isolated-preview.png" });
  const unexpected = consoleErrors.filter(
    (text: string) =>
      !text.includes("unsafe-eval") &&
      !text.includes("Evaluating a string") &&
      !text.includes("Refused to connect") &&
      !text.includes("violates the following Content Security Policy") &&
      !text.includes("Connecting to") &&
      !text.includes("Unexpected token"),
  );
  assert.deepEqual(
    unexpected,
    [],
    "Only deliberately tested CSP/syntax failures are expected",
  );
  await writeFile(
    ".debug/security/browser-results.json",
    JSON.stringify(
      {
        widths: 9,
        fonts: "local",
        dynamicEval: "blocked",
        runnerOrigin: "opaque",
        runnerNativeNetwork: "denied",
        runnerStorage: "denied",
        infiniteLoop: "terminated",
        sourceLocations: "preserved",
        preview: "interactive and isolated",
        note: "Production headers on a local build. No real Google sign-in, attestation, AI response or production write was exercised.",
      },
      null,
      2,
    ),
  );
  console.log(
    "Security browser checks passed: real production CSP/font loading, 9 widths, blocked dynamic eval, opaque-origin practice worker, native network/storage denial, timeout/cleanup, preserved source diagnostics and interactive isolated preview. No live cloud success is implied.",
  );
} finally {
  await browser.close();
  await new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
}
