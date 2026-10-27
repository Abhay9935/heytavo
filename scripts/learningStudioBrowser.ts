import {runPracticeLayoutChecks} from './practiceLayoutBrowser';
import { runCDropdownChecks } from "./cDropdownBrowser";
import {runSmartPracticeChecks} from './smartPracticeBrowser';
import { nativeProblemForLanguage } from "../src/data/academy/native/legacySupport";
import { practiceProblems } from "../src/data/academy/practiceCatalog";
import { nativePracticeProblems } from "../src/data/academy/native/practice";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import type { Page } from "playwright-core";
export async function runLearningStudioChecks(page: Page, base: string) {
  page.setDefaultTimeout(15000);
  console.log("Learning QA: C lessons and playground");
  await mkdir(".debug/learning-upgrade/screenshots", { recursive: true });
  await page.goto(`${base}/?screen=learn&course=c`);
  await page
    .getByRole("heading", { name: "C Programming", exact: true })
    .waitFor();
  assert.equal(await page.locator(".course-modules button").count(), 16);
  await page
    .locator(".course-modules button")
    .filter({ hasText: "Pointers, Indirection" })
    .click();
  await page
    .getByRole("heading", {
      name: "Pointers, Indirection and Function Pointers",
      exact: true,
    })
    .waitFor();
  assert.ok(
    await page
      .getByRole("heading", { name: "Interview questions", exact: true })
      .count(),
  );
  await page
    .getByRole("button", { name: "Mark Lesson Complete", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Lesson Complete ✓", exact: true })
    .waitFor();
  await page.reload();
  await page
    .getByRole("button", { name: "Lesson Complete ✓", exact: true })
    .waitFor();
  await page
    .getByRole("button", { name: "Try It Yourself in the editor", exact: true })
    .click();
  await page
    .getByRole("heading", {
      name: "C Programming: Pointers, Indirection and Function Pointers",
      exact: true,
    })
    .waitFor();
  const editor = page.getByLabel("Code editor", { exact: true });
  assert.ok((await editor.inputValue()).includes("advance(&p)"));
  const initialC = await editor.inputValue();
  await page.getByText("C Quick Help & templates", { exact: true }).click();
  await page
    .getByLabel("Optional C template", { exact: true })
    .selectOption("input");
  assert.equal(
    await editor.inputValue(),
    initialC,
    "Selecting a template never silently replaces code",
  );
  await page
    .getByRole("button", { name: "Use this template", exact: true })
    .click();
  await page
    .getByRole("dialog", { name: "Replace current C code?" })
    .getByRole("button", { name: "Cancel", exact: true })
    .click();
  assert.equal(await editor.inputValue(), initialC);
  await page
    .getByRole("button", { name: "Use this template", exact: true })
    .click();
  await page
    .getByRole("dialog", { name: "Replace current C code?" })
    .getByRole("button", { name: "Replace current code", exact: true })
    .click();
  assert.ok((await editor.inputValue()).includes("scanf"));
  const cDraft = await editor.inputValue();
  await page
    .getByRole("combobox", { name: "Language", exact: true })
    .selectOption("cpp");
  await editor.fill("#include <iostream>\nint main(){std::cout << 99;}");
  await page
    .getByRole("combobox", { name: "Language", exact: true })
    .selectOption("c");
  assert.equal(
    await editor.inputValue(),
    cDraft,
    "C and C++ drafts remain separate",
  );
  await page.getByRole("button", { name: "Reset code", exact: true }).click();
  await page
    .getByRole("dialog", { name: "Reset editor code?" })
    .getByRole("button", { name: "Cancel", exact: true })
    .click();
  assert.equal(await editor.inputValue(), cDraft);

  await page.getByLabel("Program Input (stdin)", { exact: true }).fill("42\n");
  await page.route("**/api/code-execution", async (route) => {
    const payload = route.request().postDataJSON();
    await page.evaluate(
      (value) => Object.assign(window, { __AUDIT_EXECUTION_REQUEST__: value }),
      payload,
    );
    const mode = await page.evaluate(
      () => Reflect.get(window, "__AUDIT_EXECUTION_MODE__") || "unavailable",
    );
    if (mode === "unavailable")
      return route.fulfill({
        status: 503,
        json: { error: "Secure runner not connected" },
      });
    if (payload.runPublicTests) {
      const cases = nativeProblemForLanguage(
        practiceProblems.find((p) => p.id === payload.problemId),
        payload.language,
      )!.stdinTests!;
      return route.fulfill({
        json: {
          result: {
            status: "completed",
            mode: "run",
            stdout: cases[0].expectedStdout,
            stderr: "",
            compilerOutput: "",
            exitCode: 0,
            testsPassed: 1,
            testsTotal: cases.length,
            testsExecuted: cases.length,
            runtimeMs: 4,
            publicCases: cases.map((test, index) => ({
              index,
              label: test.label || `Sample ${index + 1}`,
              passed: index === 0,
              stdout: index === 0 ? test.expectedStdout : "999\n",
              expectedStdout: test.expectedStdout,
            })),
          },
        },
      });
    }
    if (mode === "invalid")
      return route.fulfill({
        json: {
          result: {
            status: "completed",
            mode: payload.mode,
            verdict: "Accepted",
          },
        },
      });
    const suppliedStdout = await page.evaluate(
      () => Reflect.get(window, "__AUDIT_EXECUTION_STDOUT__") || "42\n",
    );
    const total = payload.problemId === "DM0001" ? 8 : 10;
    const verdict =
      mode === "compile"
        ? "Compilation Error"
        : mode === "memory"
          ? "Memory Limit Exceeded"
          : mode === "output"
            ? "Output Limit Exceeded"
            : mode === "runtime"
              ? "Runtime Error"
              : mode === "timeout"
                ? "Time Limit Exceeded"
                : payload.mode === "submit"
                  ? "Accepted"
                  : undefined;
    return route.fulfill({
      json: {
        result: {
          status: "completed",
          mode: payload.mode,
          stdout: mode === "success" ? suppliedStdout : "",
          stderr:
            mode === "runtime"
              ? "Segmentation fault"
              : mode === "timeout"
                ? "Time limit exceeded"
                : "",
          compilerOutput:
            mode === "compile"
              ? `main.${payload.language === "c" ? "c" : "cpp"}:5:12: error: expected semicolon`
              : "",
          exitCode: mode === "success" ? 0 : 1,
          ...(verdict ? { verdict } : {}),
          ...(payload.mode === "submit"
            ? { testsPassed: total, testsTotal: total }
            : {}),
        },
      },
    });
  });
  await page.getByRole("button", { name: "Run code", exact: true }).click();
  await page
    .getByRole("status")
    .filter({ hasText: "sandbox runner is not connected" })
    .waitFor();
  assert.equal(await page.getByText("Accepted", { exact: true }).count(), 0);
  await editor.fill('#include <stdio.h>\nint main(void) { puts("42"); }');
  await page.getByRole("button", { name: "Save Draft", exact: true }).click();
  await page.getByRole("button", { name: "Copy code", exact: true }).click();
  await page.reload();
  await page.getByLabel("Code editor", { exact: true }).waitFor();
  assert.ok(
    (await editor.inputValue()).includes('puts("42")'),
    "Lesson editor draft survives refresh",
  );
  assert.equal(
    await page
      .getByLabel("Program Input (stdin)", { exact: true })
      .inputValue(),
    "42\n",
  );
  await page
    .getByRole("button", { name: "Ask Mentor AI", exact: true })
    .click();
  await page.getByRole("button", { name: "Give Hint", exact: true }).click();
  await page
    .getByRole("log", { name: "Tutor conversation" })
    .getByText(/Tutor fixture: hint/)
    .waitFor();
  let request = await page.evaluate(() =>
    Reflect.get(window, "__AUDIT_TUTOR_REQUESTS__").at(-1),
  );
  assert.equal(request.intent, "hint");
  assert.equal(request.context.language, "C");
  assert.ok(request.context.userCode.includes('puts("42")'));
  await page.waitForTimeout(1600);
  await page
    .getByRole("button", { name: "Explain Topic", exact: true })
    .click();
  await page
    .getByRole("log")
    .getByText(/Tutor fixture: topic/)
    .waitFor();
  await page.waitForTimeout(1600);
  await page
    .getByRole("button", { name: "Give Full Solution", exact: true })
    .click();
  await page
    .getByRole("log")
    .getByText(/Tutor fixture: solution/)
    .waitFor();
  request = await page.evaluate(() =>
    Reflect.get(window, "__AUDIT_TUTOR_REQUESTS__").at(-1),
  );
  assert.ok(request.conversation.length >= 4);
  await page.waitForTimeout(1600);
  await page.evaluate(() =>
    Object.assign(window, { __AUDIT_TUTOR_ERROR__: true }),
  );
  await page
    .getByRole("button", { name: "Debug My Code", exact: true })
    .click();
  await page
    .getByRole("alert")
    .filter({ hasText: /couldn.t connect|unavailable/ })
    .waitFor();
  await page.evaluate(() =>
    Object.assign(window, { __AUDIT_TUTOR_ERROR__: false }),
  );
  await page.waitForTimeout(1600);
  const usersBeforeRetry = await page.locator(".tutor-user").count();
  await page
    .getByRole("button", { name: "Retry last question", exact: true })
    .click();
  await page
    .getByRole("log")
    .getByText(/Tutor fixture: debug/)
    .waitFor();
  assert.equal(
    await page.locator(".tutor-user").count(),
    usersBeforeRetry,
    "Retry does not duplicate the user turn",
  );
  request = await page.evaluate(() =>
    Reflect.get(window, "__AUDIT_TUTOR_REQUESTS__").at(-1),
  );
  assert.equal(request.intent, "debug");
  assert.equal(
    request.conversation.at(-1).role,
    "assistant",
    "Pending question is not resent as history",
  );
  for (const [mode, support] of [
    ["setup", "AI_SETUP"],
    ["app-check", "AI_APP_CHECK"],
    ["quota", "AI_QUOTA"],
  ]) {
    await page.waitForTimeout(1600);
    await page.evaluate(
      (value) => Object.assign(window, { __AUDIT_TUTOR_ERROR__: value }),
      mode,
    );
    const answers = await page.locator(".tutor-assistant").count();
    await page
      .getByRole("button", { name: "Give Full Solution", exact: true })
      .click();
    await page.getByRole("alert").filter({ hasText: support }).waitFor();
    await page.getByText("Technical details",{exact:true}).click();
    await page
      .getByRole("link", {
        name: "Open Firebase configuration (project owner)",
        exact: true,
      })
      .waitFor();
    assert.equal(
      await page.locator(".tutor-assistant").count(),
      answers,
      "Failed provider requests never generate fake answers",
    );
    assert.ok(
      (
        await page
          .getByLabel("Ask anything about this topic", { exact: true })
          .inputValue()
      ).includes("explicitly request"),
    );
  }
  await page.evaluate(() =>
    Object.assign(window, { __AUDIT_TUTOR_ERROR__: false }),
  );
  await page.waitForTimeout(1600);
  const usersBeforeSolutionRetry = await page.locator(".tutor-user").count();
  await page
    .getByRole("button", { name: "Retry last question", exact: true })
    .click();
  await page.getByRole("alert").waitFor({ state: "detached" });
  await page.waitForFunction(
    () =>
      Reflect.get(window, "__AUDIT_TUTOR_REQUESTS__").at(-1).intent ===
      "solution",
  );
  assert.equal(
    await page.locator(".tutor-user").count(),
    usersBeforeSolutionRetry,
  );
  await page
    .getByRole("button", { name: "Close AI panel", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Back to practice bank", exact: false })
    .click();
  console.log("Learning QA: C++ execution and lesson links");
  await page.goto(
    `${base}/?screen=practice&language=cpp&topic=Vectors&problem=native-vector-end-native`,
  );
  await page
    .getByRole("heading", { name: "Vector End Operations", exact: true })
    .waitFor();
  assert.equal(
    await page
      .getByRole("combobox", { name: "Language", exact: true })
      .inputValue(),
    "cpp",
  );
  await page
    .getByLabel("Program Input (stdin)", { exact: true })
    .fill("1\nPOP\n");
  await page.evaluate(() =>
    Object.assign(window, { __AUDIT_EXECUTION_MODE__: "compile" }),
  );
  await page.getByRole("button", { name: "Run code", exact: true }).click();
  await page.getByText(/error: expected semicolon/).waitFor();
  for (const mode of ["runtime", "timeout"] as const) {
    await page.evaluate(
      (value) => Object.assign(window, { __AUDIT_EXECUTION_MODE__: value }),
      mode,
    );
    await page.getByRole("button", { name: "Run code", exact: true }).click();
    await page
      .getByRole("region", {name:"Run results",exact:true})
      .getByText(
        mode === "runtime" ? "Segmentation fault" : "Time limit exceeded",
        { exact: true },
      )
      .waitFor();
    assert.equal(await page.getByText("Accepted", { exact: true }).count(), 0);
  }
  await page.evaluate(() =>
    Object.assign(window, { __AUDIT_EXECUTION_MODE__: "invalid" }),
  );
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await page
    .getByRole("alert")
    .filter({ hasText: /No successful result was recorded/ })
    .waitFor();
  assert.equal(await page.getByText("Accepted", { exact: true }).count(), 0);
  await page.evaluate(() =>
    Object.assign(window, { __AUDIT_EXECUTION_MODE__: "success" }),
  );
  await page
    .getByRole("button", { name: "Run Public Tests", exact: true })
    .click();
  await page
    .getByRole("region", { name: "Public test results", exact: true })
    .waitFor();
  await page.getByText("Passed 1 / 2", { exact: true }).waitFor();
  assert.equal(
    await page.getByText("Accepted", { exact: true }).count(),
    0,
    "Public samples never mark a problem Accepted",
  );
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await page.getByText("Passed 10 / 10", { exact: true }).waitFor();
  await page.getByText("Accepted", { exact: true }).waitFor();
  const sent = await page.evaluate(() =>
    Reflect.get(window, "__AUDIT_EXECUTION_REQUEST__"),
  );
  assert.equal(sent.language, "cpp");
  assert.equal(sent.mode, "submit");
  assert.equal(sent.problemId, "DM9031");
  await page.goto(`${base}/?screen=learn&course=cpp`);
  await page
    .getByRole("heading", { name: "C++ Programming", exact: true })
    .waitFor();
  assert.equal(await page.locator(".course-modules button").count(), 24);
  await page
    .locator(".course-modules button")
    .filter({ hasText: "STL Containers" })
    .click();
  await page
    .getByRole("button", { name: "Practice Vectors", exact: true })
    .click();
  await page.locator('main[data-screen="practice"]').waitFor();
  await page.waitForURL(/language=cpp/);
  console.log("Learning QA: Design library and saves");
  await page.goto(`${base}/?screen=uiux_planner`);
  await page.getByRole("tab",{name:"Design library & visual workspace",exact:true}).click();
  await page
    .getByRole("heading", { name: "UI/UX Design Library", exact: true })
    .waitFor();
  assert.equal(
    await page.locator(".design-card").count(),
    12,
    "Only one page of previews renders",
  );
  await page.getByLabel("Dimension", { exact: true }).selectOption("3D");
  assert.equal(await page.locator(".design-card").count(), 12);
  await page
    .getByLabel("Search designs", { exact: true })
    .fill("3D AI dashboard");
  assert.ok(await page.locator(".design-card").count());
  await page
    .locator(".design-card")
    .first()
    .getByRole("button", { name: "View Details", exact: true })
    .click();
  await page
    .getByRole("heading", {
      name: "Layout & information hierarchy",
      exact: true,
    })
    .waitFor();
  await page.evaluate(() =>
    Object.assign(window, { __AUDIT_DESIGN_ERROR__: true }),
  );
  await page.getByRole("button", { name: "Save design", exact: true }).click();
  await page.getByRole("alert").waitFor();
  assert.equal(
    await page.getByRole("button", { name: "Saved", exact: true }).count(),
    0,
    "Failed save never claims cloud success",
  );
  await page.evaluate(() =>
    Object.assign(window, { __AUDIT_DESIGN_ERROR__: false }),
  );
  await page.getByRole("button", { name: "Save design", exact: true }).click();
  await page.getByRole("button", { name: "Saved", exact: true }).waitFor();
  await page.getByRole("button", { name: "Favorite", exact: true }).click();
  await page.getByRole("button", { name: "Favorited", exact: true }).waitFor();
  await page
    .getByRole("button", { name: "Generate Prompt", exact: true })
    .click();
  await page
    .getByRole("heading", { name: "AI generation prompt", exact: true })
    .waitFor();
  await page.getByRole("button", { name: "Ask AI", exact: true }).click();
  await page
    .getByRole("button", { name: "Explain this layout", exact: true })
    .click();
  await page
    .getByRole("log")
    .getByText(/Tutor fixture: design/)
    .waitFor();
  request = await page.evaluate(() =>
    Reflect.get(window, "__AUDIT_TUTOR_REQUESTS__").at(-1),
  );
  assert.ok(request.context.selectedDesign.id);
  assert.equal(request.intent, "design");
  const designId = request.context.selectedDesign.id;
  console.log("Learning QA: Design reload and collections");
  await page.reload();
  await page.getByRole("button", { name: "Saved", exact: true }).waitFor();
  await page
    .getByRole("button", { name: "Back to design library", exact: false })
    .click();
  await page
    .getByRole("button", { name: "Saved & Collections", exact: true })
    .click();
  await page
    .getByLabel("New collection name", { exact: true })
    .fill("Hackathon UI");
  await page
    .getByRole("button", { name: "Create collection", exact: true })
    .click();
  await page
    .getByRole("option", { name: "Hackathon UI · 0", exact: true })
    .waitFor({ state: "attached" });
  await page
    .locator(".design-card")
    .first()
    .getByRole("button", { name: "View Details", exact: true })
    .click();
  await page
    .getByLabel("Collection", { exact: true })
    .selectOption({ label: "Hackathon UI" });
  await page
    .getByRole("button", { name: "Back to design library", exact: false })
    .click();
  await page
    .getByLabel("Show collection", { exact: true })
    .selectOption({ label: "Hackathon UI · 1" });
  assert.equal(await page.locator(".design-card").count(), 1);
  await page.getByRole("button", { name: "Learn UI/UX", exact: true }).click();
  await page
    .getByRole("button", { name: "Mark design lesson complete", exact: true })
    .first()
    .click();
  await page
    .getByRole("button", { name: "Reopen design lesson", exact: true })
    .waitFor();
  await page
    .getByRole("button", { name: "Design challenges", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Mark challenge complete", exact: true })
    .first()
    .click();
  await page
    .getByRole("button", { name: "Reopen challenge", exact: true })
    .waitFor();
  await page
    .getByRole("button", { name: "Explore designs", exact: true })
    .click();
  await page
    .getByLabel("Dimension", { exact: true })
    .selectOption("Futuristic");
  await page.getByLabel("Search designs", { exact: true }).fill("portfolio");
  assert.ok(await page.locator(".design-card").count());
  console.log("Learning QA: Responsive layouts");
  for (const width of [1920, 1440, 1280, 1024, 768, 430, 390, 360]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      `Design library has no overflow at ${width}`,
    );
  }
  await page.screenshot({
    path: ".debug/learning-upgrade/screenshots/design-library-360.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.evaluate(() =>
    document.documentElement.setAttribute("data-devmentor-theme", "light"),
  );
  assert.ok(await page.locator(".design-library").count());
  await page.goto(
    `${base}/?screen=practice&language=c&problem=native-sum-two-integers`,
  );
  await page.getByLabel("Code editor", { exact: true }).waitFor();
  for (const theme of ["dark", "light"]) {
    await page.evaluate(
      (value) =>
        document.documentElement.setAttribute("data-devmentor-theme", value),
      theme,
    );
    assert.equal(
      await page
        .getByLabel("Code editor", { exact: true })
        .evaluate((el) => getComputedStyle(el).backgroundColor),
      "rgba(0, 0, 0, 0)",
      `${theme} editor input must not obscure syntax text`,
    );
    await page.locator(".code-workbench").screenshot({
      path: `.debug/learning-upgrade/screenshots/editor-${theme}.png`,
    });
  }
  await page.evaluate(() =>
    document.documentElement.setAttribute("data-devmentor-theme", "dark"),
  );
  await page
    .getByRole("button", { name: "Learn This Topic", exact: true })
    .click();
  assert.ok(
    await page
      .getByRole("region", { name: "Ask DevMentor AI", exact: true })
      .count(),
  );
  for (const width of [1920, 1440, 1280, 1024, 768, 430, 390, 360]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      `Practice editor and inline tutor have no overflow at ${width}`,
    );
  }
  await page.screenshot({
    path: ".debug/learning-upgrade/screenshots/practice-360.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  // This case is JavaScript; do not inherit C from the preceding saved-language scenario.
  await page.goto(`${base}/?screen=practice&language=javascript&problem=sum-from-one-to-n`);
  await page
    .getByRole("combobox", { name: "Language", exact: true })
    .selectOption("javascript");
  await page
    .getByLabel("Code editor", { exact: true })
    .fill("function sumToN(n) { return n * (n + 1) / 2; }");
  assert.equal(await page.getByRole("combobox",{name:"Language",exact:true}).inputValue(),"javascript");
  assert.equal(await page.getByLabel("Code editor",{exact:true}).inputValue(),"function sumToN(n) { return n * (n + 1) / 2; }");
  await page.getByRole("button", { name: "Run Samples", exact: true }).click();
  await page.getByText(/Passed 3 \/ 3/).waitFor();
  assert.equal(
    await page.getByText("Accepted", { exact: true }).count(),
    0,
    "Browser samples are never a hidden-test acceptance",
  );
  await runCDropdownChecks(page, base);
  await runSmartPracticeChecks(page,base);
  await runPracticeLayoutChecks(page,base);
  console.log("Learning QA: Dashboard continuation and global search");
  await page.goto(`${base}/?screen=dashboard`);
  await page
    .getByRole("heading", { name: "Continue Learning", exact: true })
    .waitFor();
  assert.ok(
    await page
      .getByRole("heading", { name: "Saved UI Designs", exact: true })
      .count(),
  );
  await page.keyboard.press("Control+k");
  await page
    .getByPlaceholder(
      "Search courses, lessons, problems, projects, repository findings…",
    )
    .fill("C++ vectors");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /Vector|STL/ })
    .first()
    .waitFor();
  await page.keyboard.press("Escape");
  console.log(
    "Learning studio browser checks passed: native modules/lesson persistence/editor handoff/stdin, honest unavailable runner, compiler diagnostics and mocked judged results, scoped hint/topic/solution/debug AI, lesson-topic links, 520-concept paginated gallery, filters/detail/prompts/design AI, saves/favorites/collections/progress, mobile editor/tutor and global search. Execution/Auth/Firestore/AI use controlled test doubles.",
  );
}
