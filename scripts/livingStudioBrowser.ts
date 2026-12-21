import assert from 'node:assert/strict';
import type { Page } from 'playwright-core';
import { simulateInbox } from '../server/inboxSimulation';

export async function runLivingStudioChecks(page: Page, base: string) {
  page.setDefaultTimeout(8000);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const input = (name: string) => page.getByLabel(name, { exact: true });
  const panel = page.locator('section.living-studio');
  const tab = (name: string) =>
    page.getByRole('navigation', { name: 'Studio tools' }).getByRole('button', { name, exact: true }).click();
  const preview = (title: string) => page.frameLocator('iframe[title="' + title + '"]');
  const capture = async (name: string) => {
    const rect = await panel.boundingBox();
    assert.ok(rect && rect.x >= 0 && rect.x + rect.width <= page.viewportSize()!.width + 1, name);
    assert.ok(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1), name + ' overflow');
    await panel.screenshot({ path: '.debug/living/' + name + '.png' });
  };
  await page.goto(base + '/?screen=vibe_workspace');
  await button('script.js').click();
  const broken =
    "document.getElementById('wrong')?.addEventListener('click',()=>{document.getElementById('status').textContent='Saved it';});";
  await input('Edit script.js').fill(broken);
  await tab('Simulation');
  await page.evaluate(() => Reflect.set(window, '__STUDIO_VERIFY_DENIED__', true));
  await button('Plan with AI').click();
  await panel.getByText(/AI_APP_CHECK · fetch-status-error · HTTP 403/).waitFor();
  assert.doesNotMatch(await panel.innerText(), /private error detail/);
  await page.evaluate(() => Reflect.set(window, '__STUDIO_VERIFY_DENIED__', false));
  await page.evaluate(() => Reflect.set(window, '__INVALID_PLAN__', true));
  await button('Plan with AI').click();
  await panel.getByText(/AI_RESPONSE · invalid-format/).waitFor();
  await page.evaluate(() => Reflect.set(window, '__INVALID_PLAN__', false));
  await button('Plan with AI').click();
  await panel.getByText(/AI plan ready/).waitFor();
  await input('Expected new text (optional)').fill('Saved it');
  await button('Run simulation').click();
  await panel.getByText(/Review needed/).waitFor();
  await capture('repair');
  await button('Approve selector repair').click();
  await button('Replay last run').click();
  await panel.getByText(/Expected text appeared/).waitFor();
  await button('Inspect last action').click();
  await preview('Inspect draft').getByRole('button').click();
  await panel.getByText('Markup candidate').waitFor();
  await panel.getByText('Style candidate').waitFor();
  await panel.getByText('Observed listener registration').waitFor();
  await capture('dna');
  await button('script.js · line 1').click();
  const fixed = broken.replace('wrong', 'primary-action');
  assert.equal(
    await input('Edit script.js').evaluate((el: HTMLTextAreaElement) =>
      el.value.slice(el.selectionStart, el.selectionEnd),
    ),
    fixed,
  );
  await tab('Forecast');
  await panel.getByText(/DOM nodes/).waitFor();
  await panel.getByText(/100,000 calls per day/).waitFor();
  await input('Daily users').fill('20000');
  await panel.getByText(/200,000 calls per day/).waitFor();
  await input('Time per query (ms)').fill('500');
  await panel.getByText(/Demand reaches the pool limit/).waitFor();
  await input('Active hours per day').fill('0');
  await panel.getByRole('alert').waitFor();
  await tab('Time Travel');
  await input('Version name').fill('Passing build');
  await button('Save local version').click();
  await tab('Variants');
  await button('Generate three versions').click();
  for (const name of ['Minimal', 'Premium', 'Experimental']) {
    const frame = preview(name + ' version');
    await frame.getByRole('button', { name: 'Save' }).press('Enter');
    await frame.getByText('Saved', { exact: true }).waitFor();
  }
  await panel.getByRole('combobox', { name: 'Design', exact: true }).selectOption('1');
  await panel.getByRole('combobox', { name: 'Interaction', exact: true }).selectOption('2');
  await preview('Combined draft').getByRole('button', { name: 'Save', exact: true }).press('Enter');
  await preview('Combined draft')
    .getByRole('button', { name: /Start over/ })
    .waitFor();
  await capture('variants');
  await button('Approve combined draft').click();
  await button('Explore lesson').click();
  await panel.getByText(/design from Premium and interaction from Experimental/).waitFor();
  await panel
    .getByText(/Practice the change/)
    .first()
    .click();
  await input('Practice line for index.html').fill('incorrect');
  await button('Check answer').click();
  await panel.getByText(/Try again/).waitFor();
  await input('Practice line for index.html').fill(
    '<section class="studio-feature" aria-label="Interactive feature">',
  );
  await button('Check answer').click();
  await panel.getByText(/Correct ·/).waitFor();
  await page.reload();
  await tab('Time Travel');
  await panel.getByRole('button', { name: /Passing build/ }).click();
  await panel.getByText(/Run both previews/).click();
  await button('Start side-by-side previews').click();
  await preview('History preview 0').getByRole('button', { name: 'Save', exact: true }).waitFor();
  await preview('History preview 1').getByRole('button', { name: 'Try primary action' }).waitFor();
  await capture('history');
  await button('Restore this version').click();
  await button('Confirm restore').click();
  await tab('Files');
  assert.doesNotMatch(await input('Edit index.html').inputValue(), /studio-feature/);
  await page.locator('header select').selectOption('audit-beta');
  await tab('Time Travel');
  await panel.getByText(/Save your first version/).waitFor();
  await tab('Files');
  let sent = false;
  page.on('request', (request) => {
    if (request.url().includes('/api/example')) sent = true;
  });
  await input('Edit index.html').fill(
    '<form action="/api/example"><label>Email<input type=email required></label><button>Join</button></form><output></output>',
  );
  await button('script.js').click();
  await input('Edit script.js').fill(
    "document.querySelector('form').onsubmit=()=>{fetch('/api/example?secret=private',{method:'POST'}).catch(()=>{});document.querySelector('output').textContent=navigator.onLine?'Sent':'Offline draft'};",
  );
  await tab('Simulation');
  await input('Simulate offline mode').check();
  await input('Expected new text (optional)').fill('Offline draft');
  await button('Run simulation').click();
  await panel.getByText(/Expected text appeared/).waitFor();
  await panel.getByText(/Filled Email/).waitFor();
  await button('Repeat click').click();
  await button('Run simulation').click();
  await panel.getByText(/3. Clicked Join/).waitFor();
  await panel.getByText(/Expected text appeared/).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await capture('mobile-simulation');
  await tab('Code DNA');
  await panel.getByText('Markup candidate').waitFor();
  await panel.getByText('POST /api/example', { exact: true }).waitFor();
  assert(!sent);
  assert.doesNotMatch(await panel.innerText(), /secret=private/);
  await capture('mobile-dna');
  await tab('Variants');
  await button('Generate three versions').click();
  await capture('mobile-variants');
  await page.setViewportSize({ width: 320, height: 720 });
  await tab('Forecast');
  await capture('small-forecast');
  await page.setViewportSize({ width: 1440, height: 1000 });
  await tab('Variants');
  await panel.getByRole('combobox', { name: 'Feature type', exact: true }).selectOption('Custom AI');
  await input('Feature description').fill('Sample button');
  await button('Generate three with AI').click();
  await button('Run reviewed versions in sandbox').waitFor();
  assert.equal(await panel.locator('iframe').count(), 0);
  await button('Run reviewed versions in sandbox').click();
  await preview('Premium version').getByRole('button', { name: 'Two' }).press('Enter');
  await preview('Premium version').getByText('Done').waitFor();
  await button('Approve combined draft').click();
  await tab('Learn');
  await panel.getByRole('checkbox').check();
  await tab('Files');
  await button('index.html').click();
  await button('Improve').click();
  await page.getByText('Compare current and proposed file').click();
  await button('Use returned code in local draft').click();
  await panel.getByText(/The heading identifies this page/).waitFor();
  await page.goto(base + '/?screen=deployment');
  await page.getByRole('tab', { name: 'Release checklist workspace', exact: true }).click();
  await button('Generate request inbox').click();
  await page.getByText('Simulate visitors and inspect inbox code').click();
  await page.route('**/api/**/simulate', (route) => route.fulfill({ json: simulateInbox() }));
  await button('Run inbox scenario').click();
  await page.getByText('All six checks passed').waitFor();
  await preview('Inspect draft').getByRole('button', { name: 'Send request' }).click();
  for (const label of ['POST /api/submit', 'Table · requests', 'Related test'])
    await page.getByText(label, { exact: true }).first().waitFor();
  await preview('Inspect draft').getByRole('button', { name: 'Decline' }).click();
  await page.getByText('POST /api/decide', { exact: true }).waitFor();
  await page.getByText(/Staff only · pending records only/).waitFor();
}
