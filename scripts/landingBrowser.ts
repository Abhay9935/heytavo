import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromium, type Page } from 'playwright-core';
import { preview } from 'vite';
import { screenRegistry } from '../src/navigation/screenRegistry';
import { screenDemos, utilityDemos } from '../src/components/landing/tourContent';

const browserExecutable = [
  process.env.CHROMIUM_EXECUTABLE,
  '/usr/bin/chromium',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find((file) => file && existsSync(file));
assert.ok(browserExecutable, 'Install Chromium or set CHROMIUM_EXECUTABLE');
assert.ok(existsSync('dist/index.html'), 'Run npm run build:client before running the production landing audit');

const server = await preview({ configFile: false, logLevel: 'warn', preview: { host: '127.0.0.1', port: 3313, strictPort: true } });
const browser = await chromium.launch({
  executablePath: browserExecutable, headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const root = 'http://127.0.0.1:3313/';

async function landing(page: Page, hash = '') {
  await page.goto(`${root}?screen=landing${hash}`);
  await page.getByRole('heading', { name: 'Turn your app idea into a build plan.' }).waitFor();
  await page.waitForFunction(() => document.querySelector<HTMLImageElement>('.engineer-poster img')?.naturalWidth);
}

const errors: string[] = [];
const animationRequests: string[] = [];
const watch = (page: Page) => {
  page.on('request', (request) => {
    if (/EngineerScene-|scrollTimeline-/.test(request.url())) animationRequests.push(request.url());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
};

try {
  for (const [width, height] of [[1440, 900], [768, 1024], [390, 844]]) {
    const mobile = width < 800;
    const page = await browser.newPage({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile });
    watch(page);
    await landing(page);
    const artwork = await page.locator('.engineer-poster img').evaluate((img) => (img as HTMLImageElement).currentSrc);
    assert.ok(artwork.endsWith(mobile ? '/horizon-portrait.webp' : '/horizon.webp'));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    assert.equal(await page.locator('#top canvas, #top video').count(), 0);
    assert.equal(await page.locator('#workflow').evaluate((tour) => tour.getBoundingClientRect().top), height);

    // The artwork scrolls away with the page. There is no pinned scene in between.
    await page.evaluate(() => window.scrollTo(0, 120));
    await page.waitForFunction(() => scrollY === 120);
    assert.equal(await page.locator('.engineer-poster').evaluate((poster) => poster.getBoundingClientRect().top), -120);
    const tourLink = page.getByRole('link', { name: 'See how it works' });
    if (mobile) await tourLink.tap();
    else await tourLink.click();
    await page.waitForFunction(() => location.hash === '#workflow' && document.getElementById('workflow')!.getBoundingClientRect().top === 0);
    assert.equal(await page.locator('.engineer-static-preview').isVisible(), true);
    assert.equal(await page.locator('#top canvas, #top video').count(), 0);
    await page.close();
  }

  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  watch(page);
  const remoteWrites: string[] = [];
  page.on('request', (request) => {
    if (request.method() !== 'GET') remoteWrites.push(request.url());
  });
  await landing(page);
  assert.equal(await page.locator('#top canvas, #top video').count(), 0);
  assert.equal(await page.locator('.engineer-static-preview').isVisible(), true);
  await page.keyboard.press('Tab');
  assert.equal(await page.locator(':focus').innerText(), 'Skip to product tour');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => location.hash === '#workflow' && document.activeElement?.id === 'workflow');
  await page.locator('.engineer-tour-nav').getByRole('link', { name: 'Build', exact: true }).focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => location.hash === '#build');
  const chart = page.getByRole('region', { name: 'How to use HeyTavo' });
  await chart.getByRole('button', { name: '4. Test' }).click();
  await chart.getByRole('button', { name: 'Failed → Fix' }).click();
  await chart.getByRole('button', { name: '↩ Test again' }).click();
  await chart.getByRole('button', { name: 'Passed → Launch' }).click();
  await chart.getByRole('heading', { name: 'Release when the checks pass' }).waitFor();
  const loop = page.locator('.engineer-loop');
  await loop.getByRole('button', { name: 'Run acceptance checks' }).click();
  await loop.getByRole('heading', { name: 'The unpublished case study check failed' }).waitFor();
  await loop.getByRole('button', { name: 'Ask Mentor with Anthropic' }).click();
  await loop.getByRole('heading', { name: 'Mentor reviews the failed check' }).waitFor();
  await loop.getByRole('button', { name: 'Approve retry' }).click();
  await loop.getByRole('heading', { name: 'Review the fix and passing checks' }).waitFor();
  // Legal pages have direct links instead of interactive product demos.
  const legal = ['privacy', 'terms'];
  for (const key of legal) await page.locator(`a[href="/${key}"]`).first().waitFor();
  const existing = Object.keys(screenRegistry).filter((key) => key !== 'landing' && !legal.includes(key));
  assert.ok(!existing.includes('vibe_workspace'));
  const features = await page.locator('[data-tour-feature]').evaluateAll((items) => items.map((item) => item.getAttribute('data-tour-feature')).sort());
  assert.deepEqual(features, [...existing, ...Object.keys(utilityDemos)].sort());
  for (const feature of features as (keyof typeof screenDemos | keyof typeof utilityDemos)[]) {
    const button = page.locator(`[data-tour-feature="${feature}"]`);
    const group = page.locator('[data-tour-group]').filter({ has: button });
    const sample = Object.hasOwn(utilityDemos, feature) ?
      utilityDemos[feature as keyof typeof utilityDemos] : screenDemos[feature as keyof typeof screenDemos];
    await button.click();
    await group.getByRole('button', { name: sample.action, exact: true }).click();
    await group.getByRole('heading', { name: sample.output, exact: true }).waitFor();
  }
  assert.deepEqual(remoteWrites, [], 'The entire feature tour is read-only and local');
  await page.locator('.engineer-final').getByRole('button', { name: 'Build your first project' }).click();
  await page.locator('main[data-screen="create_project"]').waitFor();
  await landing(page);
  const menu = page.getByRole('button', { name: 'Navigation menu' });
  await menu.press('Enter');
  await page.keyboard.press('Tab');
  assert.equal(await page.locator(':focus').innerText(), 'Product tour');
  await page.keyboard.press('Escape');
  assert.equal(await menu.getAttribute('aria-expanded'), 'false');
  assert.equal(await menu.evaluate((button) => document.activeElement === button), true);
  await menu.click();
  await page.getByRole('link', { name: 'FAQ' }).click();
  await page.waitForFunction(() => location.hash === '#faq');
  assert.equal(await menu.getAttribute('aria-expanded'), 'false');
  await page.locator('#faq summary').first().click();
  assert.equal(await page.locator('#faq details[open]').count(), 1);
  await page.getByRole('link', { name: 'Back to top' }).click();
  await page.locator('.engineer-nav').getByRole('button', { name: 'Sign in' }).click();
  await page.locator('main[data-screen="login"]').waitFor();
  assert.equal(await page.evaluate(() => sessionStorage.getItem('devmentor_post_login_screen')), 'dashboard');
  await landing(page, '#mentor-demo');
  assert.equal(await page.locator('[data-tour-feature="ai_copilot"]').getAttribute('aria-pressed'), 'true');
  await page.close();

  assert.deepEqual(animationRequests, [], 'The landing page never fetches the 3D scene or its timeline');
  assert.deepEqual(errors, []);
  console.log(`Landing audit passed: static artwork, direct tour navigation, mobile menu, keyboard skip, two CTAs and ${features.length} feature demos.`);
} finally {
  await browser.close();
  await new Promise<void>((resolve, reject) => server.httpServer.close((error) => error ? reject(error) : resolve()));
}
