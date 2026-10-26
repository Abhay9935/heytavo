import type { CodeDiagnostic } from "../utils/codeDiagnostics";
export function checkCodeSyntax(
  source: string,
  language: string,
  signal?: AbortSignal,
): Promise<CodeDiagnostic[]> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(
      new URL("../workers/syntaxDiagnostics.worker.ts", import.meta.url),
      { type: "module" },
    );
    const onAbort = () => {
      stop();
      reject(new Error("Syntax checking cancelled."));
    };
    const stop = () => {
      clearTimeout(timer);
      worker.terminate();
      signal?.removeEventListener("abort", onAbort);
    };
    const timer = setTimeout(() => {
      stop();
      reject(
        new Error(
          "The syntax checker timed out. Your source is preserved; try again.",
        ),
      );
    }, 20000);
    worker.onmessage = (e) => {
      stop();
      resolve(e.data);
    };
    worker.onerror = () => {
      stop();
      reject(
        new Error(
          "The syntax checker could not load. Your source is preserved; retry when connected.",
        ),
      );
    };
    if (signal?.aborted) {
      onAbort();
      return;
    }
    signal?.addEventListener("abort", onAbort, { once: true });
    worker.postMessage({ source, language });
  });
}
