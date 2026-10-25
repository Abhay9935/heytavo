import type { User } from "firebase/auth";
export type ExecutionVerdict =
  | "Accepted"
  | "Wrong Answer"
  | "Compilation Error"
  | "Runtime Error"
  | "Time Limit Exceeded";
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
  runtimeMs?: number;
  message?: string;
}
export interface ExecutionRequest {
  language: "c" | "cpp";
  source: string;
  stdin: string;
  mode: "run" | "submit";
  problemId?: string;
}
export const nativeStarters = {
  c: '#include <stdio.h>\n\nint main(void) {\n    printf("Hello, World!\\n");\n    return 0;\n}',
  cpp: '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "Hello, World!" << endl;\n    return 0;\n}',
};
export const executionUnavailable = (
  mode: "run" | "submit",
): ExecutionResult => ({
  status: "unavailable",
  mode,
  stdout: "",
  stderr: "",
  compilerOutput: "",
  exitCode: null,
  message:
    "A secure C/C++ sandbox runner is not connected to this deployment. Your code and stdin stay available to edit, save, copy or discuss with the tutor. No execution or judged submission has occurred.",
});
export async function executeNative(
  request: ExecutionRequest,
  user: User | null,
  signal?: AbortSignal,
): Promise<ExecutionResult> {
  if (!user) throw new Error("Sign in before requesting a native execution.");
  if (request.source.length > 64000 || request.stdin.length > 16000)
    throw new Error("Code or stdin exceeds the supported request limit.");
  const response = await fetch("/api/code-execution", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${await user.getIdToken()}`,
    },
    body: JSON.stringify(request),
    signal,
  });
  if (!response.headers.get("content-type")?.includes("application/json"))
    return executionUnavailable(request.mode);
  const result = await response.json();
  if (response.status === 503) return executionUnavailable(request.mode);
  if (!response.ok)
    throw new Error(
      typeof result.error === "string"
        ? result.error
        : "The execution request failed.",
    );
  const v = result.result as ExecutionResult;
  if (
    !v ||
    v.status !== "completed" ||
    typeof v.stdout !== "string" ||
    v.stdout.length > 64000 ||
    typeof v.stderr !== "string" ||
    v.stderr.length > 64000 ||
    typeof v.compilerOutput !== "string" ||
    v.compilerOutput.length > 64000 ||
    !(v.exitCode === null || Number.isInteger(v.exitCode)) ||
    v.mode !== request.mode
  )
    throw new Error(
      "The execution service returned an invalid result. No success was recorded.",
    );
  if (
    request.mode === "run" &&
    v.verdict &&
    !["Compilation Error", "Runtime Error", "Time Limit Exceeded"].includes(
      v.verdict,
    )
  )
    throw new Error("A custom run cannot claim a judged verdict.");
  if (
    request.mode === "submit" &&
    (![
      "Accepted",
      "Wrong Answer",
      "Compilation Error",
      "Runtime Error",
      "Time Limit Exceeded",
    ].includes(v.verdict || "") ||
      (v.verdict === "Accepted" &&
        (v.testsPassed !== v.testsTotal || v.exitCode !== 0)) ||
      !Number.isInteger(v.testsTotal) ||
      v.testsTotal! < 1 ||
      !Number.isInteger(v.testsPassed) ||
      v.testsPassed! < 0 ||
      v.testsPassed! > v.testsTotal!)
  )
    throw new Error(
      "The judge did not return a valid authoritative test result.",
    );
  return v;
}
