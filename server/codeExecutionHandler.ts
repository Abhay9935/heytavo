import type { IncomingMessage, ServerResponse } from "node:http";
import { enforceRateLimit, verifyFirebaseRequest } from "./security.ts";
import { nativePracticeProblems } from "../src/data/academy/native/practice.ts";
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
const userWindows = new Map<string, { count: number; until: number }>();
export function enforceNativeUserLimit(uid: string, now = Date.now()) {
  for (const [key, value] of userWindows)
    if (value.until <= now) userWindows.delete(key);
  const current = userWindows.get(uid);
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
export function validateExecutionResult(
  value: unknown,
  mode: "run" | "submit",
): ExecutionResult {
  const v = value as Partial<ExecutionResult>;
  if (
    !v ||
    v.status !== "completed" ||
    v.mode !== mode ||
    !["stdout", "stderr", "compilerOutput"].every(
      (k) => typeof (v as any)[k] === "string" && (v as any)[k].length <= 64000,
    ) ||
    !(v.exitCode === null || Number.isInteger(v.exitCode))
  )
    throw new Error("Invalid sandbox response.");
  const statuses = [
    "Accepted",
    "Wrong Answer",
    "Compilation Error",
    "Runtime Error",
    "Time Limit Exceeded",
  ];
  if (mode === "submit") {
    if (
      !statuses.includes(v.verdict || "") ||
      !Number.isInteger(v.testsTotal) ||
      v.testsTotal! < 1 ||
      !Number.isInteger(v.testsPassed) ||
      v.testsPassed! < 0 ||
      v.testsPassed! > v.testsTotal!
    )
      throw new Error("Invalid judge result.");
    if (
      v.verdict === "Accepted" &&
      (v.testsPassed !== v.testsTotal || v.exitCode !== 0)
    )
      throw new Error("An inconsistent Accepted verdict was rejected.");
  } else if (
    v.verdict &&
    !["Compilation Error", "Runtime Error", "Time Limit Exceeded"].includes(
      v.verdict,
    )
  )
    throw new Error("A custom run must not claim a judged verdict.");
  return {
    status: "completed",
    mode,
    ...(mode === "run" && v.verdict ? { verdict: v.verdict } : {}),
    stdout: v.stdout!,
    stderr: v.stderr!,
    compilerOutput: v.compilerOutput!,
    exitCode: v.exitCode!,
    ...(mode === "submit"
      ? {
          verdict: v.verdict,
          testsPassed: v.testsPassed,
          testsTotal: v.testsTotal,
        }
      : {}),
    ...(typeof v.runtimeMs === "number" &&
    Number.isFinite(v.runtimeMs) &&
    v.runtimeMs >= 0
      ? { runtimeMs: v.runtimeMs }
      : {}),
  };
}
/** This handler never compiles/spawns user code. Only a separately isolated,
 * trusted HTTPS provider can execute it, after its isolation contract is enabled. */
export async function handleCodeExecutionRequest(
  req: IncomingMessage,
  res: ServerResponse,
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
  try {
    enforceRateLimit(req);
    const actor = await verifyFirebaseRequest(req);
    if (!actor)
      throw Object.assign(new Error("Authentication required."), {
        statusCode: 401,
      });
    enforceNativeUserLimit(actor.uid);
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
    if (
      !body ||
      !["c", "cpp"].includes(body.language) ||
      typeof body.source !== "string" ||
      body.source.length > 64000 ||
      typeof body.stdin !== "string" ||
      body.stdin.length > 16000 ||
      !["run", "submit"].includes(body.mode)
    )
      throw Object.assign(
        new Error("Invalid language, source, stdin or execution mode."),
        { statusCode: 400 },
      );
    const problem =
      body.mode === "submit"
        ? nativePracticeProblems.find(
            (p) =>
              p.id === body.problemId &&
              p.supportedLanguages.includes(body.language),
          )
        : undefined;
    if (body.mode === "submit" && !problem)
      throw Object.assign(
        new Error("This problem has no configured native judge suite."),
        { statusCode: 400 },
      );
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
              requireAuthoritativeSuite: true,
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
  }
}
