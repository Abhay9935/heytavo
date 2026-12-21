import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';

// Verify the actual hosted client with a fresh, unsigned browser per domain.
// The draft is only present in this temporary browser and is never submitted.
const local = process.argv.includes('--local');
const sites = local
  ? ['http://127.0.0.1:3561']
  : ['https://tavoworkbench.web.app', 'https://devblueprint-ai-abk-1022.web.app'];
const executablePath = ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync);
assert(executablePath, 'Install Chrome or Chromium to check the published routes.');
const browser = await chromium.launch({ executablePath });
try {
  for (const base of sites) {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    page.setDefaultTimeout(20000);
    const statuses = new Set();
    page.on('response', (res) => {
      if (/^(content-)?firebaseappcheck\.googleapis\.com$/.test(new URL(res.url()).hostname)
          && res.request().method() === 'POST') statuses.add(res.status());
    });
    await page.addInitScript((origin) => {
      if (window !== top || location.origin !== origin || sessionStorage.getItem('fixture')) return;
      sessionStorage.setItem('fixture', '1');
      localStorage.setItem('devmentor_vibe_workspace:anonymous:fixture', 'keep');
      const idea = 'A counter for tracking books read';
      sessionStorage.setItem('devmentor_discovery:guest:v1', JSON.stringify({
        version: 1,
        id: 'proj_' + crypto.randomUUID(),
        answers: { idea },
        details: { title: 'Reading list' },
        intake: {
          goal: idea, audience: 'Readers', items: [], history: [], seen: ['idea'],
          question: null, stage: 'brief', reviewed: true, tool: { name: 'Codex', context: 'new' },
        },
      }));
    }, base);
    await page.goto(base + '/?screen=vibe_workspace', { waitUntil: 'domcontentloaded' });
    await page.locator('main[data-screen="landing"] [data-tour-feature="build_guide"]').waitFor({ state: 'attached' });
    assert.equal(new URL(page.url()).searchParams.get('screen'), 'landing');
    assert.equal(await page.locator('[data-tour-feature="vibe_workspace"]').count(), 0);
    await page.goto(base + '/?screen=create_project', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Change build tool (Codex)', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Sign in to save project', exact: true }).waitFor();
    assert.equal(await page.getByText(/HeyTavo Studio|Build a prototype|AI User Simulation|Visual Code DNA/i).count(), 0);
    assert.equal(await page.evaluate(() => localStorage.getItem('devmentor_vibe_workspace:anonymous:fixture')), 'keep');
    console.log('::notice title=Verified routes::' + base + ' · retired link opens landing, project review available, draft preserved');
    if (!local) {
      // Observe only public health and status codes. Do not record tokens or response bodies.
      if (base === sites[0]) {
        const health = await page.evaluate(async () => {
          try {
            const res = await fetch('https://heytavo-workspace-aa38bab2ad9b.abhaykumar77549.workers.dev/api/workspace/health',
              { credentials: 'omit', signal: AbortSignal.timeout(8000) });
            if (res.ok) return (await res.json()).studioConfigured === true ? 'still advertises Studio' : 'does not advertise Studio';
          } catch {}
          return 'unavailable';
        });
        console.log('::notice title=Workspace health::Worker ' + health);
      }
      if (!statuses.size) await page.waitForResponse(res =>
        /^(content-)?firebaseappcheck\.googleapis\.com$/.test(new URL(res.url()).hostname)
        && res.request().method() === 'POST', { timeout: 5000 }).catch(() => {});
      console.log('::notice title=App Check observation::' + base + ' · ' + ([...statuses].join(', ') || 'no exchange observed'));
    }
    await page.close();
  }
} finally {
  await browser.close();
}
