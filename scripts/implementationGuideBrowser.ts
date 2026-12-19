import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import type { Page } from "playwright-core";
import { implementationProjects } from "./implementationFixtures";
const routes = [
  ["uiux", "uiux_planner"],
  ["frontend", "frontend_planner"],
  ["backend", "backend_planner"],
  ["database", "database_planner"],
  ["authentication", "auth_planner"],
  ["ai", "ai_lab"],
  ["testing", "testing"],
  ["security", "security"],
  ["deployment", "deployment"],
] as const;
const widths = [1920, 1440, 1366, 1280, 1024, 768, 430, 390, 360];
export async function runImplementationGuideChecks(page: Page, base: string) {
  if (!page.url().startsWith(base))
    await page.goto(`${base}/?screen=dashboard`);
  await mkdir(".debug/implementation-guide", { recursive: true });
  const saved = await page.evaluate(() => ({
    projects: localStorage.getItem("__audit_cloud_projects"),
    active: localStorage.getItem("devmentor_active_project_id:audit-user"),
  }));
  const cases = implementationProjects();
  await page.evaluate(
    (projects) => {
      localStorage.setItem("__audit_cloud_projects", JSON.stringify(projects));
      localStorage.setItem(
        "devmentor_active_project_id:audit-user",
        projects[0].id,
      );
    },
    [cases[1]],
  );
  for (const [area, route] of routes) {
    console.log(`Guide browser: ${area}`);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(`${base}/?screen=${route}`);
    const guide = page.locator(`[data-implementation-area="${area}"]`);
    await guide.waitFor();
    await guide
      .getByRole("heading", { name: /implementation guide$/ })
      .waitFor();
    assert.equal(await guide.getByRole("tab").count(), 9);
    assert.equal(
      await guide.getByText("Definition of done", { exact: true }).count(),
      1,
    );
    assert.equal(
      await guide.locator("details[open]").count(),
      0,
      "Default content stays concise",
    );
    for (const tab of [
      "Build Steps",
      "Tools",
      "Architecture",
      "Files",
      "AI Prompt",
      "Testing",
      "Troubleshooting",
    ]) {
      await guide.getByRole("tab", { name: tab, exact: true }).click();
      assert.ok(
        (await guide.getByRole("tabpanel").innerText()).length > 100,
        `${area}: ${tab} is substantive`,
      );
      if (tab === "Build Steps") {
        await guide
          .getByRole("tabpanel")
          .locator("details[open]>summary")
          .first()
          .click();
        await guide.getByRole("tabpanel").locator("details>summary").first().click();
        assert.ok(
          (await guide.getByRole("tabpanel").innerText()).includes(
            "Expected output",
          ),
        );
      }
      if (tab === "AI Prompt") {
        assert.equal(await guide.locator(".implementation-prompt .product-code").count(), 1);
        await page.evaluate(
          "Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async function(text){window.__GUIDE_COPIED__=text;}}})",
        );
        await guide
          .getByRole("button", { name: /^Copy .+ (prompt|scope review)$/ })
          .click();
        await guide.getByText("Prompt copied.", { exact: true }).waitFor();
        const text = await page.evaluate(
          () => (window as any).__GUIDE_COPIED__,
        );
        assert.equal(await guide.locator(".implementation-prompt .product-code").textContent(), text);
        assert.ok(text.includes("Student learning"));
        assert.ok(text.includes("SELECTED STACK"));
      }
    }
    await guide.getByRole("tab", { name: "Overview", exact: true }).click();
    await guide.getByRole("tab", { name: "Overview", exact: true }).focus();
    await page.keyboard.press("ArrowRight");
    assert.equal(
      await guide
        .getByRole("tab", { name: "Build Steps", exact: true })
        .getAttribute("aria-selected"),
      "true",
    );
    await page.keyboard.press("Home");
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        `${area}: no horizontal overflow at ${width}`,
      );
      const rect = await guide.locator("h1").boundingBox();
      assert.ok(
        rect && rect.x >= 0 && rect.x + rect.width <= width,
        `${area}: heading stays within viewport at ${width}`,
      );
    }
    if (area === "uiux") {
      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 1000 });
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({
          animations: "disabled",
          path: `.debug/implementation-guide/uiux-${width}.png`,
        });
      }
    }
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`${base}/?screen=database_planner`);
  let guide = page.locator('[data-implementation-area="database"]');
  await guide.waitFor();
  await guide.getByRole("tab", { name: "Tools", exact: true }).click();
  const card = guide
    .locator(".product-tool")
    .filter({ has: page.locator(".product-kicker", { hasText: "Database" }) });
  await card.getByText("Change database tool", { exact: true }).click();
  await page.evaluate(() =>
    Object.assign(window, { __AUDIT_SAVE_ERROR__: true }),
  );
  await card
    .getByRole("combobox", { name: "Database tool", exact: true })
    .selectOption("firestore");
  await guide.getByRole("alert").waitFor();
  assert.ok(
    !(await card.locator("h4").first().innerText()).includes("Firestore"),
    "Failed save retains previous tool",
  );
  await page.evaluate(() =>
    Object.assign(window, { __AUDIT_SAVE_ERROR__: false }),
  );
  await card
    .getByRole("combobox", { name: "Database tool", exact: true })
    .selectOption("firestore");
  await card.getByRole("heading", { name: "Firestore", exact: true }).waitFor();
  await page.reload();
  guide = page.locator('[data-implementation-area="database"]');
  await guide.getByText("Firestore", { exact: true }).first().waitFor();
  await guide.getByRole("tab", { name: "Files", exact: true }).click();
  await guide.getByText("firestore.rules", { exact: true }).waitFor();
  assert.equal(await guide.getByText(/001_initial.sql/).count(), 0);
  for (const [area, route] of [
    ["authentication", "auth_planner"],
    ["backend", "backend_planner"],
    ["security", "security"],
    ["deployment", "deployment"],
  ] as const) {
    await page.goto(`${base}/?screen=${route}`);
    const g = page.locator(`[data-implementation-area="${area}"]`);
    await g.getByRole("tab", { name: "AI Prompt", exact: true }).click();
    await g.locator(".implementation-prompt .product-code").waitFor();
    assert.ok(
      (await g.locator(".product-code").first().innerText()).includes(
        "Firestore",
      ),
    );
  }
  await page.goto(`${base}/?screen=uiux_planner`);
  guide = page.locator('[data-implementation-area="uiux"]');
  await guide.getByRole("tab", { name: "Tools", exact: true }).click();
  const design = guide.locator(".product-tool").filter({
    has: page.locator(".product-kicker", { hasText: "UI/UX design" }),
  });
  await design.getByText("Change ui/ux design tool", { exact: true }).click();
  await design
    .getByRole("combobox", { name: "UI/UX design tool", exact: true })
    .selectOption("framer-design");
  await design.getByRole("heading", { name: "Framer", exact: true }).waitFor();
  await guide.getByRole("tab", { name: "Build Steps", exact: true }).click();
  await guide.getByText(/Hand the design to frontend/).click();
  assert.ok(
    (await guide.getByRole("tabpanel").innerText()).includes(
      "If publishing the site in Framer",
    ),
  );
  await guide
    .getByRole("button", { name: "Start task in Guided Build", exact: true })
    .click();
  await page.locator('main[data-screen="build_guide"]').waitFor();
  await page
    .locator(".product-task-layout article h2")
    .filter({ hasText: "Design the primary journey" })
    .waitFor();
  await page
    .getByRole("button", { name: "Mark complete", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Reopen task", exact: true })
    .waitFor();
  await page.goto(`${base}/?screen=uiux_planner`);
  await page
    .getByText("1/1 section tasks marked complete · 100%", { exact: true })
    .waitFor();
  await page.goto(`${base}/?screen=auth_planner`);
  await page
    .getByRole("button", { name: "Open APIs & integrations →", exact: true })
    .click();
  await page
    .locator(
      'main[data-screen="build_guide"] [data-implementation-area="integrations"]',
    )
    .waitFor();
  // The same component provides the separate APIs section inside the existing playbook.
  await page.goto(`${base}/?screen=build_guide`);
  await page
    .getByRole("button", { name: "Explore the playbook", exact: true })
    .click();
  await page
    .getByRole("navigation", { name: "Playbook sections" })
    .getByRole("button", { name: "APIs & Integrations", exact: false })
    .click();
  const integrations = page.locator(
    '[data-implementation-area="integrations"]',
  );
  await integrations.waitFor();
  async function selectGuideView(view: string) {
    const tab = integrations.getByRole("tab", { name: view, exact: true });
    if (await tab.isVisible()) await tab.click();
    else await integrations.locator(".guide-picker select:visible, .guide-more select:visible").selectOption(view);
    await integrations.locator(`[data-guide-view="${view}"]`).waitFor();
  }
  await selectGuideView("Architecture");
  assert.ok(
    await integrations.getByRole("tabpanel").locator("summary").count(),
  );
  await selectGuideView("Overview");
  await integrations
    .getByRole("button", { name: "Start task in Guided Build", exact: true })
    .click();
  await page
    .locator(".product-task-layout article h2")
    .filter({ hasText: "first end-to-end vertical slice" })
    .waitFor();
  // Preserve operational workspaces and the contextual design reference.
  for (const [route, label, heading] of [
    [
      "uiux_planner",
      "Design library & visual workspace",
      "UI/UX Design Library",
    ],
    ["frontend_planner", "Component & route explorer", "Frontend Planner"],
    ["backend_planner", "API & service explorer", "Backend & APIs"],
    ["testing", "QA execution workspace", "QA Execution"],
    ["deployment", "Release checklist workspace", "Release Pipeline"],
  ] as const) {
    await page.goto(`${base}/?screen=${route}`);
    await page.getByRole("tab", { name: label, exact: true }).click();
    if (route === "uiux_planner") {
      await page.getByRole("heading", { name: "UI/UX System", exact: true }).waitFor();
      await page.getByRole("button", { name: "Design reference", exact: true }).click();
    }
    if (route === "testing" || route === "deployment")
      assert.ok((await page.getByRole("tabpanel").innerText()).length > 200);
    else
      await page.getByRole("heading", { name: heading, exact: true }).waitFor();
  }
  for (const project of cases) {
    await page.evaluate((project) => {
      localStorage.removeItem("devmentor_local_projects:audit-user");
      localStorage.setItem("__audit_cloud_projects", JSON.stringify([project]));
      localStorage.setItem(
        "devmentor_active_project_id:audit-user",
        project.id,
      );
    }, project);
    for (const route of [
      "uiux_planner",
      "frontend_planner",
      "database_planner",
      "ai_lab",
    ]) {
      await page.goto(`${base}/?screen=${route}`);
      const g = page.locator("[data-implementation-area]");
      await g.waitFor();
      assert.ok(
        (await g.locator(".product-header").first().innerText()).includes(
          project.title,
        ),
      );
      await g.getByRole("tab", { name: "Architecture", exact: true }).click();
      if (
        project.title === "Portfolio" &&
        (route === "database_planner" || route === "ai_lab")
      )
        assert.ok(
          (await g.getByRole("tabpanel").innerText()).includes("exclude"),
        );
    }
  }
  await page.evaluate((saved) => {
    if (saved.projects !== null)
      localStorage.setItem("__audit_cloud_projects", saved.projects);
    else localStorage.removeItem("__audit_cloud_projects");
    if (saved.active !== null)
      localStorage.setItem(
        "devmentor_active_project_id:audit-user",
        saved.active,
      );
  }, saved);
  console.log(
    "Implementation guide browser checks passed: 9 specialist routes + APIs playbook, all 8 guide views, 9 widths, keyboard tabs, copy prompts, save failure/retry, Firestore propagation/reload, Framer handoff, exact Guided Build task/progress persistence, operational workspaces and 7 project types. Firebase/AI are isolated fixtures.",
  );
}
