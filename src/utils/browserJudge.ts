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
    const blob = new Blob([workerSource], { type: "text/javascript" });
    const workerUrl = URL.createObjectURL(blob);
    const worker = new Worker(workerUrl);
    const timer = window.setTimeout(() => {
      worker.terminate();
      URL.revokeObjectURL(workerUrl);
      reject(
        new Error(
          `Execution stopped after ${timeoutMs} ms. Check for an infinite loop or very slow code.`,
        ),
      );
    }, timeoutMs);

    worker.onmessage = (event) => {
      window.clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(workerUrl);
      if (!event.data?.ok) {
        reject(
          new Error(
            normalizeError(
              event.data?.error || "JavaScript practice runner failed.",
            ),
          ),
        );
        return;
      }
      const cases = (event.data.results as BrowserJudgeCaseResult[]).map(
        (c) => ({
          ...c,
          ...(c.error ? { error: normalizeError(c.error) } : {}),
        }),
      );
      resolve({
        passed: cases.filter((item) => item.passed).length,
        total: cases.length,
        runtimeMs: Number(event.data.runtimeMs || 0),
        cases,
      });
    };
    worker.onerror = (event) => {
      window.clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(workerUrl);
      const line = event.lineno - sourceOffset;
      const location =
        event.filename === workerUrl &&
        line >= 1 &&
        line <= sourceCode.split("\n").length
          ? `\n    at main.js:${line}:${event.colno || 1}`
          : "";
      reject(
        new Error(
          (event.message || "JavaScript practice runner error.") + location,
        ),
      );
    };
    worker.postMessage({ tests });
  });
}
