export type SandboxMessage =
  | { type: "message"; data: unknown }
  | { type: "error"; message: string; lineno?: number; colno?: number };

/** Opaque-origin iframe -> worker. Learner source never shares Firebase's origin. */
export function runIsolatedPracticeWorker(
  source: string,
  tests: unknown[],
  timeoutMs: number,
): Promise<SandboxMessage> {
  return new Promise((resolve, reject) => {
    const frame = document.createElement("iframe");
    frame.title = "Isolated JavaScript practice worker";
    frame.setAttribute("sandbox", "allow-scripts");
    frame.setAttribute("aria-hidden", "true");
    frame.hidden = true;
    const channel = new MessageChannel();
    let finished = false;
    let timer: ReturnType<typeof setTimeout>;
    const clean = () => {
      finished = true;
      clearTimeout(timer);
      channel.port1.close();
      channel.port2.close();
      frame.remove();
    };
    const fail = (message: string) => {
      if (!finished) {
        clean();
        reject(new Error(message));
      }
    };
    timer = setTimeout(
      () =>
        fail("The isolated practice runner could not load. Reload and retry."),
      8000,
    );
    channel.port1.onmessage = (event: MessageEvent<SandboxMessage>) => {
      if (finished) return;
      const result = event.data;
      clean();
      if (result?.type !== "message" && result?.type !== "error")
        reject(new Error("Invalid isolated runner response."));
      else resolve(result);
    };
    frame.onerror = () => fail("The isolated practice runner could not load.");
    frame.onload = () => {
      if (finished) return;
      clearTimeout(timer);
      timer = setTimeout(
        () =>
          fail(
            `Execution stopped after ${timeoutMs} ms. Check for an infinite loop or very slow code.`,
          ),
        timeoutMs,
      );
      frame.contentWindow?.postMessage(
        { kind: "practice", source, tests },
        "*",
        [channel.port2],
      );
    };
    frame.src = "/sandbox/runner.html";
    document.body.append(frame);
  });
}
