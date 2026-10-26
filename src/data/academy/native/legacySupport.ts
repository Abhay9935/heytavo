import type { PracticeLanguage, PracticeProblem } from "../types";
import { orderedEditorLanguages } from "../../../utils/nativeEditor";
// Explicit I/O adapters, not a blanket language enablement. Existing function
// entry points, JS sample tests and C++ support remain unchanged.
const cArguments: Record<string, readonly string[]> = {
  DM0001: ["n"],
  DM0006: ["n"],
  DM0011: ["a", "b"],
  DM0018: ["n"],
  DM0021: ["base", "exp"],
  DM0030: ["n"],
  DM0035: ["start", "end"],
};
export function withLegacyCSupport(problem: PracticeProblem): PracticeProblem {
  const args = cArguments[problem.id];
  if (!args) return problem;
  const stdinTests = problem.publicTests.map((test, index) => {
    if (
      test.input.length !== args.length ||
      !test.input.every(Number.isSafeInteger) ||
      !Number.isSafeInteger(test.expected)
    )
      throw new Error(`Invalid C I/O fixture for ${problem.id}`);
    return {
      stdin: `${test.input.join(" ")}\n`,
      expectedStdout: `${test.expected}\n`,
      label: test.label || `Sample ${index + 1}`,
    };
  });
  const declaration = `    long long ${args.join(", ")};`;
  const read = `    if (scanf("${args.map(() => "%lld").join(" ")}", ${args.map((a) => `&${a}`).join(", ")}) != ${args.length}) {\n        return 1;\n    }`;
  const c = `#include <stdio.h>\n\nint main(void) {\n${declaration}\n\n${read}\n\n    // Write your solution here.\n    // Print the result followed by a newline.\n\n    return 0;\n}\n`;
  return {
    ...problem,
    supportedLanguages: orderedEditorLanguages([
      ...problem.supportedLanguages,
      "c",
    ]).map((l) => l.id),
    starterCode: { ...problem.starterCode, c },
    nativeExecution: {
      ...problem.nativeExecution,
      c: { executionMode: "stdio", stdinTests },
    },
  };
}
export function nativeProblemForLanguage(
  problem: PracticeProblem | undefined,
  language: PracticeLanguage,
): PracticeProblem | undefined {
  if (
    !problem ||
    !["c", "cpp"].includes(language) ||
    !problem.supportedLanguages.includes(language)
  )
    return undefined;
  const spec = problem.nativeExecution?.[language as "c" | "cpp"];
  if (spec)
    return {
      ...problem,
      executionMode: spec.executionMode,
      stdinTests: spec.stdinTests,
    };
  return problem.executionMode === "stdio" ? problem : undefined;
}
