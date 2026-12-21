import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';

// Exercise the published client as a guest. No auth overrides, provider mocks,
// account writes, deployment actions or access to a real user's draft.
const local = process.argv.includes('--local');
const site = process.argv.includes('--legacy') ? 'devblueprint-ai-abk-1022.web.app' : 'tavoworkbench.web.app';
const base = local ? 'http://127.0.0.1:3561' : 'https://' + site;
const executablePath = ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync);
assert(executablePath, 'Install Chrome or Chromium to check the release');
const browser = await chromium.launch({ executablePath, headless: true });
let step = 'guest project';
const statuses = [];
const notice = (text) => console.log('::notice title=Studio verification::' + site + ' · ' + text);
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(15000);
  const diagnostics = new Set();
  page.on('requestfailed', (request) => {
    const host = new URL(request.url()).hostname;
    if (
      [
        'www.google.com',
        'www.gstatic.com',
        'firebaseappcheck.googleapis.com',
        'content-firebaseappcheck.googleapis.com',
        'firebasevertexai.googleapis.com',
      ].includes(host)
    )
      diagnostics.add('failed request to ' + host);
  });
  page.on('console', (entry) => {
    if (entry.type() === 'error' && /Content Security Policy/i.test(entry.text()))
      diagnostics.add('CSP violation');
  });
  page.on('response', async (res) => {
    const url = new URL(res.url());
    if (url.hostname === 'www.google.com' && url.pathname.includes('recaptcha/enterprise.js'))
      diagnostics.add('recaptcha script HTTP ' + res.status());
    if (
      url.hostname === 'firebaseappcheck.googleapis.com' ||
      url.hostname === 'content-firebaseappcheck.googleapis.com' ||
      url.hostname === 'firebasevertexai.googleapis.com'
    ) {
      statuses.push([url.hostname.split('.')[0], res.status()]);
      // Only inspect failures. Never retain tokens, response text, keys, or arbitrary error details.
      if (res.status() >= 400) {
        const { error } = await res.json().catch(() => ({}));
        const reasons = [
          'API_KEY_HTTP_REFERRER_BLOCKED',
          'API_KEY_SERVICE_BLOCKED',
          'SERVICE_DISABLED',
          'API_KEY_INVALID',
          'CONSUMER_INVALID',
          'RATE_LIMIT_EXCEEDED',
        ];
        for (const reason of reasons)
          if (error?.details?.some((d) => d?.reason === reason)) diagnostics.add(reason);
        if (/attestation failed/i.test(error?.message)) diagnostics.add('app attestation failed');
        if (/not registered/i.test(error?.message)) diagnostics.add('unregistered app');
      }
    }
  });
  await page.addInitScript((origin) => {
    if (window !== top || location.origin !== origin) return;
    const violations = new Set();
    window.addEventListener('securitypolicyviolation', (event) => {
      const kind =
        event.blockedURI === 'inline'
          ? 'inline'
          : event.blockedURI === 'eval'
            ? 'eval'
            : event.blockedURI.startsWith('https:')
              ? new URL(event.blockedURI).hostname
              : 'other';
      if (/^[a-z-]+$/.test(event.effectiveDirective) && /^[a-z.0-9-]+$/.test(kind))
        violations.add(event.effectiveDirective + ' ' + kind);
    });
    window.studioViolations = violations;
    const idea = 'A browser counter for tracking books read';
    sessionStorage.setItem(
      'devmentor_discovery:guest:v1',
      JSON.stringify({
        version: 1,
        id: 'proj_' + crypto.randomUUID(),
        answers: { idea },
        details: { title: 'Reading list' },
        intake: {
          goal: idea,
          audience: 'Readers',
          items: [],
          history: [],
          seen: ['idea'],
          question: null,
          stage: 'brief',
          reviewed: true,
          tool: { name: 'Codex', context: 'new' },
        },
      }),
    );
  }, base);
  const button = (name) => page.getByRole('button', { name, exact: true }).first();
  const input = (name) => page.getByLabel(name, { exact: true });
  const panel = page.locator('section.living-studio');
  const tab = (name) =>
    page.getByRole('navigation', { name: 'Studio tools' }).getByRole('button', { name, exact: true }).click();
  const preview = (title) => page.frameLocator('iframe[title="' + title + '"]');
  const html = await page.goto(base + '/?screen=create_project', { waitUntil: 'domcontentloaded' });
  assert(html.ok());
  assert.match(html.headers()['content-security-policy'] || '', /script-src 'self'/);
  await button('Open HeyTavo Studio').click();
  step = 'sandbox';
  await preview('Local Vibe Workspace preview').getByRole('button', { name: 'Try primary action' }).click();
  await preview('Local Vibe Workspace preview')
    .getByText(/Interaction works/)
    .waitFor();
  await tab('Simulation');
  await input('Expected new text (optional)').fill('Interaction works');
  const providerErrors = [];
  async function verifyAI(label, action, outcome, success) {
    const from = statuses.length;
    await button(action).click();
    await panel.getByText(outcome).first().waitFor({ timeout: 195000 });
    const served = statuses
      .slice(from)
      .some(([host, status]) => host === 'firebasevertexai' && status === 200);
    if (!served || !(await panel.getByText(success).first().isVisible())) {
      providerErrors.push(label);
      const reason = (await panel.innerText()).match(/AI_[A-Z_]+ · [a-z-]+(?: · HTTP [0-9]{3})?/);
      if (reason) diagnostics.add(reason[0]);
      for (const rule of await page.evaluate(() => Array.from(window.studioViolations)))
        diagnostics.add(rule);
      console.log(
        '::warning title=Studio AI verification::' +
          site +
          ' · ' +
          label +
          ' unavailable or invalid. Provider status codes ' +
          JSON.stringify(statuses) +
          ' · ' +
          Array.from(diagnostics).join(', '),
      );
    } else notice(label + ' returned a valid live Firebase AI response.');
  }
  step = 'user simulation';
  if (!local)
    await verifyAI('Simulation', 'Plan with AI', /AI plan ready|AI plan unavailable/, /AI plan ready/);
  await button('Run simulation').click();
  await panel.getByText(/Expected text appeared/).waitFor();
  notice('Simulation executed the draft and matched the expected result.');
  step = 'Visual Code DNA';
  await button('Inspect last action').click();
  await panel.getByText('Observed listener registration').waitFor();
  await panel.getByRole('button', { name: /script.js · line/ }).click();
  assert.match(
    await input('Edit script.js').evaluate((e) => e.value.slice(e.selectionStart, e.selectionEnd)),
    /addEventListener/,
  );
  notice('Code DNA located the event registration in the editor.');
  step = 'forecast';
  await tab('Forecast');
  await panel.getByText(/DOM nodes/).waitFor();
  await input('Daily users').fill('20000');
  await panel.getByText(/200,000 calls per day/).waitFor();
  await input('Time per query (ms)').fill('500');
  await panel.getByText(/Demand reaches the pool limit/).waitFor();
  notice('Forecast recalculated demand and reported overload.');
  step = 'versions';
  await tab('Time Travel');
  await input('Version name').fill('Starting point');
  await button('Save local version').click();
  step = 'variants';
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
  await button('Approve combined draft').click();
  notice('All three variants and mixed implementation worked.');
  step = 'lesson';
  await button('Explore lesson').click();
  await panel
    .getByText(/Practice the change/)
    .first()
    .click();
  await input('Practice line for index.html').fill(
    '<section class="studio-feature" aria-label="Interactive feature">',
  );
  await button('Check answer').click();
  await panel.getByText(/Correct ·/).waitFor();
  notice('Learn scored the edited source line.');
  step = 'restore';
  await tab('Time Travel');
  await panel.getByRole('button', { name: /Starting point/ }).click();
  await button('Restore this version').click();
  await button('Confirm restore').click();
  await tab('Files');
  await button('index.html').click();
  assert.doesNotMatch(await input('Edit index.html').inputValue(), /studio-feature/);
  notice('Time Travel recovered the previous source.');
  if (!local) {
    step = 'custom variants';
    await tab('Variants');
    await panel.getByRole('combobox', { name: 'Feature type', exact: true }).selectOption('Custom AI');
    await input('Feature description').fill(
      'A single button to increment a visible book counter from 0 to 1. Keep all three versions tiny.',
    );
    await verifyAI(
      'Variants',
      'Generate three with AI',
      /Generated by|No usable AI versions/,
      /Generated by/,
    );
    // Never automatically approve or execute arbitrary remote model code in a deployment job.
    if (!providerErrors.length) notice('All six tools and both structured AI requests verified.');
    else
      console.log(
        '::warning title=Studio AI coverage::' +
          site +
          ' · Six tool workflows passed. Missing provider verification for ' +
          providerErrors.join(', '),
      );
  }
} catch (error) {
  if (local) console.error(error);
  console.log(
    '::error title=Studio browser check::' +
      site +
      ' · Failed during ' +
      step +
      '. Provider status codes ' +
      JSON.stringify(statuses),
  );
  process.exitCode = 1;
} finally {
  await browser.close();
}
