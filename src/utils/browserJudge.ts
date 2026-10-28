import { runIsolatedPracticeWorker } from "./isolatedSandbox";
import type { PracticeTestCase } from "../data/academy/types";

export interface BrowserJudgeCaseResult {
  label: string;
  passed: boolean;
  input: unknown[];
  expected: unknown;
  actual?: unknown;
  error?: string;
  runtimeMs: number;
}

export interface BrowserJudgeResult {
  passed: number;
  total: number;
  runtimeMs: number;
  cases: BrowserJudgeCaseResult[];
}

export function runJavaScriptSampleTests(
  sourceCode: string,
  entryFunction: string,
  tests: PracticeTestCase[],
  timeoutMs = 1200,
): Promise<BrowserJudgeResult> {
  return new Promise((resolve, reject) => {
    if (
      !/^[A-Za-z_$][A-Za-z0-9_$]{0,100}$/.test(entryFunction) ||
      sourceCode.length > 100000 ||
      tests.length > 100
    ) {
      reject(
        new Error("Invalid practice source, function name or sample count."),
      );
      return;
    }
    timeoutMs = Math.max(100, Math.min(5000, timeoutMs));
    // This is a browser-only convenience runner for the signed-in user's own sample code.
    // It is intentionally NOT used for trusted hidden-test verdicts. A production-grade
    // hostile-code judge still requires a separate isolated execution service.
    const workerSource = `
      self.fetch = () => Promise.reject(new Error('Network access is disabled in the practice runner.'));
      self.XMLHttpRequest = undefined;
      self.WebSocket = undefined;
      self.EventSource = undefined;
      self.importScripts = () => { throw new Error('importScripts is disabled in the practice runner.'); };
      try { Object.defineProperty(self, 'indexedDB', { value: undefined }); } catch {}
      try { Object.defineProperty(self, 'caches', { value: undefined }); } catch {}
      try { Object.defineProperty(self, 'BroadcastChannel', { value: undefined }); } catch {}

      // DEVMENTOR_USER_SOURCE
${sourceCode}

      const __entry = typeof ${entryFunction} === 'function' ? ${entryFunction} : undefined;
      const __equal = (a,b) => JSON.stringify(a) === JSON.stringify(b);
      self.onmessage = async (event) => {
        const tests = event.data.tests;
        const startedAll = performance.now();
        try {
          if (typeof __entry !== 'function') throw new Error('Expected a function named ${entryFunction}.');
          const results = [];
          for (let i = 0; i < tests.length; i += 1) {
            const test = tests[i];
            const started = performance.now();
            try {
              const actual = await __entry(...test.input);
              results.push({ label:test.label || 'Sample ' + (i+1), passed:__equal(actual,test.expected), input:test.input, expected:test.expected, actual, runtimeMs:performance.now()-started });
            } catch (error) {
              results.push({ label:test.label || 'Sample ' + (i+1), passed:false, input:test.input, expected:test.expected, error:error instanceof Error ? (error.stack || error.message) : String(error), runtimeMs:performance.now()-started });
            }
          }
          self.postMessage({ ok:true, results, runtimeMs:performance.now()-startedAll });
        } catch (error) {
          self.postMessage({ ok:false, error:error instanceof Error ? (error.stack || error.message) : String(error), runtimeMs:performance.now()-startedAll });
        }
      };
    `;
    const marker = "// DEVMENTOR_USER_SOURCE\n";
    const sourceOffset =
      workerSource
        .slice(0, workerSource.indexOf(marker) + marker.length)
        .split("\n").length - 1;
    function normalizeError(text: string) {
      const first = text.split("\n")[0];
      const frames = [...text.matchAll(/blob:[^\s)]+?:(\d+):(\d+)/g)]
        .map((m) => ({
          line: Number(m[1]) - sourceOffset,
          column: Number(m[2]),
        }))
        .filter((p) => p.line >= 1 && p.line <= sourceCode.split("\n").length);
      return (
        first +
        frames.map((p) => `\n    at main.js:${p.line}:${p.column}`).join("")
      );
    }
    runIsolatedPracticeWorker(workerSource, tests, timeoutMs)
      .then((event) => {
        if (event.type === "error") {
          const line = Number(event.lineno) - sourceOffset;
          const location =
            line >= 1 && line <= sourceCode.split("\n").length
              ? `\n    at main.js:${line}:${event.colno || 1}`
              : "";
          reject(
            new Error(
              (event.message || "JavaScript practice runner error.") + location,
            ),
          );
          return;
        }
        const data = event.data as {
          ok?: boolean;
          results?: BrowserJudgeCaseResult[];
          error?: string;
          runtimeMs?: number;
        };
        if (
          !data?.ok ||
          !Array.isArray(data.results) ||
          data.results.length !== tests.length
        ) {
          reject(
            new Error(
              normalizeError(
                typeof data?.error === "string"
                  ? data.error.slice(0, 64000)
                  : "Invalid JavaScript practice runner result.",
              ),
            ),
          );
          return;
        }
        if (
          data.results.some(
            (c) =>
              !c ||
              typeof c !== "object" ||
              typeof c.passed !== "boolean" ||
              typeof c.label !== "string" ||
              (c.error !== undefined && typeof c.error !== "string"),
          ) ||
          JSON.stringify(data.results).length > 64000
        ) {
          reject(
            new Error(
              "Invalid or oversized JavaScript practice runner result.",
            ),
          );
          return;
        }
        const cases = data.results.map((c) => ({
          ...c,
          ...(c.error ? { error: normalizeError(c.error) } : {}),
        }));
        resolve({
          passed: cases.filter((item) => item.passed).length,
          total: cases.length,
          runtimeMs: Number(data.runtimeMs || 0),
          cases,
        });
      })
      .catch(reject);
  });
}
