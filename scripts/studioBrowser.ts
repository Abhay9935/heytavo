import assert from 'node:assert/strict';
import type { Page } from 'playwright-core';

export async function studioBrowser(page: Page, base: string) {
  const button = (name: string) => page.getByRole('button', { name, exact: true }).first();
  await page.addInitScript(() => {
    if (window !== window.top) return;
    Reflect.set(window, '__AUDIT_STUDIO_CALLS__', []);
    localStorage.setItem(
      'devmentor_vibe_workspace:audit-user:usage:' + new Date().toISOString().slice(0, 10),
      '20',
    );
  });
  const workerCalls: unknown[] = [];
  let exhausted = true;
  await page.route('**/api/workspace/mentor', (route) => {
    const { selection } = route.request().postDataJSON();
    workerCalls.push(selection);
    return route.fulfill(
      exhausted
        ? { status: 429, json: { error: 'Rate limit' } }
        : {
            json: {
              selection,
              answer: JSON.stringify({ 'index.html': '<main>Shared free model</main>', 'script.js': '' }),
            },
          },
    );
  });
  const calls = () => page.evaluate(() => Reflect.get(window, '__AUDIT_STUDIO_CALLS__'));
  await page.goto(base + '/?screen=vibe_workspace&project=audit-alpha');
  const editor = page.getByLabel('Edit index.html', { exact: true });
  await editor.waitFor();
  const original = await editor.inputValue();
  const frame = page.frameLocator('iframe[title="Local Vibe Workspace preview"]');
  await frame.locator('h1').waitFor();
  assert.doesNotMatch(await page.locator('.ht-builder').innerText(), /billing|credits|paid|API key/i);
  const options = await page.getByLabel('Studio model').locator('option').allTextContents();
  assert.ok(options.length >= 3 && options.every((option) => option.includes('Free')));
  await page.screenshot({ path: '/tmp/studio.png' });
  await page.getByLabel('Build instructions').fill('Add counter');
  await button('Build with AI').click();
  await button('Apply changes').waitFor();
  assert.deepEqual(await calls(), ['gemini-3.5-flash-lite', 'gemini-3.8-flash']);
  await page.getByText(/Switched to Tavo AI Flow/).waitFor();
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
  await button('Explain').click();
  await page
    .getByText(/Mentor fixture for Audit Alpha/)
    .first()
    .waitFor();
  assert.deepEqual(await calls(), ['gemini-3.5-flash-lite', 'gemini-3.8-flash']);
  await page.evaluate(() => Reflect.set(window, '__AUDIT_STUDIO_LIMIT__', 'all'));
  await page.locator('.ht-builder').getByRole('button', { name: 'Build', exact: true }).click();
  await page.getByLabel('Build instructions').fill('Attempt while at capacity');
  await button('Build with AI').click();
  await page.getByText(/All available free models/).waitFor();
  assert.equal(await editor.inputValue(), original);
  assert.equal((await calls()).length, 5);
  assert.equal(await page.getByText(/private quota fixture/).count(), 0);
  if (options.length > 3) {
    const expected = { connectionId: 'workers-free', modelId: 'qwen-coder-32b' };
    assert.deepEqual(workerCalls, [expected]);
    exhausted = false;
    await button('Build with AI').click();
    await button('Apply changes').waitFor();
    assert.deepEqual(workerCalls, [expected, expected]);
    await button('Discard').click();
    assert.equal(await editor.inputValue(), original);
  }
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
