import type { User } from "firebase/auth";
import { executionEndpoint } from "../utils/nativeEditor";
import {
  validateExecutionRequest,
  validateExecutionResult,
  type ExecutionRequest,
  type ExecutionResult,
} from "./executionTypes";
export type {
  ExecutionRequest,
  ExecutionResult,
  ExecutionVerdict,
  PublicCaseResult,
} from "./executionTypes";
export { nativeStarters } from "../utils/nativeEditor";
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
  validateExecutionRequest(request);
  const response = await fetch(
    executionEndpoint(import.meta.env?.VITE_CODE_EXECUTION_URL),
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${await user.getIdToken()}`,
      },
      body: JSON.stringify(request),
      signal,
    },
  );
  if (!response.headers.get("content-type")?.includes("application/json"))
    return executionUnavailable(request.mode);
  const reader = response.body?.getReader();
  if (!reader) throw new Error("The execution service returned no response.");
  const decoder = new TextDecoder();
  let raw = "",
    bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 256000)
        throw new Error("Execution response exceeded its size limit.");
      raw += decoder.decode(value, { stream: true });
    }
    raw += decoder.decode();
  } finally {
    await reader.cancel();
  }
  let result: any;
  try {
    result = JSON.parse(raw);
  } catch {
    throw new Error(
      "The execution service returned malformed data. Your code is preserved.",
    );
  }
  if (response.status === 503) return executionUnavailable(request.mode);
  if (!response.ok)
    throw new Error(
      typeof result.error === "string"
        ? result.error
        : "The execution request failed.",
    );
  return validateExecutionResult(result.result, request.mode);
}
