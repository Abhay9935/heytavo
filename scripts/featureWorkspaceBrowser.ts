import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import { mkdir } from "node:fs/promises";
export async function runFeatureWorkspaceChecks(page: Page, base: string) {
  await mkdir(".debug/feature-workspace", { recursive: true });
  await page.goto(`${base}/?screen=feature_builder`);
  await page
    .getByRole("heading", {
      name: "Feature Implementation Workspace",
      exact: true,
    })
    .waitFor();
  await page
    .getByLabel("Feature request", { exact: true })
    .fill(
      "Users upload a PDF resume and AI should analyze it, give a score and suggest improvements",
    );
  const before = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("__audit_cloud_projects") || "[]"),
  );
  await page
    .getByRole("button", { name: "Analyze Feature", exact: true })
    .click();
  await page
    .getByRole("heading", { name: /previous resume analyses/ })
    .waitFor();
  await page.getByRole("button", { name: "Yes", exact: true }).click();
  await page.getByRole("button", { name: "Both", exact: true }).click();
  await page
    .getByRole("heading", { name: "AI Resume Analyzer", exact: true })
    .waitFor();
  await page
    .getByRole("button", { name: "Start Planning", exact: true })
    .click();
  const workspace = page.getByRole("region", {
      name: "Feature implementation workspace",
    }),
    tabs = workspace.getByRole("tablist", { name: "Feature plan sections" });
  assert.equal(await tabs.getByRole("tab").count(), 14);
  const unapproved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("__audit_cloud_projects") || "[]"),
  );
  assert.deepEqual(
    unapproved,
    before,
    "Planning cannot mutate the cloud project",
  );
  await page
    .getByRole("button", { name: "Save plan draft", exact: true })
    .click();
  await page
    .getByText("Draft saved without changing architecture.", { exact: true })
    .waitFor();
  await page.reload();
  await tabs.getByRole("tab", { name: "Overview", exact: true }).waitFor();
  for (const label of [
    "User Experience",
    "UI",
    "Frontend",
    "Backend",
    "Database",
    "Authentication",
    "AI / APIs",
    "Tools",
    "Build Steps",
    "Testing",
    "Security",
    "Troubleshooting",
    "Definition of Done",
  ]) {
    await tabs.getByRole("tab", { name: label, exact: true }).click();
    assert.ok(
      (await workspace.getByRole("tabpanel").innerText()).length > 100,
      label + " is substantive",
    );
  }
  await tabs.getByRole("tab", { name: "Tools", exact: true }).click();
  await workspace.getByText(/Repository implementation ·/).click();
  await workspace
    .getByRole("combobox", {
      name: "Repository implementation tool",
      exact: true,
    })
    .selectOption("cursor");
  await workspace
    .getByRole("heading", { name: "Cursor", exact: true })
    .waitFor();
  await workspace.getByText(/UI \/ UX design ·/).click();
  await workspace
    .getByRole("combobox", { name: "UI / UX design tool", exact: true })
    .selectOption("v0");
  await tabs.getByRole("tab", { name: "UI", exact: true }).click();
  await workspace
    .getByText("Design this feature · v0", { exact: true })
    .click();
  const prompt = workspace.locator(".implementation-prompt");
  assert.equal(await prompt.count(), 1);
  const promptText = await prompt.locator("pre").innerText();
  assert.ok(promptText.includes("Generate accessible UI"));
  assert.ok(promptText.includes("PDF"));
  assert.ok(promptText.includes("role") || promptText.includes("ROLES"));
  await page.evaluate(
    "Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async function(text){window.__FEATURE_COPIED__=text}}})",
  );
  await prompt
    .getByRole("button", { name: "Copy AI prompt", exact: true })
    .click();
  await prompt.getByText("Prompt copied.", { exact: true }).waitFor();
  assert.equal(
    await page.evaluate(() => (window as any).__FEATURE_COPIED__),
    promptText,
  );
  await page.evaluate(() =>
    Object.assign(window, { __AUDIT_SAVE_ERROR__: true }),
  );
  await page
    .getByRole("button", { name: "Approve Feature Plan", exact: true })
    .click();
  await workspace.getByRole("alert").waitFor();
  assert.equal(
    await page
      .getByRole("button", { name: "Start Building This Feature", exact: true })
      .isDisabled(),
    true,
  );
  await page.evaluate(() =>
    Object.assign(window, { __AUDIT_SAVE_ERROR__: false }),
  );
  await page
    .getByRole("button", { name: "Approve Feature Plan", exact: true })
    .click();
  await page
    .getByText("Feature plan approved. Architecture and build tasks saved.", {
      exact: true,
    })
    .waitFor();
  const saved = await page.evaluate(() => {
    const rows = JSON.parse(
      localStorage.getItem("__audit_cloud_projects") || "[]",
    );
    return rows.find((p: any) =>
      p.blueprint.featureWorkspace?.records.some(
        (r: any) => r.title === "AI Resume Analyzer",
      ),
    );
  });
  assert.ok(saved);
  assert.ok(
    saved.blueprint.pages.some((p: any) => p.path === "/resume-analyzer"),
  );
  assert.ok(
    saved.blueprint.backend.endpoints.some(
      (e: any) => e.path === "/api/resume/analyze",
    ),
  );
  assert.ok(
    saved.blueprint.database.tables.some(
      (t: any) => t.name === "resume_analyses",
    ),
  );
  assert.ok(
    saved.blueprint.productPlan.requirements.aiRequirements.some(
      (a: any) => a.capability === "AI Resume Analyzer",
    ),
  );
  await tabs.getByRole("tab", { name: "Build Steps", exact: true }).click();
  const firstTask = await page
    .getByRole("combobox", { name: "Feature build task", exact: true })
    .inputValue();
  await page
    .getByRole("button", { name: "Mark Complete", exact: true })
    .click();
  await page.getByText("Task progress saved.", { exact: true }).waitFor();
  assert.notEqual(
    await page
      .getByRole("combobox", { name: "Feature build task", exact: true })
      .inputValue(),
    firstTask,
    "Completion advances to another incomplete task",
  );
  await page.reload();
  await page.getByText(/1 \/ \d+ tasks complete/).waitFor();
  for (const width of [1920, 1440, 1366, 1280, 1024, 768, 430, 390, 360]) {
    await page.setViewportSize({ width, height: 900 });
    for (const view of [
      "Overview",
      "Tools",
      "Frontend",
      "Database",
      "Build Steps",
    ]) {
      await tabs.getByRole("tab", { name: view, exact: true }).click();
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        `${view} fits ${width}`,
      );
    }
    if (width === 1440 || width === 390) {
      await tabs.getByRole("tab", { name: "Overview", exact: true }).click();
      await tabs.scrollIntoViewIfNeeded();
      await page.screenshot({
        path: `.debug/feature-workspace/feature-${width}.png`,
        animations: "disabled",
      });
    }
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await tabs.getByRole("tab", { name: "Overview", exact: true }).focus();
  await page.keyboard.press("ArrowRight");
  assert.equal(
    await tabs
      .getByRole("tab", { name: "User Experience", exact: true })
      .getAttribute("aria-selected"),
    "true",
  );
  await tabs.getByRole("tab", { name: "Build Steps", exact: true }).click();
  await page
    .getByLabel("Current feature task error", { exact: true })
    .fill("POST /api/resume/analyze returns 503");
  await page
    .getByLabel("Current feature task implementation", { exact: true })
    .fill("Upload succeeds; model response is unavailable");
  await page.getByRole("button", { name: "I’m Stuck", exact: true }).click();
  await page.locator('main[data-screen="ai_copilot"]').waitFor();
  const stuck = await page
    .getByPlaceholder("Ask Tavo AI about your project…")
    .inputValue();
  for (const token of [
    "AI Resume Analyzer",
    "CURRENT TASK",
    "FILE RESPONSIBILITIES",
    "OBSERVED ERROR",
    "COMPLETED FEATURE TASKS",
    "Upload succeeds",
  ])
    assert.ok(stuck.includes(token));
  await page.goto(`${base}/?screen=feature_builder`);
  await page
    .getByRole("button", { name: "Start Building This Feature", exact: true })
    .click();
  await page
    .locator(".product-task-layout article h2")
    .filter({ hasText: "Define resume_analyses" })
    .waitFor();
  const scenarios = [
    ["Add real-time chat", "Direct conversations"],
    ["Add monthly payment subscriptions", null],
    ["Add PDF and DOCX file upload", null],
    ["Search and filter saved notes", null],
    ["Add a notification system", "In-app inbox"],
    ["Add an admin dashboard", null],
    ["Add a recommendation engine", "Profile preferences"],
    ["Add booking for appointments", null],
    ["Add authentication with Google", null],
  ] as const;
  for (const [request, reply] of scenarios) {
    console.log("Feature browser:", request);
    await page.goto(`${base}/?screen=feature_builder`);
    await page
      .getByText("Saved features and previous plans", { exact: true })
      .click();
    await page
      .getByRole("button", { name: "Plan another feature", exact: true })
      .click();
    await page.getByLabel("Feature request", { exact: true }).fill(request);
    await page
      .getByRole("button", { name: "Analyze Feature", exact: true })
      .click();
    if (reply) {
      const chip = page.getByRole("button", { name: reply, exact: true });
      if (await chip.count()) await chip.click();
    }
    const question = page.getByRole("article", { name: "Feature discovery" });
    if (await question.count()) {
      await question
        .getByRole("button", { name: "I'm not sure", exact: true })
        .click();
    }
    await page
      .getByRole("button", { name: "Start Planning", exact: true })
      .click();
    await tabs.getByRole("tab", { name: "Backend", exact: true }).click();
    assert.ok((await workspace.getByRole("tabpanel").innerText()).length > 150);
    await tabs.getByRole("tab", { name: "Testing", exact: true }).click();
    assert.ok(
      (await workspace.getByRole("tabpanel").innerText()).includes(
        "Feature-specific test plan",
      ),
    );
  }
  console.log(
    "Feature workspace browser checks passed: follow-up discovery, 14 views, draft refresh, read-only planning, tool-specific prompt switching/copy, failed approval/retry, shared contracts, task progress/auto-advance/reload, 9 widths, keyboard tabs, context-rich mentor handoff, exact Guided Build task and 10 feature types. Firebase/Auth/AI are controlled fixtures.",
  );
}
