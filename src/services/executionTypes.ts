export const executionVerdicts = [
  "Accepted",
  "Wrong Answer",
  "Compilation Error",
  "Runtime Error",
  "Time Limit Exceeded",
  "Memory Limit Exceeded",
  "Output Limit Exceeded",
] as const;
export type ExecutionVerdict = (typeof executionVerdicts)[number];
export interface PublicCaseResult {
  index: number;
  label: string;
  passed: boolean;
  stdout: string;
  expectedStdout: string;
  verdict?: ExecutionVerdict;
}
export interface ExecutionResult {
  status: "completed" | "unavailable";
  mode: "run" | "submit";
  stdout: string;
  stderr: string;
  compilerOutput: string;
  exitCode: number | null;
  verdict?: ExecutionVerdict;
  testsPassed?: number;
  testsTotal?: number;
  testsExecuted?: number;
  publicCases?: PublicCaseResult[];
  runtimeMs?: number;
  message?: string;
}
export interface ExecutionRequest {
  language: "c" | "cpp";
  source: string;
  stdin: string;
  mode: "run" | "submit";
  problemId?: string;
  runPublicTests?: boolean;
}
/** Return only allowlisted fields, never a provider token or hidden test input. */
export function validateExecutionResult(
  value: unknown,
  mode: ExecutionRequest["mode"],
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
    throw new Error(
      "The execution service returned an invalid result. No success was recorded.",
    );
  if (v.verdict && !executionVerdicts.includes(v.verdict))
    throw new Error("Invalid execution verdict.");
  if (
    mode === "run" &&
    (v.verdict === "Accepted" || v.verdict === "Wrong Answer")
  )
    throw new Error("A custom run cannot claim a judged verdict.");
  const hasTests = v.testsTotal !== undefined || mode === "submit";
  if (
    hasTests &&
    (!Number.isInteger(v.testsTotal) ||
      v.testsTotal! < 1 ||
      v.testsTotal! > 64 ||
      !Number.isInteger(v.testsPassed) ||
      v.testsPassed! < 0 ||
      v.testsPassed! > v.testsTotal!)
  )
    throw new Error(
      "The judge did not return a valid authoritative test result.",
    );
  if (mode === "submit" && !v.verdict)
    throw new Error("The judge did not return a verdict.");
  if (
    v.verdict === "Accepted" &&
    (v.testsPassed !== v.testsTotal || v.exitCode !== 0)
  )
    throw new Error("An inconsistent Accepted verdict was rejected.");
  if (
    v.testsExecuted !== undefined &&
    (!Number.isInteger(v.testsExecuted) ||
      v.testsExecuted < 0 ||
      v.testsExecuted > v.testsTotal! ||
      v.testsPassed! > v.testsExecuted)
  )
    throw new Error("Invalid executed test count.");
  if (
    v.verdict === "Accepted" &&
    v.testsExecuted !== undefined &&
    v.testsExecuted !== v.testsTotal
  )
    throw new Error("An incomplete suite cannot be Accepted.");
  let publicCases: PublicCaseResult[] | undefined;
  if (v.publicCases !== undefined) {
    if (!Array.isArray(v.publicCases) || v.publicCases.length > 16)
      throw new Error("Invalid public case results.");
    publicCases = v.publicCases.map((c) => {
      if (
        !c ||
        !Number.isInteger(c.index) ||
        c.index < 0 ||
        typeof c.label !== "string" ||
        c.label.length > 100 ||
        typeof c.passed !== "boolean" ||
        typeof c.stdout !== "string" ||
        c.stdout.length > 64000 ||
        typeof c.expectedStdout !== "string" ||
        c.expectedStdout.length > 64000 ||
        (c.verdict && !executionVerdicts.includes(c.verdict))
      )
        throw new Error("Invalid public case result.");
      return {
        index: c.index,
        label: c.label,
        passed: c.passed,
        stdout: c.stdout,
        expectedStdout: c.expectedStdout,
        ...(c.verdict ? { verdict: c.verdict } : {}),
      };
    });
  }
  return {
    status: "completed",
    mode,
    stdout: v.stdout!,
    stderr: v.stderr!,
    compilerOutput: v.compilerOutput!,
    exitCode: v.exitCode!,
    ...(v.verdict ? { verdict: v.verdict } : {}),
    ...(hasTests
      ? { testsPassed: v.testsPassed, testsTotal: v.testsTotal }
      : {}),
    ...(v.testsExecuted !== undefined
      ? { testsExecuted: v.testsExecuted }
      : {}),
    ...(publicCases ? { publicCases } : {}),
    ...(typeof v.runtimeMs === "number" &&
    Number.isFinite(v.runtimeMs) &&
    v.runtimeMs >= 0
      ? { runtimeMs: v.runtimeMs }
      : {}),
  };
}
export function validateExecutionRequest(body: unknown): ExecutionRequest {
  const v = body as Partial<ExecutionRequest>;
  if (
    !v ||
    !["c", "cpp"].includes(v.language || "") ||
    typeof v.source !== "string" ||
    !v.source.trim() ||
    v.source.length > 64000 ||
    typeof v.stdin !== "string" ||
    v.stdin.length > 16000 ||
    !["run", "submit"].includes(v.mode || "") ||
    (v.runPublicTests !== undefined && typeof v.runPublicTests !== "boolean") ||
    (v.problemId !== undefined &&
      (typeof v.problemId !== "string" || v.problemId.length > 100))
  )
    throw new Error(
      "Use nonempty C/C++ code up to 64,000 characters and input up to 16,000 characters.",
    );
  if ((v.mode === "submit" || v.runPublicTests) && !v.problemId)
    throw new Error(
      "Choose a supported practice problem before running its tests.",
    );
  return {
    language: v.language!,
    source: v.source,
    stdin: v.stdin,
    mode: v.mode!,
    ...(v.problemId ? { problemId: v.problemId } : {}),
    ...(v.runPublicTests ? { runPublicTests: true } : {}),
  };
}
