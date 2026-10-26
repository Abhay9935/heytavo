/** Locations come exclusively from a compiler/parser/trace, never from an AI. */
export interface CodeDiagnostic {
  severity: "error" | "warning" | "info";
  source: "compiler" | "runtime" | "lint" | "test";
  message: string;
  file?: string;
  line?: number;
  column?: number;
  endLine?: number;
  endColumn?: number;
  code?: string;
}
export function uniqueDiagnostics(list: CodeDiagnostic[]) {
  return list
    .filter(
      (d, i) =>
        list.findIndex(
          (other) =>
            other.message === d.message &&
            other.file === d.file &&
            other.line === d.line &&
            other.column === d.column &&
            other.source === d.source,
        ) === i,
    )
    .slice(0, 40);
}
const clean = (text: string) =>
  text.replace(/\u001b\[[0-9;]*m/g, "").slice(0, 64000);
const basename = (file: string) => file.split(/[\\/]/).at(-1);
export function parseCodeDiagnostics(
  output: string,
  source: CodeDiagnostic["source"] = "compiler",
): CodeDiagnostic[] {
  const lines = clean(output).split("\n"),
    found: CodeDiagnostic[] = [];
  for (let i = 0; i < lines.length; i++) {
    const text = lines[i];
    // GCC/G++, javac, tsc and the normalized browser worker stack.
    let m = text.match(
      /^(.+?\.(?:c|cc|cpp|cxx|h|hpp|java|js|ts|tsx|py|sql))[:(](\d+)(?:[:,](\d+))?\)?\s*:\s*(?:(fatal error|error|warning|note)(?:\s+(TS\d+))?:\s*)?(.+)$/,
    );
    if (m && !/^\s*at\s/.test(text)) {
      found.push({
        file: basename(m[1]),
        line: +m[2],
        ...(m[3] ? { column: +m[3] } : {}),
        severity:
          m[4] === "warning" ? "warning" : m[4] === "note" ? "info" : "error",
        source,
        message: m[6],
        ...(m[5] ? { code: m[5] } : {}),
      });
      continue;
    }
    m = text.match(/^\s*File "([^"]+)", line (\d+)/);
    if (m) {
      const error = lines
        .slice(i + 1)
        .find((l) => /^\w*(?:Error|Exception):/.test(l.trim()));
      if (error) {
        // Python traceback's indentation is presentation, not a reliable column.
        found.push({
          file: basename(m[1]),
          line: +m[2],
          source: /SyntaxError|IndentationError|TabError/.test(error)
            ? "compiler"
            : "runtime",
          severity: "error",
          message: error.trim(),
        });
      }
      continue;
    }
    m = text.match(
      /\bat\s+(?:[\w.$<>]+\()?([^\s()]+\.(?:java|js|ts)):(\d+)(?::(\d+))?\)?/,
    );
    if (m) {
      const error =
        lines
          .slice(0, i)
          .find((l) =>
            /(?:Error|Exception|ReferenceError|TypeError):/.test(l),
          ) || "Runtime exception";
      found.push({
        file: basename(m[1]),
        line: +m[2],
        ...(m[3] ? { column: +m[3] } : {}),
        source: "runtime",
        severity: "error",
        message: error.trim(),
      });
    }
  }
  if (!found.length && clean(output).trim()) {
    const message =
      lines.find((l) =>
        /error|exception|fault|exceeded|division by zero/i.test(l),
      ) || lines.find((l) => l.trim())!;
    found.push({
      severity: "error",
      source,
      message: message.trim().slice(0, 2000),
    });
  }
  const seen = new Set<string>();
  return found
    .filter((d) => {
      const key = [d.file, d.line, d.column, d.message, d.severity].join(":");
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 40);
}
export function diagnosticLocation(
  d: CodeDiagnostic,
  source: string,
  language: string,
) {
  const extensions: Record<string, string[]> = {
    c: ["c"],
    cpp: ["cpp", "cc", "cxx"],
    java: ["java"],
    python: ["py"],
    javascript: ["js"],
    typescript: ["ts", "tsx"],
    sql: ["sql"],
  };
  // Never underline a library/header or a line outside this source snapshot.
  if (
    !d.line ||
    !Number.isInteger(d.line) ||
    d.line < 1 ||
    d.line > source.split("\n").length
  )
    return undefined;
  if (
    d.file &&
    !extensions[language]?.some((ext) =>
      new RegExp(`^(?:main|Main|solution|Solution)\\.${ext}$`).test(d.file!),
    )
  )
    return undefined;
  const lines = source.split("\n"),
    column = Math.max(1, Math.min(d.column || 1, lines[d.line - 1].length + 1));
  return { line: d.line, column };
}
const expectsSemicolon = (message: string) =>
  /expected.*(?:['‘’];['‘’]|semicolon)|['‘’];['‘’] expected/i.test(
    message.split(/\bbefore\b/)[0],
  );
export function diagnosticExplanation(d: CodeDiagnostic) {
  if (expectsSemicolon(d.message))
    return "The compiler expected a semicolon here. Check the end of this statement and the preceding statement; compilers sometimes report the point where parsing became impossible.";
  if (/undeclared|not declared|cannot find symbol|not defined/i.test(d.message))
    return "This name is not available in this scope. Check spelling, where it is declared, and whether the needed import or header is present.";
  if (/IndexError|out of (?:bounds|range)/i.test(d.message))
    return "An index is outside the available elements. Check the collection length and loop boundaries before accessing it.";
  if (/segmentation|SIGSEGV|null.*(?:reference|pointer)/i.test(d.message))
    return "Likely runtime problem: the program accessed invalid memory. Check pointer initialization, array bounds and object lifetimes. An exact source line requires a trace from the runner.";
  if (/zero/i.test(d.message))
    return "Check whether a divisor can be zero before dividing. The reported trace, if present, identifies the operation that failed.";
  if (/time.*limit/i.test(d.message))
    return "The execution time limit was reached. Check loop termination and the amount of work for the input size.";
  return d.source === "test"
    ? "The program ran, but its output differs from the public expected result. Check the supplied input and compare the two outputs."
    : "Use the original diagnostic below to check the reported operation, syntax and names. Mentor AI can explain it further using this diagnostic and your source.";
}
export interface SuggestedCodeFix {
  before: string;
  after: string;
  line: number;
  original: string;
  replacement: string;
}
/** Deliberately narrow: a single unambiguous, one-line C/C++ statement. */
export function suggestedCodeFix(
  d: CodeDiagnostic,
  source: string,
  language: string,
): SuggestedCodeFix | undefined {
  if (
    !["c", "cpp"].includes(language) ||
    !expectsSemicolon(d.message) ||
    !diagnosticLocation(d, source, language)
  )
    return;
  const lines = source.split("\n");
  for (const line of [d.line! - 1, d.line!]) {
    const original = lines[line - 1];
    if (
      !original ||
      !/^\s*(?:(?:printf|puts|scanf)\([^;{}]*\)|(?:int|long long|double|float|char)\s+[a-zA-Z_]\w*(?:\s*=\s*[-\d]+)?)\s*$/.test(
        original,
      )
    )
      continue;
    const replacement = original.trimEnd() + ";";
    const updated = [...lines];
    updated[line - 1] = replacement;
    return {
      before: source,
      after: updated.join("\n"),
      line,
      original,
      replacement,
    };
  }
}
