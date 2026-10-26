import assert from "node:assert/strict";
import ts from "typescript-compiler";
import { inferTutorIntent } from "../src/utils/tutorPolicy";
import {
  parseCodeDiagnostics,
  diagnosticLocation,
  suggestedCodeFix,
  diagnosticExplanation,
} from "../src/utils/codeDiagnostics";
import {
  codeforcesLinks,
  codeforcesLanguage,
  matchCodeforcesSubmissions,
  type CompetitiveSubmission,
} from "../src/utils/competitivePlatforms";
import {
  createGitHubIntegration,
  validateGitHubTarget,
} from "../server/integrations/github";
import { createCodeforcesIntegration } from "../server/integrations/codeforces";
import { handlePracticeIntegration } from "../server/integrations/handler";
import { Readable } from "node:stream";
const c =
  '#include <stdio.h>\n\nint main(void) {\n    printf("Hello")\n    return 0;\n}\n';
const errors = parseCodeDiagnostics(
  "main.c:5:5: error: expected ';' before 'return'\nmain.c:5:5: error: expected ';' before 'return'\nmain.c:8:4: error: 'total' undeclared\nmain.c:4:1: warning: unused variable 'n'",
);
assert.equal(errors.length, 3);
assert.deepEqual(diagnosticLocation(errors[0], c, "c"), { line: 5, column: 5 });
assert.equal(
  diagnosticLocation(errors[1], c, "c"),
  undefined,
  "out-of-range compiler lines never get markers",
);
assert.ok(diagnosticExplanation(errors[0]).includes("preceding"));
const fix = suggestedCodeFix(errors[0], c, "c");
assert.equal(fix?.line, 4);
assert.equal(fix?.replacement, '    printf("Hello");');
assert.equal(fix?.before, c);
assert.ok(fix?.after.includes('printf("Hello");'));
assert.equal(suggestedCodeFix(errors[0], "if (x)\nreturn 1", "c"), undefined);
assert.equal(
  diagnosticLocation({ ...errors[0], file: "stdlib.h" }, c, "c"),
  undefined,
);
assert.equal(
  parseCodeDiagnostics("Segmentation fault", "runtime")[0].line,
  undefined,
);
const py = parseCodeDiagnostics(
  'Traceback (most recent call last):\n  File "main.py", line 3, in <module>\n    print(numbers[10])\nIndexError: list index out of range',
  "runtime",
);
assert.equal(py[0].line, 3);
assert.equal(py[0].source, "runtime");
assert.ok(py[0].message.includes("IndexError"));
const java = parseCodeDiagnostics(
  "Main.java:6: error: cannot find symbol\n  total++;",
);
assert.equal(java[0].line, 6);
assert.equal(java[0].column, undefined);
assert.equal(
  parseCodeDiagnostics(
    'Exception in thread "main" java.lang.ArithmeticException: / by zero\n\tat Main.main(Main.java:9)',
    "runtime",
  )[0].line,
  9,
);
assert.equal(
  parseCodeDiagnostics(
    "TypeError: bad object\n    at main.js:3:7",
    "runtime",
  )[0].column,
  7,
);
assert.equal(
  parseCodeDiagnostics("main.ts(2,11): error TS1005: Expression expected.")[0]
    .code,
  "TS1005",
);
assert.equal(
  inferTutorIntent("Explain this authoritative compiler diagnostic at line 5."),
  "debug",
);
for (const [source, file] of [
  ["const x = ;", "main.js"],
  ["const x: number = ;", "main.ts"],
]) {
  const d = ts.transpileModule(source, {
    fileName: file,
    reportDiagnostics: true,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
    },
  }).diagnostics!;
  assert.ok(d.length);
  assert.equal(d[0].file!.getLineAndCharacterOfPosition(d[0].start!).line, 0);
}
console.log(
  "Diagnostics: GCC/G++, javac/Java trace, Python trace, JS stack, real JS/TS compiler syntax, duplicate filtering, absent locations, safe semicolon preview and source bounds passed.",
);

const config = () => ({
  clientId: "test-client",
  clientSecret: "test-server-only-secret",
  callback: "https://runner.example.test/api/integrations/github/callback",
  appOrigin: "https://devblueprint-ai-abk-1022.web.app",
  privateRepos: false,
});
const files = new Map<string, { sha: string; content: string }>(),
  calls: Array<{ url: string; method: string; body: any; auth: string }> = [];
let protect = false,
  prFail = false;
const githubFetch: typeof fetch = async (input, init) => {
  const url = String(input),
    method = init?.method || "GET",
    body = init?.body ? JSON.parse(String(init.body)) : undefined,
    headers = new Headers(init?.headers);
  calls.push({ url, method, body, auth: headers.get("authorization") || "" });
  const send = (value: any, status = 200) =>
    Promise.resolve(
      new Response(JSON.stringify(value), {
        status,
        headers: { "Content-Type": "application/json" },
      }),
    );
  if (url === "https://github.com/login/oauth/access_token")
    return send({
      access_token: "server-only-oauth-value",
      token_type: "bearer",
    });
  if (url === "https://api.github.com/user") return send({ login: "learner" });
  if (url.includes("/applications/")) return send({}, 200);
  if (url.includes("/user/repos?"))
    return send([
      {
        full_name: "learner/practice",
        default_branch: "main",
        private: false,
        permissions: { push: true },
      },
      { full_name: "other/readonly", permissions: { push: false } },
    ]);
  if (url.includes("/branches?"))
    return send([{ name: "main" }, { name: "practice" }]);
  if (url.endsWith("/git/ref/heads/main"))
    return send({ object: { sha: "base-commit" } });
  if (url.endsWith("/git/refs")) {
    assert.equal(method, "POST");
    assert.ok(body.ref.startsWith("refs/heads/devmentor/"));
    return send({ ref: body.ref }, 201);
  }
  if (url.endsWith("/pulls"))
    return send(
      prFail
        ? { message: "denied" }
        : { html_url: "https://github.com/learner/practice/pull/1" },
      prFail ? 403 : 201,
    );
  if (url.includes("/contents/")) {
    const path = decodeURIComponent(
      new URL(url).pathname.split("/contents/")[1],
    );
    if (method === "GET") {
      const f = files.get(path);
      return f
        ? send({ ...f, type: "file" })
        : send({ message: "missing" }, 404);
    }
    assert.equal(method, "PUT");
    if (protect && body.branch === "main")
      return send({ message: "protected" }, 403);
    const previous = files.get(path);
    if (previous) assert.equal(body.sha, previous.sha);
    files.set(path, {
      sha: `sha-${calls.length}`,
      content: Buffer.from(body.content, "base64").toString(),
    });
    return send(
      {
        content: {
          html_url: `https://github.com/learner/practice/blob/${body.branch}/${path}`,
        },
      },
      201,
    );
  }
  if (url === "https://api.github.com/repos/learner/practice")
    return send({ permissions: { push: true } });
  throw new Error("Unexpected GitHub request " + url);
};
const gh = createGitHubIntegration(githubFetch, config),
  target = {
    repository: "learner/practice",
    branch: "main",
    path: "solutions/devmentor/sum.c",
    message: "solve: Sum From One to N",
  };
assert.equal(gh.status("owner").connected, false);
assert.throws(() => gh.connect("owner", "https://attacker.example/callback"));
const auth = gh.connect(
  "owner",
  "https://devblueprint-ai-abk-1022.web.app/?screen=practice&problem=sum-from-one-to-n",
);
const authorize = new URL(auth.url);
assert.equal(authorize.origin, "https://github.com");
assert.equal(authorize.searchParams.get("scope"), "public_repo");
assert.ok(!auth.url.includes("test-server-only-secret"));
const state = authorize.searchParams.get("state")!;
await assert.rejects(() => gh.callback("incorrect", "code"));
assert.ok((await gh.callback(state, "code")).includes("github=connected"));
await assert.rejects(
  () => gh.callback(state, "code"),
  "OAuth state is single use",
);
assert.equal(gh.status("owner").login, "learner");
assert.equal(gh.status("another-user").connected, false);
await assert.rejects(() => gh.repositories("another-user"));
assert.equal((await gh.repositories("owner")).repositories.length, 1);
assert.deepEqual((await gh.branches("owner", target.repository)).branches, [
  "main",
  "practice",
]);
for (const path of [
  ".env",
  "solutions/.env",
  "solutions/../secret.c",
  ".github/workflows/test.yml",
  "solutions/id.json",
  "solutions/.secret.c",
])
  assert.throws(() => validateGitHubTarget({ ...target, path }));
assert.deepEqual(await gh.preview("owner", target), { sha: null });
await gh.push("owner", { ...target, source: c, expectedSha: null });
assert.equal(
  files.get(target.path)?.content,
  c,
  "exact reviewed source is committed",
);
const sha = files.get(target.path)!.sha;
await assert.rejects(
  () => gh.push("owner", { ...target, source: "changed", expectedSha: null }),
  (e: any) => e.reason === "file_conflict",
);
await assert.rejects(
  () =>
    gh.push("owner", {
      ...target,
      source: "changed",
      expectedSha: "stale",
      conflict: "replace",
    }),
  (e: any) => e.reason === "file_conflict",
);
await gh.push("owner", {
  ...target,
  source: c + "// revised\n",
  expectedSha: sha,
  conflict: "replace",
});
assert.equal(files.get(target.path)?.content, c + "// revised\n");
const version = await gh.push("owner", {
  ...target,
  source: c,
  conflict: "version",
});
assert.notEqual(version.path, target.path);
assert.equal(files.get(target.path)?.content, c + "// revised\n");
protect = true;
await assert.rejects(
  () => gh.push("owner", { ...target, path: "solutions/new.c", source: c }),
  (e: any) => e.reason === "protected_branch",
);
const pr = await gh.push("owner", {
  ...target,
  path: "solutions/pr.c",
  source: c,
  createPr: true,
});
assert.ok(pr.prUrl);
assert.ok(pr.branch.startsWith("devmentor/"));
prFail = true;
const partial = await gh.push("owner", {
  ...target,
  path: "solutions/pr-partial.c",
  source: c,
  createPr: true,
});
assert.ok(partial.prError);
assert.ok(partial.fileUrl);
await assert.rejects(() =>
  gh.push("owner", { ...target, source: "-----BEGIN PRIVATE KEY-----" }),
);
assert.ok(!JSON.stringify(gh.status("owner")).includes("oauth-value"));
await gh.disconnect("owner");
assert.equal(gh.status("owner").connected, false);
assert.ok(
  calls.some((c) => c.method === "DELETE" && c.url.includes("/applications/")),
);
assert.ok(!calls.some((c) => c.body?.force));
console.log(
  "GitHub controlled provider: server-only OAuth, state replay/redirect checks, UID isolation, writable repositories, branches, exact source, conflict/SHA races, version copy, protected branch PR, partial PR error, disconnect/revoke and path/credential restrictions passed. No real account or repository was modified.",
);

const mapping = {
  platform: "codeforces" as const,
  contestId: 4,
  problemIndex: "A",
};
assert.equal(
  codeforcesLinks(mapping).submit,
  "https://codeforces.com/contest/4/submit?problemIndex=A",
);
assert.throws(() => codeforcesLinks({ ...mapping, problemIndex: "../" }));
assert.ok(codeforcesLanguage("c")!.matches("GNU C17"));
assert.ok(!codeforcesLanguage("c")!.matches("GNU C++17"));
assert.ok(codeforcesLanguage("cpp")!.matches("GNU C++20 (64)"));
assert.ok(codeforcesLanguage("python")!.matches("PyPy 3-64"));
assert.equal(codeforcesLanguage("typescript"), undefined);
const cfCalls: string[] = [];
const cf = createCodeforcesIntegration(async (input) => {
  const url = String(input);
  cfCalls.push(url);
  assert.equal(new URL(url).origin, "https://codeforces.com");
  const result = url.includes("user.info")
    ? [{ handle: "learner", rank: "pupil", rating: 1300 }]
    : url.includes("contest.standings")
      ? {
          contest: { name: "Codeforces Beta Round 4" },
          problems: [{ index: "A", name: "Watermelon", rating: 800 }],
        }
      : [
          {
            id: 123,
            problem: { contestId: 4, index: "A" },
            creationTimeSeconds: 100,
            programmingLanguage: "GNU C17",
            verdict: "OK",
            timeConsumedMillis: 46,
            memoryConsumedBytes: 0,
          },
        ];
  return new Response(JSON.stringify({ status: "OK", result }), {
    headers: { "Content-Type": "application/json" },
  });
});
assert.equal(cf.supportsSubmission, false);
assert.ok(!("submitSolution" in cf));
assert.equal((await cf.profile("learner")).ownershipVerified, false);
assert.equal((await cf.problem(mapping)).name, "Watermelon");
const submissions = await cf.submissions("learner");
assert.equal(submissions[0].verdict, "OK");
assert.equal(submissions[0].timeConsumedMillis, 46);
await cf.submissions("learner");
assert.equal(cfCalls.length, 3, "cache avoids duplicate official API requests");
assert.equal(
  matchCodeforcesSubmissions(submissions, mapping, "c", 99).length,
  1,
);
assert.equal(
  matchCodeforcesSubmissions(submissions, mapping, "cpp", 99).length,
  0,
);
assert.equal(
  matchCodeforcesSubmissions(submissions, mapping, "c", 101).length,
  0,
);
assert.equal(
  matchCodeforcesSubmissions([...submissions, ...submissions], mapping, "c", 99)
    .length,
  2,
  "ambiguous matches remain ambiguous",
);
await assert.rejects(() => cf.profile("https://attacker.invalid"));
console.log(
  "Codeforces public provider adapter: fixed official origin, rate spacing/cache, profile, verified 4A mapping, real-shaped verdicts, language families, time windows, uncertain matches and unsupported programmatic submission passed.",
);

let ip = 1;
async function route(
  path: string,
  body: unknown,
  authenticate: any = async () => ({ uid: "owner" }),
  method = "POST",
) {
  const req = Readable.from([JSON.stringify(body)]) as any;
  req.method = method;
  req.url = path;
  req.headers = {};
  req.socket = { remoteAddress: `192.0.2.${ip++}` };
  let status = 200,
    raw = "",
    headers: Record<string, unknown> = {};
  const res: any = {
    setHeader: (k: string, v: unknown) => {
      headers[k] = v;
    },
    set statusCode(n: number) {
      status = n;
    },
    get statusCode() {
      return status;
    },
    end: (text: string) => {
      raw = text || "";
    },
  };
  await handlePracticeIntegration(req, res, {
    authenticate,
    github: gh,
    codeforces: cf,
  });
  return { status, body: raw ? JSON.parse(raw) : undefined, headers };
}
assert.equal(
  (await route("/api/integrations/github/status", {})).body.connected,
  false,
);
assert.equal(
  (await route("/api/integrations/github/status", {}, async () => null)).status,
  401,
);
assert.equal(
  (await route("/api/integrations/github/status", {}, undefined, "GET")).status,
  405,
);
assert.equal(
  (await route("/api/integrations/codeforces/submit", {})).status,
  404,
);
assert.equal(
  (
    await route("/api/integrations/codeforces/submissions", {
      handle: "learner",
    })
  ).body.supportsSubmission,
  false,
);
assert.equal(
  (await route("/api/integrations/github/status", "x".repeat(100001))).status,
  413,
);
console.log(
  "Integration HTTP boundary: authentication, methods, payload limits, supported routes, public-only CF contract passed.",
);
