import { newDiscovery } from '../src/components/discovery/discoveryEngine';
import { projectFromDiscovery } from '../src/components/discovery/discoveryProject';
import { applyProductPlan, getProductPlan } from '../src/project/productPlan';
import assert from 'node:assert/strict';
import type { Page } from 'playwright-core';
import { screenRegistry, type CanonicalScreenId } from '../src/navigation/screenRegistry';

export async function reviewScreens(page: Page, base: string, ready: (page: Page, screen: string) => Promise<void>) {
  await page.addInitScript(() => {
    if (location.search.includes('screen=login')) Reflect.set(window, '__AUDIT_AUTH__', false);
  });
  await page.route('**/api/workspace/health', route => route.fulfill({
    json: { service: 'heytavo-workspace', runnerConfigured: false },
  }));
  await page.route('**/api/workspace/models', route => route.fulfill({
    json: { connections: [{
      id: 'workers-free', provider: 'cloudflare', label: 'Free', status: 'connected', keyProviders: ['openai'],
      models: [{ id: 'llama-3.3-70b', name: 'Llama 3.3 70B' }, { id: 'qwen-coder-32b', name: 'Qwen2.5 Coder 32B' }],
    }] },
  }));

  for (const id of Object.keys(screenRegistry) as CanonicalScreenId[]) {
    await page.setViewportSize({ width: 1440, height: 960 });
    await page.goto(base + '/?screen=' + id);
    await ready(page, id);
    await page.locator('main h1').first().waitFor();
    if (id === 'specification') {
      await page.getByRole('button', { name: 'Pin Specification', exact: true }).click();
      await page.reload();
      await page.getByRole('button', { name: 'Shortcut to Specification' }).waitFor();
      await page.getByRole('button', { name: 'Unpin Specification' }).click();
    }
    if (id === 'frontend_planner') await page.getByRole('tab', { name: 'Build Steps', exact: true }).click();
    if (id === 'models') await page.locator('.model-list').waitFor();
    for (const width of [320, 640, 1440, 390]) {
      await page.setViewportSize({ width, height: width < 768 ? 844 : 960 });
      await page.evaluate(() => document.fonts.ready);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), id + ' at ' + width);
      if (width !== 1440 && width !== 390) continue;
      for (const theme of ['dark', 'light']) {
        await page.evaluate(t => { document.documentElement.dataset.devmentorTheme = t; }, theme);
        await page.screenshot({ path: `.debug/review/${id}-${width}-${theme}.jpg`, animations: 'disabled' });
      }
    }
    if (id === 'models') {
      await page.getByRole('button', { name: 'API connections' }).click();
      assert.equal(await page.getByLabel('Provider API key').count(), 0);
      await page.getByRole('button', { name: 'Connect an API account' }).click();
      assert.equal(await page.getByLabel('Provider API key').getAttribute('type'), 'password');
      await page.getByRole('button', { name: 'Free models', exact: true }).click();
      await page.locator('.model-list a').first().click();
      await ready(page, 'ai_copilot');
      assert.equal(new URL(page.url()).searchParams.get('freeModel'), 'llama-3.3-70b');
    }
    if (id === 'pages_planner') {
      await page.getByLabel('Search pages', { exact: true }).fill('nomatchingroutenow');
      await page.getByRole('button', { name: 'Clear filters' }).click();
      await page.getByRole('region', { name: 'Route details' }).waitFor();
    }
    if (id === 'settings') {
      await page.getByRole('button', { name: 'amber', exact: true }).click();
      await page.waitForFunction(() => document.documentElement.dataset.devmentorAccent === 'amber');
    }
    const picker = page.locator('.guide-picker select').first();
    if (await picker.isVisible() && await picker.locator('option[value="Workspace"]').count()) {
      await picker.selectOption('Workspace');
      const workspace = page.locator('.implementation-panel[data-guide-view="Workspace"]').first();
      await workspace.getByRole('heading').first().waitFor();
      await workspace.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `.debug/nested/${id}.jpg`, animations: 'disabled' });
    }
    console.log('Reviewed', id);
  }

  const draft = newDiscovery();
  draft.details.title = 'Clinic requests';
  draft.answers = {
    idea: 'Clinic appointment requests', features: 'Choose a doctor and request a time',
    users: 'Visitors and staff', accounts: 'No login',
  };
  const clinic = projectFromDiscovery(draft, 'audit-user');
  const legacy = applyProductPlan(clinic, { ...getProductPlan(clinic).requirements, domain: 'education' });
  await page.evaluate(project => localStorage.setItem('__audit_cloud_projects', JSON.stringify([project])), legacy);
  await page.goto(base + '/?screen=specification&project=' + legacy.id);
  await page.locator('.requirement summary').filter({ hasText: 'Appointments' }).click();
  const story = await page.locator('.requirement[open]').allInnerTexts();
  assert.match(story.join(' '), /Pending staff review/);
  assert.doesNotMatch(story.join(' '), /Learning dashboard|I want to I want to/i);
  await page.goto(base + '/?screen=pages_planner&project=' + legacy.id);
  await page.getByLabel('Search pages', { exact: true }).fill('/appointments');
  const detail = page.getByRole('region', { name: 'Route details' });
  await detail.getByRole('heading', { name: 'Appointments', exact: true }).waitFor();
  assert.match(await detail.innerText(), /Pending staff review/);
  await page.goto(base + '/?screen=settings');
  await page.getByRole('button', { name: 'amber', exact: true }).click();
  await page.getByRole('button', { name: 'Save Settings' }).click();
  await page.waitForFunction(() => localStorage.getItem('devmentor_accent') === 'amber');
  await page.goto(base + '/?screen=dashboard');
  await ready(page, 'dashboard');
  assert.equal(await page.evaluate(() => document.documentElement.dataset.devmentorAccent), 'amber');
}
