import ts from "typescript-compiler";
// Isolated parser, never executes learner code. Loaded only when JS/TS is run.
self.onmessage = (
  event: MessageEvent<{ source: string; language: string }>,
) => {
  const { source, language } = event.data;
  const file = language === "typescript" ? "main.ts" : "main.js";
  const parsed = ts.transpileModule(source, {
    fileName: file,
    reportDiagnostics: true,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      allowJs: true,
    },
  });
  self.postMessage(
    (parsed.diagnostics || [])
      .filter((d) => d.category === ts.DiagnosticCategory.Error)
      .map((d) => {
        const start =
          d.file && d.start !== undefined
            ? d.file.getLineAndCharacterOfPosition(d.start)
            : undefined;
        return {
          severity: "error",
          source: "compiler",
          file,
          code: `TS${d.code}`,
          message: ts.flattenDiagnosticMessageText(d.messageText, "\n"),
          ...(start
            ? { line: start.line + 1, column: start.character + 1 }
            : {}),
        };
      }),
  );
};
