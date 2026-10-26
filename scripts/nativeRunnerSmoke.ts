import {
  practiceProblems,
  practiceLanguages,
} from "../src/data/academy/practiceCatalog";
import { nativeProblemForLanguage } from "../src/data/academy/native/legacySupport";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { EventEmitter } from "node:events";
import type { IncomingMessage, ServerResponse } from "node:http";
import { nativePracticeProblems } from "../src/data/academy/native/practice";
import {
  createNativeSuite,
  referenceNativeOutput,
} from "../server/native/suites";
import {
  createJudge0Runner,
  decodeJudge0Response,
  judge0Limits,
  cleanCompilerDiagnostic,
  validateJudge0Config,
} from "../server/native/judge0";
import {
  validateExecutionRequest,
  validateExecutionResult,
  type ExecutionResult,
} from "../src/services/executionTypes";
import {
  editorLanguages,
  chooseEditorLanguage,
  cTemplates,
  executionEndpoint,
} from "../src/utils/nativeEditor";
import { tokenizeCode } from "../src/utils/codeTokens";
import {
  nextNativePracticeProgress,
  solvedProblemIdsForLanguage,
} from "../src/utils/practiceProgress";
import { handleCodeExecutionRequest } from "../server/codeExecutionHandler";
assert.deepEqual(
  editorLanguages.map((l) => l.id),
  ["javascript", "python", "typescript", "java", "c", "cpp", "sql"],
);
assert.equal(editorLanguages.find((l) => l.id === "c")?.extension, ".c");
assert.equal(editorLanguages.find((l) => l.id === "c")?.compiler, "gcc");
assert.equal(editorLanguages.find((l) => l.id === "cpp")?.compiler, "g++");
assert.ok(cTemplates[0].code.includes("Hello, DevMentor!"));
assert.equal(chooseEditorLanguage(["c", "cpp"], undefined, "cpp"), "cpp");
assert.equal(chooseEditorLanguage(["c", "cpp"], "c", "cpp"), "c");
assert.equal(
  chooseEditorLanguage(["javascript", "python"], undefined, "c"),
  "javascript",
);
const source =
  '#include <stdio.h>\n/* words: return int */\nstruct Point { int x; };\nint main(void) { int n=0x2A; printf("%d", n + 1); return 0; }';
const tokens = tokenizeCode(source);
assert.equal(tokens.map((t) => t.text).join(""), source);
for (const name of [
  "token-directive",
  "token-keyword",
  "token-string",
  "token-number",
  "token-comment",
  "token-function",
  "token-variable",
  "token-operator",
])
  assert.ok(
    tokens.some((t) => t.className === name),
    name,
  );
assert.equal(executionEndpoint(undefined), "/api/code-execution");
assert.equal(
  executionEndpoint("https://runner.example/api/code-execution"),
  "https://runner.example/api/code-execution",
);
for (const url of [
  "http://runner.example/api/code-execution",
  "https://user:pass@runner.example/api/code-execution",
  "https://runner.example/api/code-execution?key=example",
  "https://runner.example/arbitrary",
])
  assert.throws(() => executionEndpoint(url));
assert.throws(() =>
  validateExecutionRequest({
    language: "c",
    source: " ",
    stdin: "",
    mode: "run",
  }),
);
assert.throws(() =>
  validateExecutionRequest({
    language: "python",
    source: "print(1)",
    stdin: "",
    mode: "run",
  }),
);
const request = validateExecutionRequest({
  language: "c",
  source: "int main(void){return 0;}",
  stdin: "",
  mode: "run",
  enable_network: true,
  compiler_options: "untrusted",
  memory_limit: 999999,
});
assert.ok(!("enable_network" in request));
const config = {
  url: "https://runner.example",
  authToken: "test-only-provider-token",
  isolationConfirmed: true,
};
for (const url of [
  "http://remote.example",
  "https://user:pass@runner.example",
  "https://runner.example?token=example",
])
  assert.throws(() => validateJudge0Config({ ...config, url }));
assert.throws(() =>
  validateJudge0Config({ ...config, isolationConfirmed: false }),
);
assert.equal(judge0Limits.enable_network, false);
assert.equal(judge0Limits.max_processes_and_or_threads, 16);
assert.ok(judge0Limits.memory_limit <= 128 * 1024);
assert.ok(judge0Limits.max_file_size * 1024 <= 64000);
const encoded = (s: string) => Buffer.from(s).toString("base64");
const completed = (stdout: string, status = 3) => ({
  status: { id: status },
  stdout: encoded(stdout),
  stderr: null,
  compile_output: null,
  exit_code: status === 3 ? 0 : null,
  time: "0.002",
});
assert.equal(decodeJudge0Response(completed("15\n")).stdout, "15\n");
assert.equal(
  decodeJudge0Response(completed("", 5)).verdict,
  "Time Limit Exceeded",
);
assert.equal(
  decodeJudge0Response(completed("", 6)).verdict,
  "Compilation Error",
);
assert.equal(decodeJudge0Response(completed("", 7)).verdict, "Runtime Error");
assert.equal(
  decodeJudge0Response(completed("", 8)).verdict,
  "Output Limit Exceeded",
);
assert.throws(() => decodeJudge0Response({ ...completed(""), exit_code: 9 }));
assert.throws(() => decodeJudge0Response(completed("", 13)));
assert.throws(() => decodeJudge0Response(completed("", 4)));
assert.throws(() => decodeJudge0Response({ ...completed(""), stdout: "%%%" }));
assert.equal(
  cleanCompilerDiagnostic("/tmp/request-secret/main.c:5:12: error: expected ;"),
  "main.c:5:12: error: expected ;",
);
for (const problem of nativePracticeProblems) {
  for (const sample of problem.stdinTests!)
    assert.equal(
      referenceNativeOutput(problem.id, sample.stdin),
      sample.expectedStdout,
      problem.id,
    );
  const suite = createNativeSuite(problem, true);
  assert.equal(suite.filter((t) => !t.public).length, 4);
  assert.equal(
    suite.filter((t) => t.public).length,
    problem.stdinTests!.length,
  );
  assert.equal(
    createNativeSuite(problem, false).length,
    problem.stdinTests!.length,
  );
}
let posts: any[] = [],
  polls = 0,
  hiddenFailure = false;
const mockFetch: typeof fetch = async (url, init) => {
  assert.equal(new URL(String(url)).origin, "https://runner.example");
  assert.equal(
    (init!.headers as Record<string, string>)["X-Auth-Token"],
    "test-only-provider-token",
  );
  if (init!.method === "POST") {
    const body = JSON.parse(String(init!.body));
    posts.push(body);
    assert.equal(body.enable_network, false);
    assert.equal(body.cpu_time_limit, 2);
    assert.equal(body.max_processes_and_or_threads, 16);
    assert.equal(body.max_file_size, 62);
    assert.ok(!("additional_files" in body));
    assert.ok(!("callback_url" in body));
    return Response.json({ token: `test-token-${posts.length}` });
  }
  polls++;
  const index =
    Number(new URL(String(url)).pathname.split("/").at(-1)!.split("-").at(-1)) -
    1;
  if (hiddenFailure && index === 2)
    return Response.json({
      ...completed("PRIVATE_HIDDEN_OUTPUT", 7),
      stderr: encoded("PRIVATE_HIDDEN_STDERR"),
    });
  const input = Buffer.from(posts[index].stdin, "base64").toString("utf8");
  const numbers = input.trim().split(/\s+/).filter(Boolean).map(Number);
  const stdout =
    (numbers.length === 1
      ? (numbers[0] * (numbers[0] + 1)) / 2
      : numbers.reduce((s, n) => s + n, 0)) + "\n";
  return Response.json(completed(stdout));
};
const runner = createJudge0Runner(config, mockFetch, async () => {});
const sum = nativePracticeProblems.find((p) => p.id === "DM9002")!;
const judged = await runner(
  { ...request, mode: "submit", problemId: sum.id },
  sum,
);
assert.equal(judged.verdict, "Accepted");
assert.equal(judged.testsTotal, 6);
assert.equal(judged.testsPassed, 6);
assert.equal(judged.publicCases!.length, 2);
assert.equal(posts.length, 6);
assert.ok(
  posts.every(
    (p) => p.language_id === 50 && p.compiler_options.includes("-std=c17"),
  ),
);
assert.ok(!JSON.stringify(judged).includes("test-only-provider-token"));
posts = [];
hiddenFailure = true;
const hidden = await runner(
  { ...request, mode: "submit", problemId: sum.id },
  sum,
);
assert.equal(hidden.verdict, "Runtime Error");
assert.ok(!JSON.stringify(hidden).includes("PRIVATE_HIDDEN"));
posts = [];
hiddenFailure = false;
const samples = await runner(
  { ...request, runPublicTests: true, problemId: sum.id },
  sum,
);
assert.equal(samples.mode, "run");
assert.equal(samples.verdict, undefined);
assert.equal(samples.testsTotal, 2);
assert.equal(posts.length, 2);
posts = [];
await runner({ ...request, language: "cpp", stdin: "5 10" });
assert.equal(posts[0].language_id, 54);
assert.ok(posts[0].compiler_options.includes("-std=c++17"));
const memory: ExecutionResult = {
  status: "completed",
  mode: "run",
  verdict: "Memory Limit Exceeded",
  stdout: "",
  stderr: "",
  compilerOutput: "",
  exitCode: null,
};
assert.equal(
  validateExecutionResult(memory, "run").verdict,
  "Memory Limit Exceeded",
);
assert.throws(() =>
  validateExecutionResult({ ...memory, verdict: "Accepted" }, "run"),
);
assert.throws(() =>
  validateExecutionResult(
    {
      ...memory,
      mode: "submit",
      verdict: "Accepted",
      exitCode: 0,
      testsPassed: 0,
      testsTotal: 6,
    },
    "submit",
  ),
);
const safe = validateExecutionResult(
  {
    ...judged,
    providerToken: "private-test-value",
    hiddenCases: [{ input: "private-case" }],
  },
  "submit",
);
assert.ok(!JSON.stringify(safe).includes("private-"));
let progress = nextNativePracticeProgress(undefined, "DM9002", "c", true);
progress = nextNativePracticeProgress(progress, "DM9002", "cpp", false);
assert.equal(progress.attempts, 2);
assert.ok(solvedProblemIdsForLanguage([progress], [], "c").has("DM9002"));
assert.ok(!solvedProblemIdsForLanguage([progress], [], "cpp").has("DM9002"));
progress = nextNativePracticeProgress(progress, "DM9002", "cpp", true);
assert.equal(progress.attempts, 3);
assert.ok(solvedProblemIdsForLanguage([progress], [], "cpp").has("DM9002"));
class ResponseFixture extends EventEmitter {
  statusCode = 200;
  body = "";
  writableEnded = false;
  setHeader() {}
  end(value = "") {
    this.body = value;
    this.writableEnded = true;
  }
}
async function api(body: unknown, authorized = true) {
  const req = Readable.from([
    JSON.stringify(body),
  ]) as unknown as IncomingMessage;
  Object.assign(req, {
    method: "POST",
    headers: {},
    socket: { remoteAddress: `fixture-${Math.random()}` },
  });
  const res = new ResponseFixture();
  await handleCodeExecutionRequest(req, res as unknown as ServerResponse, {
    authenticate: async () => {
      if (!authorized)
        throw Object.assign(new Error("Authentication required."), {
          statusCode: 401,
        });
      return { uid: `fixture-${Math.random()}` };
    },
  });
  return res;
}
assert.equal((await api(request, false)).statusCode, 401);
assert.equal((await api({ ...request, source: "" })).statusCode, 400);
assert.equal(
  (await api({ ...request, mode: "submit", problemId: "untrusted-problem" }))
    .statusCode,
  400,
);
console.log(
  "Native runner checks passed: language preservation, C templates/tokens, URL and request validation, strict Judge0 limits, real status mapping, all 32 reference suites, private hidden results, public runs vs submissions, separate compilers, atomic attempt/solved counts and authenticated API rejection. Provider responses are controlled test doubles.",
);

const legacySum = practiceProblems.find((p) => p.slug === "sum-from-one-to-n")!;
assert.deepEqual(legacySum.supportedLanguages, [
  "javascript",
  "python",
  "typescript",
  "java",
  "c",
  "cpp",
]);
assert.deepEqual(
  practiceLanguages,
  editorLanguages.map((l) => l.id),
);
assert.equal(legacySum.publicTests.length, 3);
assert.deepEqual(legacySum.runnableLanguages, ["javascript"]);
assert.ok(legacySum.starterCode.javascript!.includes("function sumToN"));
assert.ok(legacySum.starterCode.c!.includes("long long n"));
assert.ok(legacySum.starterCode.c!.includes('scanf("%lld", &n)'));
assert.ok(!legacySum.starterCode.c!.includes("n * (n + 1)"));
assert.equal(
  nativeProblemForLanguage(legacySum, "cpp"),
  undefined,
  "Legacy C++ capabilities must not change",
);
for (const p of practiceProblems.filter((p) => p.nativeExecution?.c)) {
  const native = nativeProblemForLanguage(p, "c")!;
  for (const test of native.stdinTests!)
    assert.equal(
      referenceNativeOutput(p.id, test.stdin),
      test.expectedStdout,
      p.id,
    );
  const suite = createNativeSuite(native, true);
  assert.equal(suite.filter((t) => !t.public).length, p.hiddenTestCount, p.id);
}
for (const id of ["DM0036", "DM0037", "DM9031"])
  assert.ok(
    !practiceProblems
      .find((p) => p.id === id)!
      .supportedLanguages.includes("c"),
    `${id} must not be enabled by a blanket C toggle`,
  );

posts = [];
hiddenFailure = false;
const actualLegacy = nativeProblemForLanguage(legacySum, "c")!;
const legacyJudgement = await runner(
  { ...request, mode: "submit", problemId: legacySum.id },
  actualLegacy,
);
assert.equal(legacyJudgement.verdict, "Accepted");
assert.equal(legacyJudgement.testsTotal, 8);
assert.equal(posts.length, 8);
assert.ok(posts.every((p) => p.language_id === 50));
console.log(
  "Legacy C compatibility checks passed for seven math problems, including DM0001 public+hidden judging and unchanged C++/JS contracts.",
);
