import assert from "node:assert/strict";
import type { Page, Route } from "playwright-core";
export async function runSmartPracticeChecks(page: Page, base: string) {
  console.log(
    "Smart practice QA: diagnostics, explicit fixes, GitHub and Codeforces",
  );
  await page.goto(`${base}/?screen=practice&problem=sum-from-one-to-n`);
  const languages = page.getByRole("combobox", {
      name: "Language",
      exact: true,
    }),
    editor = page.getByLabel("Code editor", { exact: true }),
    problems = page.getByRole("region", { name: "Problems", exact: true });
  await languages.selectOption("c");
  const source =
    '#include <stdio.h>\n\nint main(void) {\n    printf("Hello")\n    return 0;\n}\n';
  let mode = "compiler";
  const execution = async (route: Route) => {
    const p = route.request().postDataJSON();
    const result = {
      status: "completed",
      mode: p.mode,
      stdout: "",
      stderr: "",
      compilerOutput: "",
      exitCode: 1,
      ...(mode === "compiler"
        ? {
            verdict: "Compilation Error",
            compilerOutput: "main.c:5:5: error: expected ';' before 'return'",
          }
        : mode === "multiple"
          ? {
              verdict: "Compilation Error",
              compilerOutput:
                "main.c:5:5: error: expected ';' before 'return'\nmain.c:5:5: error: expected ';' before 'return'\nmain.c:4:2: error: 'total' undeclared",
            }
          : mode === "runtime"
            ? { verdict: "Runtime Error", stderr: "Segmentation fault" }
            : {
                exitCode: 0,
                stdout: "10\n",
                testsPassed: 0,
                testsTotal: 3,
                testsExecuted: 3,
                publicCases: [
                  {
                    index: 0,
                    label: "Sample 1",
                    passed: false,
                    expectedStdout: "15\n",
                    stdout: "10\n",
                  },
                ],
              }),
    };
    await route.fulfill({ json: { result } });
  };
  await page.route("**/api/code-execution", execution);
  await editor.fill(source);
  await page.getByRole("button", { name: "Run code", exact: true }).click();
  await problems
    .getByRole("button", { name: "Go to Line 5", exact: true })
    .waitFor();
  assert.equal(await page.locator(".code-diagnostic-underline").count(), 1);
  assert.ok(
    (await page.locator(".code-gutter-error").getAttribute("title"))?.includes(
      "expected",
    ),
  );
  await page.setViewportSize({ width: 360, height: 900 });
  assert.equal(await page.locator(".code-diagnostic-underline").evaluate(el=>getComputedStyle(el).borderBottomStyle),"solid");
  await page.screenshot({path:".debug/learning-upgrade/screenshots/diagnostics-360.png"});
  assert.ok(
    await page.locator(".code-diagnostic-underline").evaluate((el) => {
      const textarea = document.querySelector("#practice-code")!,
        metrics = getComputedStyle(textarea),
        marker = getComputedStyle(el);
      return (
        Math.abs(
          parseFloat(marker.top) -
            (parseFloat(metrics.paddingTop) +
              4 * parseFloat(metrics.lineHeight)),
        ) < 1 &&
        getComputedStyle(el.parentElement!).fontSize === metrics.fontSize
      );
    }),
    "mobile markers align with the actual editor padding and font",
  );
  await page.setViewportSize({ width: 1440, height: 1000 });
  await problems
    .getByRole("button", { name: "Go to Line 5", exact: true })
    .click();
  assert.ok(
    await editor.evaluate(
      (el: HTMLTextAreaElement) =>
        document.activeElement === el &&
        el.value.slice(0, el.selectionStart).split("\n").length === 5,
    ),
  );
  assert.equal(
    await editor.inputValue(),
    source,
    "navigation never changes code",
  );
  await problems.getByRole("button", { name: "Explain", exact: true }).click();
  const tutor = page.getByRole("region", {
    name: "Ask DevMentor AI",
    exact: true,
  });
  await tutor
    .getByRole("button", { name: "Send question", exact: true })
    .click();
  await page.waitForFunction(() =>
    Reflect.get(window, "__AUDIT_TUTOR_REQUESTS__")
      ?.at(-1)
      ?.message.includes("authoritative compiler diagnostic"),
  );
  await tutor
    .getByRole("log")
    .getByText(/Tutor fixture:/)
    .last()
    .waitFor();
  const ai = await page.evaluate(() =>
    Reflect.get(window, "__AUDIT_TUTOR_REQUESTS__").at(-1),
  );
  assert.equal(ai.context.diagnostics[0].line, 5);
  assert.equal(ai.context.diagnostics[0].column, 5);
  assert.ok(ai.message.includes("line 5"));
  assert.ok(!JSON.stringify(ai.context).includes("hiddenInputs"));
  await problems
    .getByRole("button", { name: "Show Suggested Fix", exact: true })
    .click();
  let modal = page.getByRole("dialog", {
    name: "Review suggested fix",
    exact: true,
  });
  await modal.getByText(/\+.*printf\("Hello"\);/).waitFor();
  assert.equal(await editor.inputValue(), source);
  await modal.getByRole("button", { name: "Cancel", exact: true }).click();
  assert.equal(await editor.inputValue(), source);
  await problems
    .getByRole("button", { name: "Show Suggested Fix", exact: true })
    .click();
  await modal
    .getByRole("button", { name: "Apply Suggested Fix", exact: true })
    .click();
  assert.ok((await editor.inputValue()).includes('printf("Hello");'));
  assert.equal(
    await page.locator(".code-diagnostic-underline").count(),
    0,
    "old source markers cleared",
  );
  await editor.fill(source);
  mode = "multiple";
  await page.getByRole("button", { name: "Run code", exact: true }).click();
  await problems.getByText("'total' undeclared", { exact: true }).waitFor();
  assert.equal(await problems.locator("article").count(), 2);
  mode = "runtime";
  await page.getByRole("button", { name: "Run code", exact: true }).click();
  await problems.getByText("Segmentation fault", { exact: true }).waitFor();
  assert.equal(
    await problems.getByRole("button", { name: /Go to Line/ }).count(),
    0,
  );
  mode = "tests";
  await page
    .getByRole("button", { name: "Run Public Tests", exact: true })
    .click();
  const publicTests = page.getByRole("region", { name: "Public test results" });
  await publicTests.getByText("Sample 1 ✗ Failed", { exact: true }).click();
  await publicTests
    .getByRole("button", { name: "Explain Test Failure", exact: true })
    .click();
  await page.waitForFunction(() =>
    [...document.querySelectorAll("textarea")].some((el) =>
      el.value.includes("Explain public test failure"),
    ),
  );
  const prompt = await tutor
    .getByLabel("Ask anything about this topic")
    .inputValue();
  assert.ok(prompt.includes("public test failure"));
  assert.equal(await editor.inputValue(), source);
  await page.unroute("**/api/code-execution", execution);

  await languages.selectOption("javascript");
  await editor.fill("const x = ;");
  await page.getByRole("button", { name: "Run Samples", exact: true }).click();
  await problems
    .getByRole("button", { name: "Go to Line 1", exact: true })
    .waitFor();
  assert.ok((await problems.innerText()).includes("Expression expected"));
  await editor.fill("function sumToN(n) {\n  return missingValue.name;\n}");
  await page.getByRole("button", { name: "Run Samples", exact: true }).click();
  await problems
    .getByRole("button", { name: "Go to Line 2", exact: true })
    .first()
    .waitFor();
  assert.ok((await problems.innerText()).includes("ReferenceError"));
  await editor.fill("const x = ;");
  await page.getByRole("button", { name: "Run Samples", exact: true }).click();
  await problems
    .getByRole("button", { name: "Go to Line 1", exact: true })
    .waitFor();
  assert.ok(
    !(await problems.innerText()).includes("ReferenceError"),
    "an old runtime result must not mark new syntax-error source",
  );
  await languages.selectOption("typescript");
  await editor.fill("const answer: number = ;");
  await page.getByRole("button", { name: "Run Samples", exact: true }).click();
  await problems
    .getByRole("button", { name: "Go to Line 1", exact: true })
    .waitFor();
  await languages.selectOption("c");
  await editor.fill(source.replace('printf("Hello")', 'printf("Hello");'));

  let pushed: any,
    conflict = true,
    protectedBranch = false;
  const integration = async (route: Route) => {
    const action = new URL(route.request().url()).pathname.split(
        "/api/integrations/",
      )[1],
      p = route.request().postDataJSON();
    let data: any,
      status = 200;
    if (action === "github/status")
      data = { configured: true, connected: true, login: "fixture-learner" };
    else if (action === "github/repositories")
      data = {
        repositories: [
          {
            fullName: "learner/practice",
            defaultBranch: "main",
            private: false,
          },
        ],
      };
    else if (action === "github/branches")
      data = { branches: ["main", "practice"] };
    else if (action === "github/preview")
      data = { sha: conflict ? "existing-sha" : null };
    else if (action === "github/push") {
      pushed = p;
      if (protectedBranch && !p.createPr) {
        status = 409;
        data = {
          error: "The branch rejected this commit.",
          reason: "protected_branch",
        };
      } else
        data = {
          fileUrl: "https://github.com/learner/practice/blob/main/" + p.path,
          path: p.path,
          branch: p.createPr ? "devmentor/fixture" : "main",
          ...(p.createPr
            ? { prUrl: "https://github.com/learner/practice/pull/1" }
            : {}),
        };
    } else if (action === "codeforces/profile")
      data = {
        handle: "fixture-learner",
        rank: "pupil",
        rating: 1300,
        url: "https://codeforces.com/profile/fixture-learner",
        ownershipVerified: false,
      };
    else if (action === "codeforces/problem")
      data = {
        mapping: p.mapping,
        name: "Watermelon",
        contestName: "Codeforces Beta Round 4",
        url: "https://codeforces.com/contest/4/problem/A",
      };
    else if (action === "codeforces/submissions")
      data = {
        supportsSubmission: false,
        submissions: [
          {
            id: 123,
            contestId: 4,
            problemIndex: "A",
            creationTimeSeconds: Math.floor(Date.now() / 1000),
            programmingLanguage: "GNU C17",
            verdict: "OK",
            timeConsumedMillis: 46,
            memoryConsumedBytes: 0,
            url: "https://codeforces.com/contest/4/submission/123",
          },
        ],
      };
    else throw new Error("Unexpected integration " + action);
    await route.fulfill({ status, json: data });
  };
  await page.route("**/api/integrations/**", integration);
  await page.getByText("Publish solution", { exact: true }).click();
  await page
    .getByRole("button", { name: "Push to GitHub", exact: true })
    .click();
  modal = page.getByRole("dialog", {
    name: "Push solution to GitHub",
    exact: true,
  });
  await modal.getByLabel("GitHub repository").selectOption("learner/practice");
  await modal.getByRole("button", { name: "Review push", exact: true }).click();
  await modal
    .getByText("A solution already exists at this path.", { exact: true })
    .waitFor();
  assert.ok(
    await modal.getByRole("button", { name: "Push", exact: true }).isDisabled(),
  );
  assert.equal(Boolean(pushed), false);
  await modal
    .getByRole("button", { name: "Create New Version", exact: true })
    .click();
  await modal.getByRole("button", { name: "Push", exact: true }).click();
  await modal.getByText("✓ Pushed successfully", { exact: true }).waitFor();
  assert.equal(pushed.source, await editor.inputValue());
  assert.equal(pushed.conflict, "version");
  assert.equal(pushed.expectedSha, "existing-sha");
  assert.ok(!("hiddenTests" in pushed));
  await modal.getByRole("button", { name: "Close", exact: true }).click();
  conflict = false;
  protectedBranch = true;
  await page
    .getByRole("button", { name: "Push to GitHub", exact: true })
    .click();
  await modal.getByLabel("GitHub repository").selectOption("learner/practice");
  await modal.getByRole("button", { name: "Review push", exact: true }).click();
  await modal.getByRole("button", { name: "Push", exact: true }).click();
  await modal.getByText(/explicitly choose a new branch/).waitFor();
  await modal
    .getByRole("button", { name: "Create branch & pull request", exact: true })
    .click();
  await modal
    .getByRole("link", { name: "View pull request", exact: true })
    .waitFor();
  assert.equal(pushed.createPr, true);
  await modal.getByRole("button", { name: "Close", exact: true }).click();

  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page
    .getByRole("button", { name: "Submit to Codeforces", exact: true })
    .click();
  modal = page.getByRole("dialog", {
    name: "Submit to Codeforces",
    exact: true,
  });
  await modal.getByLabel("Codeforces handle").fill("fixture-learner");
  await modal
    .getByRole("button", { name: "Link public profile", exact: true })
    .click();
  await modal.getByText("fixture-learner", { exact: true }).waitFor();
  await modal.getByLabel("Codeforces contest ID").fill("4");
  await modal.getByLabel("Codeforces problem index").fill("A");
  await modal
    .getByRole("button", { name: "Verify problem on Codeforces", exact: true })
    .click();
  await modal
    .getByRole("link", { name: "View on Codeforces", exact: true })
    .waitFor();
  assert.equal(
    await modal
      .getByRole("link", { name: "Open Codeforces", exact: true })
      .getAttribute("href"),
    "https://codeforces.com/contest/4/submit?problemIndex=A",
  );
  // Avoid navigating the real Codeforces service during a fixture test. Verify
  // the actual browser open/copy actions while retaining an inert blank tab.
  await page.evaluate(() => {
    window.open = ((...args: any[]) => {
      Object.assign(window, { __AUDIT_OPENED__: args });
      const tab = {
        opener: null,
        location: {
          set href(value: string) {
            Object.assign(window, { __AUDIT_OPENED_DESTINATION__: value });
          },
        },
        close() {},
      };
      return tab;
    }) as any;
  });
  await modal
    .getByRole("button", { name: "Submit to Codeforces", exact: true })
    .click();
  await modal.getByText(/Your solution has been copied/).waitFor();
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    await editor.inputValue(),
  );
  assert.equal(
    await page.evaluate(() =>
      Reflect.get(window, "__AUDIT_OPENED_DESTINATION__"),
    ),
    "https://codeforces.com/contest/4/submit?problemIndex=A",
  );
  await modal
    .getByRole("button", { name: "Check Codeforces Result", exact: true })
    .click();
  await modal
    .getByRole("link", { name: "View Codeforces submission #123", exact: true })
    .waitFor();
  assert.ok((await modal.innerText()).includes("Accepted"));
  assert.ok((await modal.innerText()).includes("46 ms"));
  assert.ok((await modal.innerText()).includes("ownership are not verified"));
  for (const width of [1440, 768, 430, 390, 360]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
    assert.ok(
      await modal.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    );
  }
  await page.screenshot({
    path: ".debug/learning-upgrade/screenshots/codeforces-390.png",
    fullPage: true,
  });
  await modal.getByRole("button", { name: "Close", exact: true }).click();
  assert.equal(
    await editor.inputValue(),
    source.replace('printf("Hello")', 'printf("Hello");'),
  );
  await page.reload();
  await editor.waitFor();
  assert.ok((await editor.inputValue()).includes('printf("Hello");'));
  await page.unroute("**/api/integrations/**", integration);
  await page.setViewportSize({ width: 1440, height: 1000 });
  console.log(
    "Smart practice browser checks passed: GCC markers/navigation/multiple errors/stale clearing/fix consent; real JS/TS parser + JS runtime source mapping; public error actions; fixture GitHub conflict/exact source/protected PR; Codeforces mapping/clipboard/official link/public verdict; five mobile widths and refresh. External providers are controlled fixtures.",
  );
}
