/** Await public App Check getToken() before initializing/sending AI requests.
 * Unlike the internal SDK token provider, public getToken rejects invalid/dummy
 * tokens. A user-requested retry can force a supported fresh attestation. */
export async function runVerifiedAI<T>({
  verify,
  generate,
  forceRefresh = false,
  signal,
  timeoutMs = 20000,
}: {
  verify: (forceRefresh: boolean) => Promise<void>;
  generate: () => Promise<T>;
  forceRefresh?: boolean;
  signal?: AbortSignal;
  timeoutMs?: number;
}): Promise<T> {
  signal?.throwIfAborted();
  await new Promise<void>((resolve, reject) => {
    let settled = false;
    const finish = (callback: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      callback();
    };
    const onAbort = () =>
      finish(() =>
        reject(signal?.reason || new DOMException("Aborted", "AbortError")),
      );
    const timer = setTimeout(
      () =>
        finish(() =>
          reject(
            Object.assign(new Error("Website verification timed out."), {
              code: "appCheck/token-timeout",
              verificationStage: "app-check-token",
            }),
          ),
        ),
      timeoutMs,
    );
    signal?.addEventListener("abort", onAbort, { once: true });
    Promise.resolve()
      .then(() => verify(forceRefresh))
      .then(
        () => finish(resolve),
        (error) => finish(() => reject(error)),
      );
  });
  signal?.throwIfAborted();
  return generate();
}
