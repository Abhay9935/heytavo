import assert from "node:assert/strict";
import type { Page, Route } from "playwright-core";
export async function runPracticeLayoutChecks(page: Page, base: string) {
  console.log(
    "Practice layout QA: both requested problem URLs, ten widths and result placement",
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const slug of ["sum-from-one-to-n", "digital-root-steps"]) {
    await page.goto(`${base}/?screen=practice&problem=${slug}`);
    await page
      .getByRole("combobox", { name: "Language", exact: true })
      .selectOption("c");
    const workspace = page.getByRole("region", {
        name: "Coding workspace",
        exact: true,
      }),
      results = page.getByRole("region", { name: "Run results", exact: true });
    assert.equal(await results.count(), 1);
    await workspace.getByText("Publish solution", { exact: true }).click();
    for (const width of [
      1920, 1536, 1440, 1366, 1280, 1024, 768, 430, 390, 360,
    ]) {
      await page.setViewportSize({ width, height: 900 });
      const layout = await page.evaluate(() => {
        const [description, editorBox, results, examples, hints] = [
          ".practice-description",
          ".practice-editor-panel",
          ".practice-results",
          ".practice-examples",
          ".practice-hints",
        ].map((selector) => {
          const b = document.querySelector(selector)!.getBoundingClientRect();
          return {
            x: b.x,
            y: b.y,
            right: b.right,
            bottom: b.bottom,
            width: b.width,
          };
        });
        const editor = document.querySelector(".practice-editor-panel")!;
        const buttons = [...editor.querySelectorAll("button,summary")]
          .filter(
            (e) =>
              e.getClientRects().length &&
              getComputedStyle(e).visibility !== "hidden",
          )
          .map((e) => ({
            text: e.textContent,
            box: e.getBoundingClientRect(),
            element: e,
          }));
        const overlapping = [];
        for (let i = 0; i < buttons.length; i++)
          for (let j = i + 1; j < buttons.length; j++) {
            const a = buttons[i],
              b = buttons[j];
            if (a.element.contains(b.element) || b.element.contains(a.element))
              continue;
            if (
              Math.min(a.box.right, b.box.right) -
                Math.max(a.box.left, b.box.left) >
                2 &&
              Math.min(a.box.bottom, b.box.bottom) -
                Math.max(a.box.top, b.box.top) >
                2
            )
              overlapping.push([a.text, b.text]);
          }
        return {
          description,
          editor: editorBox,
          results,
          examples,
          hints,
          overflow: document.documentElement.scrollWidth > innerWidth + 1,
          overlapping,
          smallButtons: buttons
            .filter(
              (b) => parseFloat(getComputedStyle(b.element).fontSize) < 12,
            )
            .map((b) => b.text),
          clippedButtons: buttons
            .filter((b) => b.element.scrollWidth > b.element.clientWidth + 1)
            .map((b) => b.text),
        };
      });
      assert.equal(layout.overflow, false, `${slug} overflow at ${width}`);
      assert.deepEqual(
        layout.overlapping,
        [],
        `${slug} controls overlap at ${width}`,
      );
      assert.deepEqual(
        layout.clippedButtons,
        [],
        `${slug} controls clip at ${width}`,
      );
      assert.deepEqual(
        layout.smallButtons,
        [],
        `${slug} controls made tiny at ${width}`,
      );
      if (width >= 1280) {
        assert.ok(layout.results.y >= layout.description.bottom);
        assert.ok(layout.results.y - layout.description.bottom < 35);
        assert.ok(Math.abs(layout.description.x - layout.results.x) < 2);
        assert.ok(layout.editor.x >= layout.results.right);
        assert.ok(layout.examples.y >= layout.results.bottom);
        assert.ok(layout.hints.y >= layout.examples.bottom);
      } else {
        assert.ok(layout.editor.y >= layout.description.bottom);
        assert.ok(layout.results.y >= layout.editor.bottom);
        assert.ok(layout.results.y < layout.examples.y);
      }
      if (slug === "sum-from-one-to-n" && [1440, 390].includes(width))
        await page.screenshot({
          path: `.debug/learning-upgrade/screenshots/practice-layout-${width}.png`,
          fullPage: true,
        });
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${base}/?screen=practice&problem=sum-from-one-to-n`);
  const languages = page.getByRole("combobox", {
      name: "Language",
      exact: true,
    }),
    editor = page.getByLabel("Code editor", { exact: true }),
    results = page.getByRole("region", { name: "Run results", exact: true });
  await languages.selectOption("javascript");
  await editor.fill("function sumToN(n) { return n * (n + 1) / 2; }");
  await page.getByRole("button", { name: "Run Samples", exact: true }).click();
  await results.getByText(/Passed 3 \/ 3 visible samples/).waitFor();
  await languages.selectOption("c");
  let mode = "success";
  const execution = async (route: Route) => {
    const p = route.request().postDataJSON();
    await new Promise((resolve) => setTimeout(resolve, 700));
    await route.fulfill({
      json: {
        result: {
          status: "completed",
          mode: p.mode,
          stdout: mode === "success" ? "15\n" : "",
          stderr: "",
          compilerOutput:
            mode === "compile"
              ? "main.c:5:5: error: expected ';' before 'return'"
              : "",
          exitCode: mode === "success" ? 0 : 1,
          ...(mode === "compile" ? { verdict: "Compilation Error" } : {}),
        },
      },
    });
  };
  await page.route("**/api/code-execution", execution);
  await editor.fill(
    '#include <stdio.h>\nint main(void){long long n;scanf("%lld",&n);printf("%lld\\n",n*(n+1)/2);return 0;}',
  );
  await page.getByLabel("Program Input (stdin)").fill("5\n");
  await page.getByRole("button", { name: "Run code", exact: true }).click();
  const position = await page.evaluate(() => scrollY);
  await results.getByText(/Compiling and running C/).waitFor();
  assert.ok(
    Math.abs((await page.evaluate(() => scrollY)) - position) < 2,
    "no jump during pending execution",
  );
  await results.getByText("15", { exact: true }).waitFor();
  await page.waitForFunction(() => {
    const b = document
      .querySelector(".practice-results")!
      .getBoundingClientRect();
    return b.top >= 60 && b.top < innerHeight - 80;
  });
  assert.equal(await results.count(), 1);
  mode = "compile";
  const compilationSource='#include <stdio.h>\n\nint main(void) {\n    printf("Hello")\n    return 0;\n}\n';
  await editor.fill(
    compilationSource,
  );
  assert.equal(await editor.inputValue(),compilationSource);
  await page.getByRole("button", { name: "Run code", exact: true }).click();
  assert.equal(await editor.inputValue(),compilationSource,'new source survives the second Run');
  await results.getByText("Compilation Error", { exact: true }).waitFor();
  await page
    .getByRole("region", { name: "Problems", exact: true })
    .getByRole("button", { name: "Go to Line 5", exact: true })
    .click();
  assert.ok(
    await editor.evaluate(
      (el: HTMLTextAreaElement) =>
        document.activeElement === el &&
        el.value.slice(0, el.selectionStart).split("\n").length === 5,
    ),
  );
  await page.unroute("**/api/code-execution", execution);
  // App Check retry must refresh verification and reuse the failed context,
  // even if the learner edits source and stdin before retrying.
  await page.evaluate(() =>
    Object.assign(window, { __AUDIT_TUTOR_ERROR__: "app-check" }),
  );
  await page
    .getByRole("button", { name: "Ask Mentor AI", exact: true })
    .click();
  const tutor = page.getByRole("region", {
    name: "Ask DevMentor AI",
    exact: true,
  });
  await tutor
    .getByRole("button", { name: "Explain Question", exact: true })
    .click();
  await tutor
    .getByText("AI verification failed. Your code and question are safe.", {
      exact: true,
    })
    .waitFor();
  const original = await page.evaluate(() =>
    Reflect.get(window, "__AUDIT_TUTOR_REQUESTS__").at(-1),
  );
  assert.equal(
    await tutor
      .getByRole("link", {
        name: "Open Firebase configuration (project owner)",
      })
      .count(),
    0,
    "technical details collapsed",
  );
  await editor.fill(
    "// New draft must not replace the failed request snapshot",
  );
  await page.getByLabel("Program Input (stdin)").fill("7\n");
  await page.evaluate(() =>
    Object.assign(window, { __AUDIT_TUTOR_ERROR__: false }),
  );
  const questionCount = await tutor.locator(".tutor-user").count();
  await tutor
    .getByRole("button", { name: "Retry last question", exact: true })
    .click();
  await tutor
    .getByRole("log")
    .getByText(/Tutor fixture: question/)
    .last()
    .waitFor();
  const retried = await page.evaluate(() =>
    Reflect.get(window, "__AUDIT_TUTOR_REQUESTS__").at(-1),
  );
  assert.equal(retried.refreshAppCheck, true);
  assert.equal(retried.message, original.message);
  assert.deepEqual(retried.context, original.context);
  assert.equal(await tutor.locator(".tutor-user").count(), questionCount);
  assert.ok((await editor.inputValue()).includes("New draft"));
  assert.equal(
    await page.getByLabel("Program Input (stdin)").inputValue(),
    "7\n",
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1440, height: 1000 });
  console.log(
    "Practice layout checks passed: single results panel under the desktop statement / after mobile editor, ten widths on both URLs, no overlapping/clipped/tiny controls, real JS samples, fixture C success/compiler locations, completion-only scrolling and App Check retry preserving exact failed context. Live App Check/C success is not implied.",
  );
}
