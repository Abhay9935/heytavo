import assert from "node:assert/strict";
import type { Page } from "playwright-core";
export async function runProductPlaybookChecks(page: Page, base: string) {
  await page.goto(`${base}/?screen=build_guide`);
  await page
    .getByRole("heading", { name: "Project Build Playbook", exact: true })
    .waitFor();
  await page
    .getByRole("button", { name: "Explore the playbook", exact: true })
    .click();
  const nav = page.getByRole("navigation", { name: "Playbook sections" });
  assert.equal(await nav.getByRole("button").count(), 18);
  await nav.getByRole("button", { name: "Pages", exact: false }).click();
  const pages = page.getByRole("region", { name: "Pages", exact: true });
  await pages.locator("summary").first().click();
  assert.ok(
    await pages
      .getByRole("heading", { name: "Buttons & real actions", exact: true })
      .count(),
  );
  assert.ok(
    await pages
      .getByRole("heading", { name: "Acceptance criteria", exact: true })
      .count(),
  );
  await nav.getByRole("button", { name: "UI/UX", exact: false }).click();
  assert.equal(
    await page.getByText("Complete design system", { exact: true }).count(),
    0,
    "Advanced tokens stay hidden by default",
  );
  await page.getByText("Saved visual direction", { exact: true }).click();
  await page.getByRole("button", { name: "Deep Dive", exact: true }).click();
  await page.getByText("Complete design system", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Quick View", exact: true }).click();
  assert.equal(
    await page.getByText("Complete design system", { exact: true }).count(),
    0,
  );
  await nav.getByRole("button", { name: "Overview", exact: false }).click();
  await page
    .getByRole("button", { name: /Show .* more tool categories/ })
    .click();
  const database = page
    .locator(".product-tool")
    .filter({ has: page.locator(".product-kicker", { hasText: "Database" }) });
  await database.getByText("Change database tool", { exact: true }).click();
  await database
    .getByRole("combobox", { name: "Database tool", exact: true })
    .selectOption("neon");
  await database
    .getByRole("heading", { name: "Neon PostgreSQL", exact: true })
    .waitFor();
  await page.reload();
  await page
    .getByRole("heading", { name: "Project Build Playbook", exact: true })
    .waitFor();
  await page
    .getByRole("button", { name: /Show .* more tool categories/ })
    .click();
  await page
    .locator(".product-tool")
    .filter({ has: page.locator(".product-kicker", { hasText: "Database" }) })
    .getByRole("heading", { name: "Neon PostgreSQL", exact: true })
    .waitFor();
  const selected = await page.evaluate(() => {
    const rows = JSON.parse(
      localStorage.getItem("__audit_cloud_projects") || "[]",
    );
    return rows.find((p: any) => p.title === "Notes Companion");
  });
  assert.equal(selected.blueprint.database.databaseEngine, "PostgreSQL (Neon)");
  assert.ok(
    selected.blueprint.promptGenerator.every((p: any) =>
      p.promptContent.includes("Neon PostgreSQL"),
    ),
  );
  await page
    .getByRole("button", { name: "Guided Build Mode", exact: true })
    .click();
  await page.getByRole("button", { name: "Show example", exact: true }).click();
  await page
    .getByRole("heading", { name: "Example contract / structure", exact: true })
    .waitFor();
  await page.evaluate(() =>
    Object.assign(window, { __AUDIT_SAVE_ERROR__: true }),
  );
  await page
    .getByRole("button", { name: "Mark complete", exact: true })
    .click();
  await page
    .getByRole("alert")
    .filter({ hasText: /could not|denied|save/i })
    .waitFor();
  assert.ok(
    await page
      .getByRole("button", { name: "Mark complete", exact: true })
      .isEnabled(),
  );
  await page.evaluate(() =>
    Object.assign(window, { __AUDIT_SAVE_ERROR__: false }),
  );
  await page
    .getByRole("button", { name: "Mark complete", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Reopen task", exact: true })
    .waitFor();
  await page.reload();
  await page
    .getByRole("button", { name: "Guided Build Mode", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Reopen task", exact: true })
    .waitFor();
  await page.getByRole("button", { name: "Next step →", exact: true }).click();
  const title = await page
    .locator(".product-task-layout article h2")
    .innerText();
  await page.reload();
  await page
    .getByRole("button", { name: "Guided Build Mode", exact: true })
    .click();
  assert.equal(
    await page.locator(".product-task-layout article h2").innerText(),
    title,
  );
  for (const width of [1440, 1024, 768, 430, 390, 360]) {
    await page.setViewportSize({ width, height: 844 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      `Guided build has no overflow at ${width}`,
    );
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole("button", { name: "I’m stuck", exact: true }).click();
  await page.locator('main[data-screen="ai_copilot"]').waitFor();
  await page.waitForFunction(() =>
    document.querySelector<HTMLTextAreaElement>('textarea[placeholder="Tell HeyTavo what you are trying to do…"]')?.value.includes('CURRENT TASK'));
  const prompt = await page
    .getByPlaceholder("Tell HeyTavo what you are trying to do…")
    .inputValue();
  for (const part of [
    "CURRENT TASK",
    "REQUIREMENTS",
    "SELECTED TOOLS",
    "COMPLETED TASKS",
    "SKILL",
    "Neon PostgreSQL",
  ])
    assert.ok(prompt.includes(part), `Stuck context includes ${part}`);
  await page.goto(`${base}/?screen=project_overview`);
  await page.getByText("Project details", { exact: true }).click();
  await page.locator('[data-dashboard-layout="learning"]').waitFor();
  assert.ok(
    await page.getByText(/describes the planned application/).count(),
  );
  await page.goto(`${base}/?screen=ai_tools`);
  await page
    .getByRole("heading", { name: "Tools for Notes Companion", exact: true })
    .waitFor();
  const first = page.locator(".product-tool").first();
  await first
    .getByRole("button", { name: "Compare alternatives", exact: true })
    .click();
  assert.ok(await first.getByRole("table").count());
  await first
    .getByRole("button", { name: "Why not this?", exact: true })
    .first()
    .click();
  assert.ok(await first.getByRole("status").innerText());
  for (const width of [1440, 1024, 768, 430, 390, 360]) {
    await page.setViewportSize({ width, height: 844 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      `Tool comparison contains overflow at ${width}`,
    );
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  console.log(
    "Playbook browser checks passed: 18 sections, detailed pages, progressive UI/UX disclosure, tool propagation/reload, progress save failure/retry/reload, current-step persistence, complete mentor handoff, honest domain dashboard and responsive comparisons.",
  );
}
