import assert from "node:assert/strict";
import type { Page } from "playwright-core";
export async function runCDropdownChecks(page: Page, base: string) {
  await page.goto(`${base}/?screen=practice&problem=sum-from-one-to-n`);
  await page
    .getByRole("heading", { name: "Sum From One to N", exact: true })
    .waitFor();
  const languages = page.getByRole("combobox", {
    name: "Language",
    exact: true,
  });
  assert.deepEqual(await languages.locator("option").allTextContents(), [
    "JavaScript",
    "Python",
    "TypeScript",
    "Java",
    "C",
    "C++",
  ]);
  await languages.selectOption("c");
  const editor = page.getByLabel("Code editor", { exact: true });
  assert.ok((await editor.inputValue()).includes("long long n;"));
  assert.ok((await editor.inputValue()).includes('scanf("%lld", &n)'));
  assert.ok(!(await editor.inputValue()).includes("n * (n + 1)"));
  await page
    .getByText("C · syntax colors · line numbers", { exact: true })
    .waitFor();
  await page
    .getByRole("heading", { name: "Code Editor .c", exact: true })
    .waitFor();
  const source =
    '#include <stdio.h>\nint main(void) { long long n; if(scanf("%lld", &n)!=1)return 1; printf("%lld\\n", n*(n+1)/2); return 0; }';
  await editor.fill(source);
  await page.getByLabel("Program Input (stdin)", { exact: true }).fill("5\n");
  await languages.selectOption("python");
  await editor.fill("# Keep this Python draft\nprint(123)");
  await languages.selectOption("c");
  assert.equal(await editor.inputValue(), source);
  await page.reload();
  await languages.waitFor();
  assert.equal(await languages.inputValue(), "c");
  assert.equal(await editor.inputValue(), source);
  assert.equal(
    await page
      .getByLabel("Program Input (stdin)", { exact: true })
      .inputValue(),
    "5\n",
  );
  await page.evaluate(() =>
    Object.assign(window, {
      __AUDIT_EXECUTION_MODE__: "success",
      __AUDIT_EXECUTION_STDOUT__: "15\n",
    }),
  );
  await page.getByRole("button", { name: "Run code", exact: true }).click();
  await page
    .getByRole("region", { name: "Run results", exact: true })
    .getByText("15", { exact: true })
    .waitFor();
  let sent = await page.evaluate(() =>
    Reflect.get(window, "__AUDIT_EXECUTION_REQUEST__"),
  );
  assert.equal(sent.language, "c");
  assert.equal(sent.stdin, "5\n");
  assert.equal(sent.source, source);
  await page
    .getByRole("button", { name: "Run Public Tests", exact: true })
    .click();
  await page.getByText("Passed 1 / 3", { exact: true }).waitFor();
  assert.equal(await page.getByText("Accepted", { exact: true }).count(), 0);
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await page.getByText("Passed 8 / 8", { exact: true }).waitFor();
  await page.getByText("Accepted", { exact: true }).waitFor();
  sent = await page.evaluate(() =>
    Reflect.get(window, "__AUDIT_EXECUTION_REQUEST__"),
  );
  assert.equal(sent.problemId, "DM0001");
  assert.equal(sent.mode, "submit");
  const bad =
    '#include <stdio.h>\nint main(void) { printf("Hello")\nreturn 0; }';
  await editor.fill(bad);
  await page.evaluate(() =>
    Object.assign(window, { __AUDIT_EXECUTION_MODE__: "compile" }),
  );
  await page.getByRole("button", { name: "Run code", exact: true }).click();
  await page
    .getByText("main.c:5:12: error: expected semicolon", { exact: true })
    .waitFor();
  assert.equal(await page.getByText(/main\.cpp:5:12/).count(), 0);
  await page
    .getByRole("region", { name: "Run results", exact: true })
    .getByRole("button", { name: "Explain Error", exact: true })
    .click();
  await page
    .getByRole("region", { name: "Ask DevMentor AI", exact: true })
    .getByRole("button", { name: "Explain Error", exact: true })
    .click();
  await page
    .getByRole("log")
    .getByText(/Tutor fixture: debug/)
    .waitFor();
  const tutor = await page.evaluate(() =>
    Reflect.get(window, "__AUDIT_TUTOR_REQUESTS__").at(-1),
  );
  assert.equal(tutor.context.language, "C");
  assert.equal(tutor.context.userCode, bad);
  assert.equal(tutor.context.problemTitle, "Sum From One to N");
  assert.equal(tutor.context.stdin, "5\n");
  assert.ok(tutor.context.compilerError.includes("main.c"));
  assert.equal(tutor.intent, "debug");
  for (const mode of ["runtime", "timeout"]) {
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
    assert.equal(await editor.inputValue(), bad);
  }
  await languages.selectOption("cpp");
  await page
    .getByRole("heading", { name: "Code Editor .cpp", exact: true })
    .waitFor();
  assert.ok(
    await page
      .getByRole("button", { name: "Submit", exact: true })
      .isDisabled(),
    "C++ submit behavior is unchanged for this legacy function problem",
  );
  await languages.selectOption("c");
  assert.equal(await editor.inputValue(), bad);
  for (const width of [1920, 1440, 1280, 768, 430, 390]) {
    await page.setViewportSize({ width, height: 900 });
    assert.equal(await languages.locator("option").count(), 6);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
  }
  await page.screenshot({
    path: ".debug/learning-upgrade/screenshots/sum-one-to-n-c-390.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  console.log(
    "Missing-C regression passed on the exact Sum From One to N route: six visible options, C starter/extension, Python draft separation, refresh preference, c API payload/stdin/output, public tests vs full submission, compiler main.c, runtime/timeout, C-specific tutor context and six responsive widths. Auth/provider responses are controlled fixtures.",
  );
}
