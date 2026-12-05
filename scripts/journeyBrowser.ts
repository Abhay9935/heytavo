import assert from 'node:assert/strict';
import type { Page } from 'playwright-core';

export const click = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

export async function answer(page: Page, text: string) {
  await page.getByRole('textbox', { name: 'Your reply' }).fill(text);
  await click(page, 'Send reply');
}

export async function completeDiscovery(page: Page, idea: string, title?: string, extras?: { features?: string }) {
  await answer(page, extras?.features ? `${idea}. Include ${extras.features}.` : idea);
  await page.getByRole('button', { name: /^(Looks good|Review my plan)$/ }).waitFor();
  if (await page.getByRole('button', { name: 'Review my plan', exact: true }).isVisible()) await click(page, 'Review my plan');
  await click(page, 'Looks good');
  if (title) await page.getByLabel('Project name').fill(title);
}

export async function runJourneyChecks(page: Page, base: string) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  page.setDefaultTimeout(12_000);
  await page.goto(`${base}/?screen=landing`);
  await page.locator('.engineer-copy').getByRole('button', { name: 'Plan my project' }).click();
  await page.getByText('What would you like to build?', { exact: true }).waitFor();
  await answer(page, 'I want students to book a demo class.');
  await page.getByText('How do students book with you today?', { exact: true }).waitFor();
  await page.getByRole('textbox', { name: 'Your reply' }).fill('I have an unsent reply');
  await click(page, 'View my blueprint');
  await page.getByRole('dialog', { name: 'Project Blueprint' }).getByText('I want students to book a demo class').waitFor();
  await click(page, 'Back to chat');
  assert.equal(await page.getByRole('textbox', { name: 'Your reply' }).inputValue(), 'I have an unsent reply');
  assert.equal(await page.getByRole('button', { name: 'View my blueprint' }).evaluate((node) => node === document.activeElement), true);
  await click(page, 'WhatsApp');
  await click(page, 'View my blueprint');
  const sheet = page.getByRole('dialog', { name: 'Project Blueprint' });
  await sheet.getByRole('button', { name: 'Book on WhatsApp', exact: true }).click();
  await sheet.getByText('Preview only. No message will be sent.', { exact: true }).waitFor();
  await sheet.getByRole('button', { name: 'Use this', exact: true }).click();
  await sheet.getByRole('button', { name: 'Ask about this: Book on WhatsApp' }).click();
  await answer(page, 'Can we do this another way?');
  await page.getByText('Suggested change', { exact: true }).waitFor();
  await click(page, 'Accept change');
  await page.reload();
  await click(page, 'View my blueprint');
  await sheet.getByRole('button', { name: 'Choose a time online', exact: true }).waitFor();
  await click(page, 'Back to chat');
  await click(page, 'Looks good');
  await page.getByRole('heading', { name: 'Project brief' }).waitFor();
  await page.getByRole('listitem').filter({ hasText: 'Choose a time online' }).waitFor();

  await page.evaluate(() => { localStorage.removeItem('devmentor_discovery:audit-user:v1'); sessionStorage.removeItem('devmentor_discovery:audit-user:v1:reply'); });
  await page.reload();
  await answer(page, 'Build a coaching website for students to book a demo class. Include instant booking with one customer per slot.');
  await page.getByRole('button', { name: 'Looks good', exact: true }).waitFor();
  assert.equal(await page.getByText('How do students book with you today?', { exact: true }).count(), 0);
  await click(page, 'Looks good');
  await page.getByLabel('Project name').fill('Coaching demo');
  await click(page, 'Save project and blueprint');
  await click(page, 'View blueprint');
  await page.getByRole('heading', { name: 'Blueprint', exact: true }).waitFor();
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
  const confirmationPrompt = await page.getByLabel('Prompt text').inputValue();
  assert.notEqual(confirmationPrompt, slotPrompt);
  assert.match(confirmationPrompt, /Exactly one succeeds/);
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
  await click(page, 'Accept replacement');
  await page.getByText('Prompt saved.', { exact: true }).waitFor();
  assert.match(await page.getByLabel('Prompt text').inputValue(), /email receipt/);
  await page.goto(`${base}/?screen=architecture_spec&project=audit-beta`);
  await page.getByRole('heading', { name: 'Blueprint', exact: true }).waitFor();
  await page.goto(`${base}/?screen=roadmap&project=unowned`);
  await page.getByRole('heading', { name: 'Project unavailable' }).waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  console.log('Journey passed: mobile intake and draft, safe booking preview, detailed answer, project save and links, two prompts, failed-attempt checkpoint, verification, stale prompt replacement, and project access.');
}
