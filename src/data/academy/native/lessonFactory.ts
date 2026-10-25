import type { AcademyLesson } from "../types";
import { resourcesFor } from "../resources";
export interface NativeModule {
  id: string;
  group?: string;
  title: string;
  topics: string[];
  explanation: string;
  why: string;
  analogy: string;
  code: string;
  output: string;
  input?: string;
  notes: string[];
  mistakes: string[];
  exercise: string;
  quiz: [string, string[], number, string];
  interview: string[];
  useCase: string;
  syntax?: string;
}
function explainLine(line: string, index: number): string {
  const t = line.trim(),
    prefix = `Line ${index + 1}: `;
  if (!t)
    return (
      prefix +
      "Blank line separates related ideas; it does not change execution."
    );
  if (t.startsWith("#include"))
    return (
      prefix +
      `${t} makes the declared standard-library facilities available to this translation unit.`
    );
  if (t.startsWith("#"))
    return (
      prefix +
      `${t} is processed before ordinary compilation; macros do not obey normal variable scope.`
    );
  if (t.startsWith("//"))
    return prefix + "A comment documents intent and is not executed.";
  if (/int main\s*\(/.test(t))
    return (
      prefix +
      "main is the program entry point; returning zero reports successful termination."
    );
  if (/^return\b/.test(t))
    return (
      prefix + `${t} returns a value to the caller and ends this function call.`
    );
  if (/printf|puts|cout\s*<</.test(t))
    return (
      prefix +
      `${t} writes the demonstrated value to standard output; formatting and newline choices matter.`
    );
  if (/scanf|fgets|cin\s*>>|getline|getchar/.test(t))
    return (
      prefix +
      `${t} reads input. Check success before using the destination and respect its capacity.`
    );
  if (/^for\s*\(/.test(t))
    return (
      prefix +
      `${t} establishes repeated work; trace initialization, condition and update separately.`
    );
  if (/^while|^do\b/.test(t))
    return (
      prefix +
      "This repetition continues according to its condition; verify progress toward termination."
    );
  if (/^if|^else|^switch|^case/.test(t))
    return (
      prefix +
      `${t} selects a control-flow path. Boundary values decide which path runs.`
    );
  if (/malloc|calloc|realloc|make_unique|make_shared/.test(t))
    return (
      prefix +
      `${t} obtains owned storage; allocation failure and lifetime must follow the demonstrated contract.`
    );
  if (/free\s*\(/.test(t))
    return (
      prefix +
      "Release this allocation exactly once; any pointer into it becomes invalid."
    );
  if (/^(class|struct|union|enum|template|typedef)\b/.test(t))
    return (
      prefix +
      `${t} introduces a user-defined type or a reusable type interface.`
    );
  if (/^}\s*;?$/.test(t))
    return (
      prefix +
      "Close the surrounding block or type definition; local object lifetimes may end here."
    );
  if (t === "{") return prefix + "Begin a block with its own local scope.";
  if (
    /std::sort|std::reverse|std::transform|std::unique|std::accumulate/.test(t)
  )
    return (
      prefix +
      `${t} invokes a standard range algorithm. Check its iterator range, preconditions and whether it mutates elements or returns a new logical end.`
    );
  if (/push_back|push_front|\.push\(/.test(t))
    return (
      prefix +
      `${t} adds a value to the owning container. Growth may invalidate existing references according to that container’s contract.`
    );
  if (/\.pop|\.erase|\.reset/.test(t))
    return (
      prefix +
      `${t} removes or releases a value; references to removed objects must no longer be used.`
    );
  if (
    /^(?:const |unsigned |signed |static )*(?:int|long|short|char|double|float|bool|size_t|auto|std::)/.test(
      t,
    )
  )
    return (
      prefix +
      `${t} declares typed state or a typed operation. Its initializer establishes the starting value; distinguish owning objects from borrowed pointers/references.`
    );
  if (/^[a-zA-Z_][\w]*(?:\[[^\]]+\])?(?:->\w+|\.\w+)?\s*[-+*|&]?=/.test(t))
    return (
      prefix +
      `${t} updates the named object after evaluating the expression; verify the object’s bounds and invariant before the write.`
    );
  if (/^\(void\)/.test(t))
    return (
      prefix +
      "Explicitly acknowledge an intentionally unused parameter without changing it."
    );
  return (
    prefix +
    `${t} participates in the example’s state transformation. Trace the declared values and ownership using the explanation below.`
  );
}
export function nativeLesson(
  language: "c" | "cpp",
  module: NativeModule,
): AcademyLesson {
  const label = language === "c" ? "C" : "C++";
  return {
    id: `${language}-${module.id}`,
    moduleId: module.group || module.id,
    title: module.title,
    language,
    practiceTopic: module.topics[0],
    sampleInput: module.input || "",
    whatYouLearn: module.topics,
    whyItMatters: module.why,
    simpleExplanation: module.explanation,
    analogy: module.analogy,
    syntax: module.syntax || module.code,
    exampleTitle: `${label} ${module.title.toLowerCase()} walkthrough`,
    code: module.code,
    expectedOutput: module.output,
    lineByLine: module.code.split("\n").map(explainLine),
    tryIt: module.exercise,
    hint: module.notes[0],
    solution: `Start from the complete example above. ${module.notes.join(" ")} Verify the changed program against a normal case, a boundary case and invalid input; explain each change instead of copying blindly.`,
    commonMistakes: module.mistakes,
    practiceQuestions: [
      module.exercise,
      `Trace the example by hand and explain how ${module.topics.slice(0, 2).join(" and ")} affect the output.`,
      ...module.interview.slice(0, 1),
    ],
    quiz: [
      {
        question: module.quiz[0],
        options: module.quiz[1],
        answer: module.quiz[2],
        explanation: module.quiz[3],
      },
    ],
    miniChallenge: module.exercise,
    summary: [module.explanation.split(". ")[0] + ".", ...module.notes],
    references: resourcesFor(label)
      .filter((r) => r.usage === "external-link")
      .map((r) => ({ label: r.resourceTitle, url: r.sourceUrl })),
    detailedExplanation: [module.explanation, ...module.notes],
    importantNotes: module.notes,
    realWorldUseCase: module.useCase,
    interviewQuestions: module.interview,
  };
}
