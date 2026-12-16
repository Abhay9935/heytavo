import assert from 'node:assert/strict';
import type { Page } from 'playwright-core';

export const click = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

export async function answer(page: Page, text: string) {
  await page.getByRole('textbox', { name: 'Your reply' }).fill(text);
  await click(page, 'Send reply');
}

async function finishQuestions(page: Page) {
  const review = page.getByRole('button', { name: 'Review my blueprint', exact: true });
  const defer = page.getByRole('button', { name: 'Decide later', exact: true });
  for (let i = 0; i < 10; i += 1) {
    await review.or(defer).first().waitFor();
    if (await review.isVisible()) return;
    await defer.click();
  }
  await review.waitFor();
}

async function approveBlueprint(page: Page, tool: string, title?: string) {
  await click(page, 'Review my blueprint');
  await page.getByRole('heading', { name: 'Review your Project Blueprint' }).waitFor();
  if (title) await page.getByLabel('Project name').fill(title);
  await click(page, 'Approve blueprint');
  await page.getByText('Which AI tool will you use to build this project?', { exact: true }).waitFor();
  await page.getByRole('radio', { name: tool, exact: true }).check();
  await click(page, 'Confirm build tool');
}

export async function completeDiscovery(page: Page, idea: string, title?: string, extras?: { features?: string }) {
  await answer(page, extras?.features ? `${idea}. Include ${extras.features}.` : idea);
  await finishQuestions(page);
  await approveBlueprint(page, 'Codex', title);
}

export async function runJourneyChecks(page: Page, base: string) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  page.setDefaultTimeout(12_000);
  await page.addInitScript(() => { Reflect.set(window, '__AUDIT_INTAKE_PROVIDER__', true); });
  await page.goto(`${base}/?screen=landing`);
  await page.locator('.engineer-copy').getByRole('button', { name: 'Plan my project' }).click();
  await page.getByText('What would you like to build?', { exact: true }).waitFor();
  await page.evaluate(() => sessionStorage.setItem('__audit_intake_retry', 'once'));
  await answer(page, 'I want students to book a demo class.');
  await page.getByRole('alert').filter({ hasText: 'Your reply is still here' }).waitFor();
  assert.equal(await page.getByLabel('Your reply').inputValue(), 'I want students to book a demo class.');
  await page.getByText('Question 1 of 10 · Project idea', { exact: true }).waitFor();
  await click(page, 'Retry');
  await page.getByText('How do students book with you today?', { exact: true }).waitFor();
  await page.getByText('Question 2 of 10 · Current booking process', { exact: true }).waitFor();
  await page.getByRole('textbox', { name: 'Your reply' }).fill('I have an unsent reply');
  await click(page, 'View my blueprint');
  await page.getByRole('dialog', { name: 'Project Blueprint' }).getByText('I want students to book a demo class').waitFor();
  await click(page, 'Back to chat');
  assert.equal(await page.getByRole('textbox', { name: 'Your reply' }).inputValue(), 'I have an unsent reply');
  const keyboardVisibleHeight = 510;
  await page.evaluate((height) => {
    Object.defineProperty(window.visualViewport, 'height', { value: height, configurable: true });
    window.visualViewport?.dispatchEvent(new Event('resize'));
  }, keyboardVisibleHeight);
  const send = await page.getByRole('button', { name: 'Send reply', exact: true }).boundingBox();
  assert.ok(send && send.y + send.height <= keyboardVisibleHeight);
  await page.evaluate(() => {
    Reflect.deleteProperty(window.visualViewport!, 'height');
    window.visualViewport?.dispatchEvent(new Event('resize'));
  });
  assert.equal(await page.getByRole('button', { name: 'View my blueprint' }).evaluate((node) => node === document.activeElement), true);
  await page.evaluate(() => sessionStorage.setItem('__audit_intake_retry', 'once'));
  await click(page, 'WhatsApp');
  await click(page, 'Continue without AI');
  await page.getByRole('button', { name: 'Try Tavo AI again' }).waitFor();
  await click(page, 'View my blueprint');
  const sheet = page.getByRole('dialog', { name: 'Project Blueprint' });
  await sheet.getByRole('button', { name: 'Book on WhatsApp', exact: true }).click();
  await sheet.getByText('Preview only. No message will be sent.', { exact: true }).waitFor();
  await sheet.getByRole('button', { name: 'Use this', exact: true }).click();
  await sheet.getByRole('button', { name: 'Ask about this: Book on WhatsApp' }).click();
  await page.evaluate(() => sessionStorage.setItem('__audit_intake_retry', 'once'));
  await answer(page, 'Can we do this another way?');
  await page.getByText('Suggested change', { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => sessionStorage.getItem('__audit_intake_retry')), 'once');
  await page.evaluate(() => sessionStorage.removeItem('__audit_intake_retry'));
  await click(page, 'Accept change');
  await page.reload();
  await click(page, 'View my blueprint');
  await sheet.getByRole('button', { name: 'Choose a time online', exact: true }).waitFor();
  await click(page, 'Back to chat');
  for (let i = 0; i < 3; i += 1) await click(page, 'Decide later');
  await page.getByText(/Question 6 of 10/).waitFor();
  await page.getByLabel('Your reply').fill('My saved draft before leaving');
  await page.reload();
  await page.getByText(/Question 6 of 10/).waitFor();
  assert.equal(await page.getByLabel('Your reply').inputValue(), 'My saved draft before leaving');
  assert.equal(await page.getByText('Which AI tool will you use to build this project?', { exact: true }).count(), 0);
  await finishQuestions(page);
  await click(page, 'Review my blueprint');
  await page.getByRole('heading', { name: 'Review your Project Blueprint' }).waitFor();
  await page.getByRole('listitem').filter({ hasText: 'Choose a time online' }).waitFor();
  await page.getByRole('heading', { name: 'Open decisions', exact: true }).waitFor();
  await click(page, 'Approve blueprint');
  await click(page, 'Help me choose');
  await page.getByLabel('Which starting point best describes you?').selectOption('new:beginner');
  await page.getByText('Tavo recommends Lovable').waitFor();

  await page.evaluate(() => {
    localStorage.removeItem('devmentor_discovery:audit-user:v1');
    localStorage.removeItem('devmentor_discovery:audit-user:v1:reply');
    sessionStorage.removeItem('devmentor_discovery:audit-user:v1:reply');
  });
  await page.reload();
  await answer(page, 'Build a coaching website for students to book a demo class. Include instant booking with one customer per slot. Today, staff confirm demo bookings through WhatsApp. Success means customers get their confirmation without calling us. I will use Codex with our existing codebase.');
  await page.getByText('What information does your staff need before they can confirm a seat?', { exact: true }).waitFor();
  assert.equal(await page.getByText('How do students book with you today?', { exact: true }).count(), 0);
  await answer(page, 'Name, class and preferred time');
  await finishQuestions(page);
  await click(page, 'Review my blueprint');
  await page.getByLabel('Project name').fill('Coaching demo');
  await click(page, 'Approve blueprint');
  assert.ok(await page.getByRole('radio', { name: 'Codex', exact: true }).isChecked());
  await click(page, 'Confirm build tool');
  await click(page, 'Save project and blueprint');
  await click(page, 'View blueprint');
  await page.getByRole('heading', { name: 'Blueprint', exact: true }).waitFor();
  await page.getByRole('link', { name: 'Build prompt', exact: true }).click();
  const codexMaster = await page.getByLabel('Prompt text', { exact: true }).inputValue();
  assert.match(codexMaster, /Inspect the existing repository/);
  assert.match(codexMaster, /Confirm bookings instantly, with one customer per slot/);
  assert.match(codexMaster, /Open decisions/);
  await click(page, 'Edit prompt');
  await page.getByLabel('Prompt text', { exact: true }).fill(codexMaster + '\n\nRetain my verification note.');
  await click(page, 'Save edited prompt');
  await page.getByText('Prompt saved.', { exact: true }).waitFor();
  await click(page, 'Change AI tool');
  await page.getByRole('radio', { name: 'Lovable', exact: true }).check();
  await click(page, 'Confirm build tool');
  await page.getByRole('heading', { name: 'Your build prompt for Lovable' }).waitFor();
  await click(page, 'Refresh from blueprint');
  await page.waitForFunction(() => (document.querySelector('.journey-prompt textarea') as HTMLTextAreaElement)?.value.includes('Build the workflow in Lovable'));
  const lovableMaster = await page.getByLabel('Prompt text', { exact: true }).inputValue();
  assert.match(lovableMaster, /empty, loading, success, and error states/);
  assert.match(lovableMaster, /Confirm bookings instantly, with one customer per slot/);
  assert.match(lovableMaster, /Retain my verification note/);
  await page.getByRole('link', { name: 'Blueprint', exact: true }).click();
  const booking = page.locator('li').filter({ has: page.getByRole('heading', { name: 'Confirm bookings instantly, with one customer per slot' }) });
  await booking.getByRole('link', { name: 'Choose a booking slot', exact: true }).click();
  await click(page, 'Walk me through it');
  await page.getByText('Open the booking page and select one available time.', { exact: false }).waitFor();
  await click(page, 'Generate build prompt');
  const slotPrompt = await page.getByLabel('Prompt text').inputValue();
  assert.match(slotPrompt, /cannot be selected/);
  await page.getByLabel('What happened?').fill('The displayed slot did not select.');
  await click(page, 'Save attempt');
  await page.getByText('Attempt saved.', { exact: true }).waitFor();
  await click(page, 'I’m stuck');
  await page.getByText(/Reproduce it once/).waitFor();
  await page.getByLabel('What happened?').fill('Selected 10 AM and the unavailable slot was disabled.');
  await page.getByRole('checkbox', { name: /I ran the checks/ }).check();
  await click(page, 'Verify result');
  await page.getByText('Verification recorded.', { exact: true }).waitFor();
  await page.getByRole('link', { name: 'Overview', exact: true }).click();
  await page.getByRole('link', { name: 'Continue building', exact: true }).click();
  await click(page, 'Generate build prompt');
  const recommendation = page.locator('aside').filter({ has: page.getByRole('heading', { name: 'Tavo recommends' }) });
  await recommendation.getByText(/customers get their confirmation without calling us/).waitFor();
  await click(page, 'Dismiss recommendation');
  await recommendation.getByText('Dismissed', { exact: true }).waitFor();
  await click(page, 'Revisit recommendation');
  await click(page, 'Accept recommendation');
  await recommendation.getByText('Accepted as a verification activity.').waitFor();
  const confirmationPrompt = await page.getByLabel('Prompt text').inputValue();
  assert.notEqual(confirmationPrompt, slotPrompt);
  assert.match(confirmationPrompt, /Exactly one succeeds/);
  await click(page, 'Edit prompt');
  await page.getByLabel('Prompt text').fill(confirmationPrompt + '\n\nKeep this manual edit.');
  await click(page, 'Save edited prompt');
  await page.getByText('Prompt saved.', { exact: true }).waitFor();
  await page.reload();
  await click(page, 'Generate build prompt');
  assert.match(await page.getByLabel('Prompt text').inputValue(), /Keep this manual edit/);
  await click(page, 'Copy build prompt');
  await page.getByText('Prompt copied. Milestone status did not change.', { exact: true }).waitFor();
  assert.match(await page.getByRole('button', { name: /Confirm the booking Current/ }).innerText(), /suggested/i);
  const actual = new URL(page.url());
  assert.ok(actual.searchParams.get('project'));
  assert.match(actual.searchParams.get('item') || '', /confirmation/);
  await page.getByRole('link', { name: 'Blueprint', exact: true }).click();
  await booking.getByRole('button', { name: 'Request a change', exact: true }).click();
  await page.getByLabel('Proposed requirement').fill('Confirm bookings instantly, with one customer per slot and an email receipt.');
  await click(page, 'Save proposal');
  await booking.getByRole('heading', { name: 'Confirm bookings instantly, with one customer per slot', exact: true }).waitFor();
  await click(page, 'Review change');
  await click(page, 'Confirm requirement');
  await page.getByRole('heading', { name: 'Confirm bookings instantly, with one customer per slot and an email receipt.', exact: true }).waitFor();
  await page.goto(actual.href);
  await click(page, 'Generate build prompt');
  await page.getByText(/Out of date/).waitFor();
  assert.match(await page.getByLabel('Prompt text').inputValue(), /Keep this manual edit/);
  await click(page, 'Refresh from blueprint');
  await page.getByText('Prompt saved.', { exact: true }).waitFor();
  assert.match(await page.getByLabel('Prompt text').inputValue(), /email receipt/);
  assert.match(await page.getByLabel('Prompt text').inputValue(), /Keep this manual edit/);
  await page.getByRole('link', { name: 'Master build prompt', exact: true }).click();
  await click(page, 'Refresh from blueprint');
  await page.waitForFunction(() => (document.querySelector('.journey-prompt textarea') as HTMLTextAreaElement)?.value.includes('email receipt'));
  assert.match(await page.getByLabel('Prompt text', { exact: true }).inputValue(), /Retain my verification note/);
  await page.goto(`${base}/?screen=architecture_spec&project=audit-beta`);
  await page.getByRole('heading', { name: 'Blueprint', exact: true }).waitFor();
  await page.goto(`${base}/?screen=roadmap&project=unowned`);
  await page.getByRole('heading', { name: 'Project unavailable' }).waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  console.log('Journey passed: short and detailed intake, retry, deferral, resume, separate tool selection, tool switching, prompt refresh with edits, roadmap checks, and project access.');
}
