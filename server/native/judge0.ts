import type {
  ExecutionRequest,
  ExecutionResult,
  ExecutionVerdict,
  PublicCaseResult,
} from "../../src/services/executionTypes.ts";
import type { PracticeProblem } from "../../src/data/academy/types";
import { createNativeSuite, type JudgeCase } from "./suites.ts";
export const judge0Limits = Object.freeze({
  cpu_time_limit: 2,
  cpu_extra_time: 0.1,
  wall_time_limit: 3,
  memory_limit: 131072,
  stack_limit: 8192,
  max_processes_and_or_threads: 16,
  enable_per_process_and_thread_time_limit: false,
  enable_per_process_and_thread_memory_limit: false,
  max_file_size: 62,
  number_of_runs: 1,
  enable_network: false,
});
export interface Judge0Config {
  url: string;
  authToken?: string;
  rapidApiKey?: string;
  allowLocalHttp?: boolean;
  isolationConfirmed: boolean;
}
export function readJudge0Config(
  env: NodeJS.ProcessEnv = process.env,
): Judge0Config | null {
  if (!env.JUDGE0_API_URL) return null;
  return {
    url: env.JUDGE0_API_URL,
    authToken: env.JUDGE0_AUTH_TOKEN,
    rapidApiKey: env.JUDGE0_RAPIDAPI_KEY,
    allowLocalHttp: env.JUDGE0_ALLOW_LOCAL_HTTP === "true",
    isolationConfirmed: env.JUDGE0_ISOLATION_CONFIRMED === "true",
  };
}
export function validateJudge0Config(config: Judge0Config): URL {
  let url: URL;
  try {
    url = new URL(config.url);
  } catch {
    throw new Error("Invalid sandbox provider configuration.");
  }
  const local = ["127.0.0.1", "localhost", "judge0-server"].includes(
    url.hostname,
  );
  if (
    (url.protocol !== "https:" &&
      !(config.allowLocalHttp && local && url.protocol === "http:")) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !config.isolationConfirmed ||
    (config.authToken && config.rapidApiKey)
  )
    throw Object.assign(
      new Error(
        "The sandbox provider must be configured and its isolation verified by the owner.",
      ),
      { statusCode: 503 },
    );
  return url;
}
export function cleanCompilerDiagnostic(value: string): string {
  return value
    .replace(/\u001b\[[0-?]*[ -/]*[@-~]/g, "")
    .replace(
      /\/(?:box|sandbox|tmp|var|home|app|workspace|usr|opt|root)\/[^\s"'<>]+/g,
      (path) => path.split("/").at(-1) || "main.c",
    )
    .slice(0, 64000);
}
function decode(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value !== "string" || value.length > 90000)
    throw new Error("Invalid sandbox output.");
  const encoded = value.replace(/[\r\n]/g, "");
  if (encoded.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(encoded))
    throw new Error("Invalid sandbox output.");
  const buffer = Buffer.from(encoded, "base64");
  if (buffer.length > 64000)
    throw new Error("Sandbox output exceeded its limit.");
  return buffer.toString("utf8");
}
function normalizeOutput(output: string) {
  return output.replace(/\r\n/g, "\n").trimEnd();
}
interface JudgeResponse {
  status: { id: number; description?: string };
  stdout?: unknown;
  stderr?: unknown;
  compile_output?: unknown;
  exit_code?: number | null;
  exit_signal?: number | null;
  time?: string | null;
  memory?: number;
  message?: unknown;
}
export function decodeJudge0Response(value: unknown): ExecutionResult {
  const v = value as JudgeResponse;
  if (
    !v ||
    !v.status ||
    !Number.isInteger(v.status.id) ||
    v.status.id < 3 ||
    v.status.id > 14 ||
    !(
      v.exit_code === undefined ||
      v.exit_code === null ||
      Number.isInteger(v.exit_code)
    )
  )
    throw new Error("Invalid sandbox status.");
  if (v.status.id === 4)
    throw new Error(
      "Unexpected judged status for a custom provider execution.",
    );
  if (v.status.id === 13 || v.status.id === 14)
    throw new Error("The sandbox could not execute this submission.");
  const status = v.status.id;
  const verdict: ExecutionVerdict | undefined =
    status === 6
      ? "Compilation Error"
      : status === 5
        ? "Time Limit Exceeded"
        : status === 8
          ? "Output Limit Exceeded"
          : status === 3
            ? undefined
            : "Runtime Error";
  const rawTime =
    v.time === null || v.time === undefined ? undefined : Number(v.time) * 1000;
  if (rawTime !== undefined && (!Number.isFinite(rawTime) || rawTime < 0))
    throw new Error("Invalid sandbox execution time.");
  const exit = v.exit_code ?? null;
  if (status === 3 && exit !== 0)
    throw new Error("Inconsistent successful sandbox result.");
  return {
    status: "completed",
    mode: "run",
    stdout: decode(v.stdout),
    stderr: cleanCompilerDiagnostic(decode(v.stderr)),
    compilerOutput: cleanCompilerDiagnostic(decode(v.compile_output)),
    exitCode: exit,
    ...(verdict ? { verdict } : {}),
    ...(rawTime !== undefined ? { runtimeMs: rawTime } : {}),
  };
}
async function boundedJson(response: Response): Promise<any> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Empty sandbox response.");
  let size = 0;
  const buffers: Uint8Array[] = [];
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 256000)
        throw new Error("Sandbox response exceeded its limit.");
      buffers.push(value);
    }
  } finally {
    await reader.cancel();
  }
  try {
    return JSON.parse(Buffer.concat(buffers).toString("utf8"));
  } catch {
    throw new Error("Invalid sandbox response.");
  }
}
export function createJudge0Runner(
  config: Judge0Config,
  transport: typeof fetch = fetch,
  delay = (ms: number) =>
    new Promise<void>((resolve) => setTimeout(resolve, ms)),
) {
  const base = validateJudge0Config(config);
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (config.authToken) headers["X-Auth-Token"] = config.authToken;
  if (config.rapidApiKey) {
    headers["x-rapidapi-key"] = config.rapidApiKey;
    headers["x-rapidapi-host"] = base.hostname;
  }
  async function call(path: string, init: RequestInit, signal: AbortSignal) {
    const url = new URL(`${base.href.replace(/\/$/, "")}/${path}`);
    const response = await transport(url, {
      ...init,
      headers,
      redirect: "error",
      signal,
    });
    if (!response.ok)
      throw Object.assign(
        new Error(
          response.status === 429
            ? "The execution provider is busy. Retry later."
            : "The execution provider rejected the request.",
        ),
        { statusCode: response.status === 429 ? 429 : 502 },
      );
    return boundedJson(response);
  }
  async function execute(
    source: string,
    language: ExecutionRequest["language"],
    stdin: string,
    signal: AbortSignal,
  ): Promise<ExecutionResult> {
    const created = await call(
      "submissions?base64_encoded=true&wait=false",
      {
        method: "POST",
        body: JSON.stringify({
          source_code: Buffer.from(source).toString("base64"),
          language_id: language === "c" ? 50 : 54,
          stdin: Buffer.from(stdin).toString("base64"),
          compiler_options:
            language === "c"
              ? "-std=c17 -Wall -Wextra -fdiagnostics-color=never"
              : "-std=c++17 -Wall -Wextra -fdiagnostics-color=never",
          ...judge0Limits,
        }),
      },
      signal,
    );
    if (
      typeof created.token !== "string" ||
      !/^[A-Za-z0-9-]{8,100}$/.test(created.token)
    )
      throw new Error("Invalid sandbox submission token.");
    for (let i = 0; i < 100; i++) {
      signal.throwIfAborted();
      const result = await call(
        `submissions/${created.token}?base64_encoded=true&fields=status,stdout,stderr,compile_output,exit_code,exit_signal,time,memory`,
        { method: "GET" },
        signal,
      );
      if (result.status?.id === 1 || result.status?.id === 2) {
        await delay(200);
        continue;
      }
      return decodeJudge0Response(result);
    }
    throw new Error(
      "The execution provider did not finish before its deadline.",
    );
  }
  return async (
    request: ExecutionRequest,
    problem?: PracticeProblem,
    externalSignal?: AbortSignal,
  ): Promise<ExecutionResult> => {
    const signal = externalSignal
      ? AbortSignal.any([externalSignal, AbortSignal.timeout(55000)])
      : AbortSignal.timeout(55000);
    if (request.mode === "run" && !request.runPublicTests)
      return execute(request.source, request.language, request.stdin, signal);
    if (!problem)
      throw new Error("No authoritative suite exists for this problem.");
    const cases = createNativeSuite(problem, request.mode === "submit");
    let passed = 0,
      executed = 0,
      runtimeMs = 0,
      first: ExecutionResult | undefined,
      failed: ExecutionVerdict | undefined,
      failureExit: number | null | undefined;
    const publicCases: PublicCaseResult[] = [];
    for (const test of cases) {
      const result = await execute(
        request.source,
        request.language,
        test.stdin,
        signal,
      );
      executed++;
      runtimeMs += result.runtimeMs || 0;
      if (!first && test.public) first = result;
      const correct =
        !result.verdict &&
        result.exitCode === 0 &&
        normalizeOutput(result.stdout) === normalizeOutput(test.expectedStdout);
      if (correct) passed++;
      else if (!failed) {
        failed = result.verdict || "Wrong Answer";
        failureExit = result.exitCode;
      }
      if (test.public)
        publicCases.push({
          index: publicCases.length,
          label: test.label,
          passed: correct,
          stdout: result.stdout,
          expectedStdout: test.expectedStdout,
          ...(result.verdict ? { verdict: result.verdict } : {}),
        });
      if (result.verdict === "Compilation Error") break;
    }
    if (!first) throw new Error("No public execution result is available.");
    // Hidden stdin, output, stderr and provider tokens are never returned.
    return {
      ...first,
      mode: request.mode,
      exitCode: passed === cases.length ? 0 : (failureExit ?? null),
      verdict:
        request.mode === "submit"
          ? passed === cases.length
            ? "Accepted"
            : failed || "Wrong Answer"
          : failed && failed !== "Wrong Answer"
            ? failed
            : undefined,
      testsPassed: passed,
      testsTotal: cases.length,
      testsExecuted: executed,
      publicCases,
      runtimeMs,
    };
  };
}
