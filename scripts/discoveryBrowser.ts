import assert from "node:assert/strict";
import type { Page } from "playwright-core";

const defaults: Record<string, string> = {
  goal: "Make the first useful workflow easy",
  users: "People using this product",
  features: "Create content, find content, review details",
  workflow: "Guided lessons and saved progress",
  platform: "Website",
  accounts: "Google",
  ai: "AI assistant",
  data: "Profiles and saved progress",
  realtime: "Live notifications",
  payments: "No payments for now",
  security: "Private to each user; allow deletion",
  experience: "Beginner",
  deployment: "Not sure",
  users_context: "College students",
  personalization: "Course, year and subject",
  reason: "Scattered notes and spreadsheets",
  journey: "Choose a goal → complete the main action → review the result",
  roles: "One primary user role",
  permissions: "Each person manages only their own saved work",
  priorities: "Keep the core features we discussed",
  future: "Nothing else for now",
  scope: "Personal project",
  constraints: "Free tier first; solo builder",
  ai_context: "The user’s explicit goal and authorized content",
  uploads: "Private documents and notes",
  notifications: "In-app updates for important changes",
  design: "Professional and minimal",
  success: "The core journey works on mobile, with recovery from invalid input",
};
export async function completeDiscovery(
  page: Page,
  idea: string,
  title?: string,
  overrides: Partial<Record<string, string>> = {},
) {
  await page.getByRole("button", { name: "Restart", exact: true }).click();
  await page.getByRole("button", { name: "Start over", exact: true }).click();
  const asked: string[] = [];
  for (let n = 0; n < 40; n++) {
    const form = page.locator("[data-discovery-question]");
    if (!(await form.count())) break;
    const id = (await form.getAttribute("data-discovery-question"))!;
    asked.push(id);
    await page
      .locator("#discovery-answer")
      .fill(id === "idea" ? idea : overrides[id] || defaults[id] || "Not sure");
    await page.locator("#discovery-answer").press("Enter");
    const useRecommendation = page.getByRole("button", {
      name: "Use this recommendation",
      exact: true,
    });
    if (await useRecommendation.count()) await useRecommendation.click();
  }
  await page
    .getByRole("heading", { name: "Here’s what I understand" })
    .waitFor();
  if (title) {
    const settings = page.locator(".discovery-details");
    if (!(await settings.getAttribute("open")))
      await settings.locator("summary").click();
    await page.getByLabel("Project name", { exact: true }).fill(title);
  }
  return asked;
}

/** Runs in the existing isolated audit server. Firebase/AI are test doubles. */
export async function runDiscoveryChecks(
  page: Page,
  base: string,
  setBlueprintMode?: (mode: string) => void | Promise<void>,
) {
  const cases = [
    {
      idea: "Personal developer portfolio",
      answers: { features: "About me, project work, contact links" },
      absent: ["payments", "realtime", "accounts", "data"],
    },
    {
      idea: "AI study assistant for college students",
      answers: {
        features: "Course-note Q&A, quizzes, progress tracking",
        workflow: "Upload course notes and save learning progress",
      },
      present: ["ai", "accounts", "workflow"],
    },
    {
      idea: "Food delivery application",
      answers: {
        users: "Customers, restaurants & delivery partners",
        features: "Menus, ordering, restaurant dashboard",
        workflow: "Delivery with maps, live order tracking and notifications",
        realtime: "Order tracking, driver location & notifications",
        payments: "One-time checkout",
      },
      present: ["users", "workflow", "payments", "security"],
    },
    {
      idea: "Simple landing page",
      answers: { features: "Product story, features, call to action" },
      absent: ["payments", "data", "realtime", "accounts"],
    },
    {
      idea: "SaaS feedback platform",
      answers: {
        users: "Teams in separate organizations",
        features: "Feedback board, project workspaces, admin dashboard",
        data: "Organizations, projects, feedback & votes",
        payments: "Subscriptions",
      },
      present: ["accounts", "data", "payments"],
    },
  ];
  for (const c of cases) {
    await page.goto(`${base}/?screen=create_project`);
    const asked = await completeDiscovery(page, c.idea, undefined, c.answers);
    for (const id of c.absent || [])
      assert.ok(!asked.includes(id), `${c.idea} should not ask ${id}`);
    for (const id of c.present || [])
      assert.ok(asked.includes(id), `${c.idea} should ask ${id}`);
    assert.equal(
      await page
        .getByRole("progressbar", { name: "Project understanding" })
        .getAttribute("aria-valuenow"),
      "100",
    );
    for (const width of [1920, 1440, 1366, 1280, 1024, 768, 430, 390, 360]) {
      await page.setViewportSize({ width, height: 900 });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        `Discovery overflow ${width}/${c.idea}`,
      );
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
  }
  await page
    .getByRole("heading", { name: "Your proposed blueprint", exact: true })
    .waitFor();
  const membership = page
    .locator(".discovery-schema-preview details")
    .filter({
      has: page.locator("summary strong", { hasText: "memberships" }),
    });
  await membership.locator("summary").click();
  assert.ok(await membership.getByText("role", { exact: false }).count());
  await membership.locator("summary").click();
  await page
    .getByText("Recommended tools · compare or change", { exact: true })
    .click();
  await page
    .getByRole("button", { name: /Show \d+ more tool categories/ })
    .click();
  assert.ok((await page.locator(".product-tool").count()) >= 8);
  await page
    .getByText("Recommended tools · compare or change", { exact: true })
    .click();
  assert.ok(
    await page
      .getByRole("button", { name: "Change Accounts & sign-in", exact: true })
      .count(),
  );
  // Refresh, skip, previous answer and editing should preserve the rest of a draft.
  await page.reload();
  await page
    .getByRole("heading", { name: "Here’s what I understand" })
    .waitFor();
  await page
    .getByRole("button", { name: "Edit Core features", exact: true })
    .click();
  await page
    .locator("#discovery-answer")
    .fill("Feedback collection, customer votes, team roadmap");
  await page.getByRole("button", { name: "Save answer", exact: true }).click();
  await page
    .getByRole("heading", { name: "Here’s what I understand" })
    .waitFor();
  await page
    .getByRole("button", { name: "Change Deployment", exact: true })
    .click();
  await page.getByRole("button", { name: "Skip for now", exact: true }).click();
  await page.reload();
  await page
    .getByRole("heading", { name: "Here’s what I understand" })
    .waitFor();
  assert.ok(
    await page
      .getByText(/Feedback collection, customer votes, team roadmap/)
      .count(),
  );
  await page.goBack();
  await page.goForward();
  await page
    .getByRole("heading", { name: "Here’s what I understand" })
    .waitFor();
  // A cloud write failure leaves the review and stable project ID intact.
  await page.evaluate(() =>
    Object.assign(window, { __AUDIT_CREATE_ERROR__: true }),
  );
  await page
    .getByRole("button", { name: "Looks Good — Build My Project", exact: true })
    .click();
  await page
    .getByRole("alert")
    .filter({ hasText: "Your discovery is safe" })
    .waitFor();
  const failedId = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("__audit_create_attempts") || "[]").at(-1),
  );
  await page.reload();
  await page
    .getByRole("heading", { name: "Here’s what I understand" })
    .waitFor();
  await page
    .getByRole("button", { name: "Looks Good — Build My Project", exact: true })
    .dblclick();
  await page.locator('main[data-screen="build_guide"]').waitFor();
  const attempts = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("__audit_create_attempts") || "[]"),
  );
  assert.equal(
    attempts.at(-1),
    failedId,
    "Retry after refresh saves the same project ID",
  );
  assert.equal(
    attempts.filter((id: string) => id === failedId).length,
    2,
    "Double click cannot create duplicate writes",
  );
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("__audit_cloud_projects") || "[]"),
  );
  assert.equal(
    saved.filter((p: { id: string }) => p.id === failedId).length,
    1,
  );
  if (setBlueprintMode) {
    await page.goto(`${base}/?screen=create_project`);
    await completeDiscovery(
      page,
      "AI study assistant for college students",
      "Offline discovery test",
      { features: "Quizzes, explanations, progress tracking" },
    );
    await setBlueprintMode("network-failure");
    await page
      .getByRole("button", {
        name: "Looks Good — Build My Project",
        exact: true,
      })
      .click();
    await page.locator('main[data-screen="build_guide"]').waitFor();
    const offlineProject = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("__audit_cloud_projects") || "[]").find(
        (p: { title: string }) => p.title === "Offline discovery test",
      ),
    );
    assert.equal(
      offlineProject.blueprint.geminiData.discovery.generation,
      "local-fallback",
    );
    assert.match(
      offlineProject.blueprint.overview.mentorNoteForBeginner,
      /local, deterministic/,
    );
    await setBlueprintMode("success");
  }
  await page.goto(`${base}/?screen=create_project`);
  const richAsked = await completeDiscovery(
    page,
    "I want a website for college students to upload notes, chat with Gemini, save progress, log in with Google, and deploy on Firebase. No payments.",
    "Notes Companion",
  );
  for (const area of ["accounts", "features", "ai", "data", "deployment"])
    assert.ok(
      !richAsked.includes(area),
      `Avoid repeating ${area} from the rich brief`,
    );
  await page
    .getByRole("button", { name: "Change Accounts & sign-in", exact: true })
    .click();
  assert.equal(await page.locator("#discovery-answer").inputValue(), "Google");
  await page.locator("#discovery-answer").fill("Google and email/password");
  await page.getByRole("button", { name: "Save answer", exact: true }).click();
  await page
    .getByRole("heading", { name: "Here’s what I understand" })
    .waitFor();
  await page
    .locator(".discovery-schema-preview details")
    .filter({
      has: page.locator("summary strong", { hasText: "study_content" }),
    })
    .locator("summary")
    .click();
  assert.ok(
    await page
      .locator(".discovery-schema-preview")
      .getByText("storagePath", { exact: false })
      .count(),
  );
  await page
    .getByRole("button", { name: "Looks Good — Build My Project", exact: true })
    .click();
  await page.locator('main[data-screen="build_guide"]').waitFor();
  const payload = await page.evaluate(
    () =>
      (window as typeof window & { __AUDIT_BLUEPRINT_REQUEST__: any })
        .__AUDIT_BLUEPRINT_REQUEST__,
  );
  assert.equal(payload.needsPayments, false);
  assert.ok(
    payload.discoveryPlan.tables.some(
      (table: { name: string }) => table.name === "study_content",
    ),
  );
  assert.ok(payload.securityRequirements.includes("Email/password"));
  await page.locator('main[data-screen="build_guide"]').waitFor();
  console.log(
    "Discovery browser checks passed: five adaptive ideas, nine widths, review, skip, edit, refresh/back, write failure and stable-ID retry.",
  );
}

export async function runLandingChecks(page: Page, base: string) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [width, height] of [
    [1920, 1080],
    [1728, 1117],
    [1536, 864],
    [1440, 900],
    [1366, 768],
    [1280, 800],
    [1280, 720],
    [1024, 768],
    [768, 1024],
    [430, 932],
    [390, 844],
    [360, 800],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto(`${base}/?screen=landing`);
    await page.locator("#landing-hero-title").waitFor();
    const layout = await page.evaluate(() => {
      const next = document.querySelector("#workflow")!.getBoundingClientRect();
      const actions = [
        ...document.querySelectorAll(".landing-hero-actions button"),
      ].map((n) => n.getBoundingClientRect());
      return {
        overflow: document.documentElement.scrollWidth > innerWidth + 1,
        nextTop: next.top,
        labelsVisible: [
          ...document.querySelectorAll(".dm-core-node-label"),
        ].every((n) => {
          const r = n.getBoundingClientRect();
          return r.left >= 0 && r.right <= innerWidth && r.width > 0;
        }),
        ctasOverlap: actions.some((a, i) =>
          actions
            .slice(i + 1)
            .some(
              (b) =>
                a.left < b.right &&
                a.right > b.left &&
                a.top < b.bottom &&
                a.bottom > b.top,
            ),
        ),
      };
    });
    assert.equal(layout.overflow, false, `Landing overflow at ${width}`);
    assert.equal(
      layout.labelsVisible,
      true,
      `Floating labels visible at ${width}`,
    );
    assert.equal(layout.ctasOverlap, false, `CTA overlap at ${width}`);
    if (width >= 1024)
      assert.ok(
        layout.nextTop >= height - 1,
        `Only the hero occupies the opening viewport at ${width}×${height}`,
      );
    assert.equal(
      await page
        .locator(".dm-core-nucleus,.dm-logo-core,.dm-logo-core-field")
        .count(),
      0,
    );
    assert.ok(await page.locator(".dm-core-hero-mark path").count());
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  const scroll = page.getByRole("button", {
    name: "Scroll to system overview",
    exact: true,
  });
  await scroll.focus();
  await page.keyboard.press("Enter");
  assert.ok(
    await page.evaluate(() => window.scrollY > 0),
    "Scroll cue is keyboard operable with reduced motion",
  );
  console.log(
    "Landing checks passed: twelve viewport sizes, visible floating labels, aligned CTAs, full-viewport hero composition and sphere removal.",
  );
}
