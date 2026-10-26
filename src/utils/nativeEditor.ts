import type { PracticeLanguage } from "../data/academy/types";
export const editorLanguages: Array<{
  id: PracticeLanguage;
  name: string;
  extension: string;
  compiler?: string;
}> = [
  { id: "javascript", name: "JavaScript", extension: ".js" },
  { id: "python", name: "Python", extension: ".py" },
  { id: "typescript", name: "TypeScript", extension: ".ts" },
  { id: "java", name: "Java", extension: ".java" },
  { id: "c", name: "C", extension: ".c", compiler: "gcc" },
  { id: "cpp", name: "C++", extension: ".cpp", compiler: "g++" },
  { id: "sql", name: "SQL", extension: ".sql" },
];
export const languageLabel = (id: string) =>
  editorLanguages.find((l) => l.id === id)?.name || id;
export const orderedEditorLanguages = (
  supported: readonly PracticeLanguage[],
) => editorLanguages.filter((l) => supported.includes(l.id));
export const editorLanguageKey = (uid?: string) =>
  `devmentor_editor_language:${uid || "guest"}`;
export function chooseEditorLanguage(
  supported: PracticeLanguage[],
  filter?: string,
  saved?: string | null,
): PracticeLanguage {
  return (
    supported.find((l) => l === filter) ||
    supported.find((l) => l === saved) ||
    supported[0] ||
    "javascript"
  );
}
export const cTemplates = [
  {
    id: "hello",
    name: "Hello, DevMentor",
    code: '#include <stdio.h>\n\nint main(void) {\n    printf("Hello, DevMentor!\\n");\n    return 0;\n}\n',
  },
  {
    id: "basic",
    name: "Basic program",
    code: "#include <stdio.h>\n\nint main(void) {\n    \n    return 0;\n}\n",
  },
  {
    id: "input",
    name: "Read a number",
    code: '#include <stdio.h>\n\nint main(void) {\n    int n;\n    if (scanf("%d", &n) != 1) {\n        fputs("Please enter an integer.\\n", stderr);\n        return 1;\n    }\n    printf("%d\\n", n);\n    return 0;\n}\n',
  },
  {
    id: "function",
    name: "Call a function",
    code: '#include <stdio.h>\n\nint add(int a, int b) {\n    return a + b;\n}\n\nint main(void) {\n    printf("%d\\n", add(5, 3));\n    return 0;\n}\n',
  },
];
export const nativeStarters = {
  c: cTemplates[0].code,
  cpp: '#include <iostream>\n\nint main() {\n    std::cout << "Hello, World!\\n";\n    return 0;\n}\n',
};
export function executionEndpoint(configured: unknown): string {
  if (!configured) return "/api/code-execution";
  if (typeof configured !== "string")
    throw new Error("The execution service URL is invalid.");
  let url: URL;
  try {
    url = new URL(configured);
  } catch {
    throw new Error("The execution service URL is invalid.");
  }
  if (
    /^(?:localhost|127\.|0\.0\.0\.0|10\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2\d|3[01])\.|\[::1\])/.test(
      url.hostname,
    ) ||
    url.hostname.endsWith(".localhost") ||
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== "/api/code-execution"
  )
    throw new Error(
      "Use the trusted HTTPS execution gateway URL ending in /api/code-execution.",
    );
  return url.href;
}
