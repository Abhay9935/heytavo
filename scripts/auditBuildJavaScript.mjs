import ts from "typescript-compiler";
import { readdir, readFile, mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
const files = (await readdir("dist/assets")).filter((f) => f.endsWith(".js"));
const findings = [];
let patternEvaluationMethods = 0;
for (const file of files) {
  const text = await readFile(`dist/assets/${file}`, "utf8");
  const tree = ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.JS,
  );
  const visit = (node) => {
    if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
      const expression = node.expression;
      if (
        ts.isIdentifier(expression) &&
        ["eval", "Function"].includes(expression.text)
      )
        findings.push({
          file,
          kind: expression.text,
          line: tree.getLineAndCharacterOfPosition(node.getStart()).line + 1,
        });
      if (
        ts.isIdentifier(expression) &&
        ["setTimeout", "setInterval"].includes(expression.text) &&
        node.arguments?.[0] &&
        (ts.isStringLiteralLike(node.arguments[0]) ||
          ts.isTemplateExpression(node.arguments[0]))
      )
        findings.push({
          file,
          kind: "string-timer",
          line: tree.getLineAndCharacterOfPosition(node.getStart()).line + 1,
        });
      if (
        ts.isPropertyAccessExpression(expression) &&
        expression.name.text === "eval"
      )
        patternEvaluationMethods++;
    }
    ts.forEachChild(node, visit);
  };
  visit(tree);
}
const result = {
  filesScanned: files.length,
  directDynamicEvaluation: findings,
  memberEvalCalls: patternEvaluationMethods,
  note: "Member methods named eval are not global string evaluation. RE2JS Prefilter.eval is documented in SECURITY_AUDIT_FINAL.md. This static check is not a complete alias/dataflow analysis.",
};
await mkdir(".debug/security", { recursive: true });
await writeFile(
  ".debug/security/built-script-audit.json",
  JSON.stringify(result, null, 2),
);
assert.equal(
  findings.length,
  0,
  "Production assets must not introduce direct eval, Function construction or string timers. Review the recorded source locations.",
);
console.log(
  `Built JavaScript checked: ${files.length} assets, no direct eval/Function/string timers. ${patternEvaluationMethods} member eval calls remain for source review; none were renamed or suppressed.`,
);
