import assert from 'node:assert/strict';
import type { Page } from 'playwright-core';

export async function studioBrowser(page: Page, base: string) {
  const button = (name: string) => page.getByRole('button', { name, exact: true }).first();
  await page.goto(base + '/?screen=vibe_workspace&project=audit-alpha');
  const editor = page.getByLabel('Edit index.html', { exact: true });
  await editor.waitFor();
  const original = await editor.inputValue();
  const frame = page.frameLocator('iframe[title="Local Vibe Workspace preview"]');
  await frame.locator('h1').waitFor();
  await page.screenshot({ path: '/tmp/studio.png' });
  await page.getByLabel('Build instructions').fill('Add counter');
  await button('Build with AI').click();
  await button('Apply changes').waitFor();
  assert.equal(await editor.inputValue(), original);
  await button('Apply changes').click();
  await frame.getByText('Count', { exact: true }).click();
  await frame.getByText('Clicked').waitFor();
  await button('Edit preview text').click();
  await frame.getByText('Count', { exact: true }).click();
  await page.getByLabel('Element text').fill('Test <one>');
  await button('Update text').click();
  await frame.getByText('Test <one>').waitFor();
  assert.match(await editor.inputValue(), /Test &lt;one&gt;/);
  await button('Terminal').click();
  await page.getByLabel('Studio command').fill('check');
  await button('Execute').click();
  await page.getByText(/Source checks passed/).waitFor();
  await page.getByLabel('Studio command').fill('test');
  await button('Execute').click();
  await page.getByText(/1 assertions passed/).waitFor();
  await page.reload();
  await editor.waitFor();
  assert.match(await editor.inputValue(), /Test &lt;one&gt;/);
  await button('History').click();
  await page.locator('.ht-builder button').filter({ hasText: 'Restore' }).first().click();
  await button('Apply changes').click();
  assert.equal(await editor.inputValue(), original);
  await page.setViewportSize({ width: 360, height: 800 });
  for (const tool of ['Build', 'Terminal', 'History', 'Deploy']) {
    await page.locator('.ht-builder').getByRole('button', { name: tool, exact: true }).click();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), tool);
  }
  await page.getByLabel('GitHub token').fill('fixture-only');
  await button('History').click();
  await page.locator('.ht-builder').getByRole('button', { name: 'Deploy', exact: true }).click();
  assert.equal(await page.getByLabel('GitHub token').inputValue(), '');
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.locator('header select').selectOption('audit-beta');
  await page.waitForFunction(() => location.search.includes('audit-beta'));
  assert.notEqual(await editor.inputValue(), original);
  console.log('Studio browser workflow passed');
}
