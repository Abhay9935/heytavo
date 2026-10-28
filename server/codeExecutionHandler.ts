import { createJudge0Runner, readJudge0Config } from "./native/judge0.ts";
import {
  validateExecutionRequest,
  validateExecutionResult,
} from "../src/services/executionTypes.ts";
export { validateExecutionResult } from "../src/services/executionTypes.ts";
import type { IncomingMessage, ServerResponse } from "node:http";
import { enforceRateLimit, verifyFirebaseRequest } from "./security.ts";
import { practiceProblems } from "../src/data/academy/practiceCatalog.ts";
import { nativeProblemForLanguage } from "../src/data/academy/native/legacySupport.ts";
import type {
  ExecutionRequest,
  ExecutionResult,
} from "../src/services/codeExecution.ts";
export const nativeSandboxLimits = Object.freeze({
  wallTimeMs: 3000,
  cpuTimeMs: 2000,
  memoryMb: 128,
  processes: 16,
  outputBytes: 64000,
  filesystem: "ephemeral",
  network: "disabled",
  cleanup: "always",
});
const maxResponse = 256000;
const inFlight = new Set<string>();
const userWindows = new Map<string, { count: number; until: number }>();
export function enforceNativeUserLimit(uid: string, now = Date.now()) {
  for (const [key, value] of userWindows)
    if (value.until <= now) userWindows.delete(key);
  const current = userWindows.get(uid);
  if (!current && userWindows.size >= 10000) throw Object.assign(new Error('Execution request capacity reached. Retry later.'), {statusCode: 429});
  if (current && current.count >= 8)
    throw Object.assign(
      new Error("Native execution limit reached. Retry in a minute."),
      { statusCode: 429 },
    );
  userWindows.set(uid, {
    count: (current?.count || 0) + 1,
    until: current?.until || now + 60000,
  });
}

async function readBounded(response: Response) {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Empty execution-provider response.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxResponse)
        throw new Error("Execution-provider output exceeded its limit.");
      chunks.push(value);
    }
  } finally {
    await reader.cancel();
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
/** This handler never compiles/spawns user code. Only a separately isolated,
 * trusted HTTPS provider can execute it, after its isolation contract is enabled. */
export async function handleCodeExecutionRequest(
  req: IncomingMessage,
  res: ServerResponse,
  options: { authenticate?: typeof verifyFirebaseRequest } = {},
) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  const send = (status: number, body: unknown) => {
    res.statusCode = status;
    res.end(JSON.stringify(body));
  };
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    send(405, { error: "Use POST." });
    return;
  }
  let activeUid: string | undefined;
  try {
    enforceRateLimit(req);
    const actor = await (options.authenticate || verifyFirebaseRequest)(req);
    if (!actor)
      throw Object.assign(new Error("Authentication required."), {
        statusCode: 401,
      });
    enforceNativeUserLimit(actor.uid);
    if (inFlight.has(actor.uid))
      throw Object.assign(
        new Error("Another execution is still active for this account."),
        { statusCode: 429 },
      );
    inFlight.add(actor.uid);
    activeUid = actor.uid;
    const chunks: Buffer[] = [];
    let bytes = 0;
    for await (const chunk of req) {
      bytes += Buffer.byteLength(chunk);
      if (bytes > 100000)
        throw Object.assign(new Error("Execution payload is too large."), {
          statusCode: 413,
        });
      chunks.push(Buffer.from(chunk));
    }
    let body: ExecutionRequest;
    try {
      body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      throw Object.assign(new Error("Malformed JSON."), { statusCode: 400 });
    }
    try {
      body = validateExecutionRequest(body);
    } catch (error) {
      throw Object.assign(error as Error, { statusCode: 400 });
    }
    const problem =
      body.mode === "submit" || body.runPublicTests
        ? nativeProblemForLanguage(
            practiceProblems.find((p) => p.id === body.problemId),
            body.language,
          )
        : undefined;
    if ((body.mode === "submit" || body.runPublicTests) && !problem)
      throw Object.assign(
        new Error("This problem has no configured native judge suite."),
        { statusCode: 400 },
      );
    const judge0 = readJudge0Config();
    if (judge0) {
      const abort = new AbortController();
      const onClose = () => {
        if (!res.writableEnded) abort.abort();
      };
      res.on("close", onClose);
      try {
        const result = await createJudge0Runner(judge0)(
          body,
          problem,
          abort.signal,
        );
        send(200, { result: validateExecutionResult(result, body.mode) });
      } finally {
        res.off("close", onClose);
      }
      return;
    }
    const endpoint = process.env.CODE_EXECUTION_PROVIDER_URL,
      token = process.env.CODE_EXECUTION_PROVIDER_TOKEN;
    if (
      !endpoint ||
      !token ||
      process.env.CODE_EXECUTION_ISOLATION_CONFIRMED !== "true"
    ) {
      send(503, { error: "Secure native execution is not configured." });
      return;
    }
    const url = new URL(endpoint);
    if (url.protocol !== "https:" || url.username || url.password)
      throw new Error("Execution-provider configuration is invalid.");
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      redirect: "error",
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({
        requestId: crypto.randomUUID(),
        actorId: actor.uid,
        language: body.language,
        compiler: body.language === "c" ? "gcc" : "g++",
        compilerFlags:
          body.language === "c"
            ? ["-std=c17", "-Wall", "-Wextra"]
            : ["-std=c++17", "-Wall", "-Wextra"],
        source: body.source,
        stdin: body.stdin,
        mode: body.mode,
        ...(problem
          ? {
              suiteId: problem.id,
              publicCases: problem.stdinTests,
              requireAuthoritativeSuite: body.mode === "submit",
              runPublicTests: Boolean(body.runPublicTests),
            }
          : {}),
        limits: nativeSandboxLimits,
      }),
    });
    if (!response.ok)
      throw new Error("Execution provider rejected the request.");
    send(200, {
      result: validateExecutionResult(await readBounded(response), body.mode),
    });
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode || 502;
    send(status, {
      error:
        status === 502
          ? "The sandbox service failed or returned an invalid result. Your code was not marked successful."
          : (error as Error).message,
    });
  } finally {
    if (activeUid) inFlight.delete(activeUid);
  }
}
