import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromium, type Page } from 'playwright-core';
import { preview } from 'vite';
import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { screenRegistry } from '../src/navigation/screenRegistry';
import { screenDemos, utilityDemos } from '../src/components/landing/tourContent';
import { createArmPose, forearmLength, setArmPose, upperLength } from '../src/components/landing/engineer/armMotion';
import { buildFrame } from '../src/components/landing/engineer/choreography';
import { deskY, display, laptopBezel, roundedBoxCorner } from '../src/components/landing/engineer/studioLayout';
import { createDisplayGeometry, screenViewport } from '../src/components/landing/engineer/displayGeometry';

const material = new MeshBasicMaterial();
const panel = new Mesh(createDisplayGeometry(), material);
const bezel = new Mesh(new RoundedBoxGeometry(1, 1, 1, 3, roundedBoxCorner), material);
bezel.scale.set(laptopBezel.width, laptopBezel.height, laptopBezel.depth);
bezel.updateMatrixWorld();
const ray = new Raycaster();
const origin = new Vector3();
const towardsDisplay = new Vector3(0, 0, -1);
const hit = (mesh: Mesh, x: number, y: number) => {
  ray.set(origin.set(x, y, 1), towardsDisplay);
  return ray.intersectObject(mesh).length > 0;
};

const points = panel.geometry.getAttribute('position');
for (let index = 0; index < points.count; index++) {
  assert.ok(hit(bezel, points.getX(index), points.getY(index)), 'The textured display stays within its physical bezel');
}
assert.equal(hit(panel, display.width * .49, display.height * .49), false, 'The laptop display clips the old square corner');
for (const aspect of [390 / 844, 768 / 1024, 1080 / 760, 1.6, 1920 / 1080, 2560 / 1080]) {
  const { w, h } = screenViewport(aspect);
  assert.ok(Math.abs(w / h - aspect) < 1e-8, 'The camera handoff retains the viewport aspect ratio');
  assert.ok(hit(panel, w * .499, h * .499), `The ${aspect} workspace rectangle fits within the laptop display`);
}
panel.geometry.dispose();
bezel.geometry.dispose();
material.dispose();

for (const side of [0, 1] as const) {
  const pose = createArmPose(side);
  for (let step = 0; step <= 240; step++) {
    const progress = step / 240;
    setArmPose(progress, buildFrame(progress), pose);
    assert.ok(Math.abs(pose.shoulder.distanceTo(pose.elbow) - upperLength) < 1e-6);
    assert.ok(Math.abs(pose.elbow.distanceTo(pose.wrist) - forearmLength) < 1e-6);
    assert.ok(pose.wrist.distanceTo(pose.target) < 1e-6, 'Hand can reach its target without stretching');
    assert.ok(pose.shoulder.distanceTo(pose.wrist) < upperLength + forearmLength - .007, 'Elbow stays bent');
    assert.ok(pose.elbow.y > deskY + .12, 'Elbow clears the desk');
  }
}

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
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
});
const root = 'http://127.0.0.1:3313/';
const shot = '.engineer-shot';
const pixelAlignment = (page: Page) => page.evaluate(() => {
  const shot = document.querySelector('.engineer-shot')!;
  const backdrop = document.querySelector('.engineer-portal')!;
  const bounds = shot.getBoundingClientRect();
  const frame = backdrop.getBoundingClientRect();
  return {
    top: Math.round(bounds.top), width: Math.round(frame.width), height: Math.round(frame.height),
    progress: Number((shot as HTMLElement).style.getPropertyValue('--shot-progress')),
    alpha: Number(getComputedStyle(backdrop).opacity),
  };
});

async function scrollToProgress(page: Page, progress: number, phase: string) {
  await page.evaluate((progress) => {
    const shot = document.querySelector('.engineer-shot')!;
    const track = document.querySelector('.engineer-track')!;
    const actual = track.getBoundingClientRect().top + scrollY + (track.clientHeight - shot.clientHeight) * progress;
    window.scrollTo(0, actual);
    if (shot.getBoundingClientRect().top < -2) throw new Error('The desktop/mobile shot lost its pin');
  }, progress);
  await page.waitForFunction(({ phase, progress }) => {
    const shot = document.querySelector<HTMLElement>('.engineer-shot')!;
    return shot.dataset.phase === phase &&
      Math.abs(Number(shot.style.getPropertyValue('--shot-progress')) - progress) < .015;
  }, { phase, progress }).catch(async (error) => {
    const actual = await page.locator('.engineer-shot').evaluate((node) => ({
      phase: (node as HTMLElement).dataset.phase,
      progress: (node as HTMLElement).style.getPropertyValue('--shot-progress'),
      scrollY,
      innerWidth,
      innerHeight,
      trackHeight: node.parentElement?.clientHeight,
    }));
    throw new Error(`Expected ${phase} at ${progress}, received ${JSON.stringify(actual)}`, { cause: error });
  });
}

async function landing(page: Page, hash = '') {
  await page.goto(`${root}?screen=landing${hash}`);
  await page.getByRole('heading', { name: 'Build with HeyTavo.' }).waitFor();
  await page.waitForFunction(() => document.querySelector<HTMLImageElement>('.engineer-poster img')?.naturalWidth);
}

const errors: string[] = [];
const watch = (page: Page) => {
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
};

try {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const mobile = width < 700;
    const page = await browser.newPage({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile });
    watch(page);
    await landing(page);
    await page.locator('.engineer-track[data-motion="on"]').waitFor();
    assert.equal(await page.locator('.engineer-canvas canvas').count(), 1);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    if (mobile) {
      const device = await page.context().newCDPSession(page);
      const point = { x: width / 2, y: height * .75 };
      await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
      for (let n = 1; n <= 4; n++) {
        await device.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...point, y: point.y - n * 27 }] });
      }
      await page.waitForFunction(() => scrollY > 5);
      await device.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
      await device.detach();
    } else {
      await page.mouse.wheel(0, 72);
      await page.waitForFunction(() => scrollY > 5);
      await scrollToProgress(page, 0, 'desk');
      await page.locator('.engineer-copy').getByRole('link', { name: 'See how it works' }).click();
      await page.waitForFunction(() => location.hash === '#build-scene' && scrollY > 0);
    }
    // Walk through the build and hold the shot at the completed title.
    for (const [progress, phase] of [[.14, 'title'], [.24, 'title'], [.31, 'title'], [.39, 'card'], [.50, 'card'], [.61, 'blueprint'], [.70, 'blueprint']] as const) {
      await scrollToProgress(page, progress, phase);
    }
    const frozen = await pixelAlignment(page);
    await page.waitForTimeout(160);
    assert.deepEqual(await pixelAlignment(page), frozen, 'Camera holds when scrolling stops');
    assert.equal(frozen.top, 0);

    // Cross into the blended frame, reverse, then resize while transitioning.
    await scrollToProgress(page, .969, 'workspace');
    const blend = await pixelAlignment(page);
    assert.ok(blend.alpha > 0 && blend.alpha < 1);
    await scrollToProgress(page, .78, 'blueprint');
    assert.equal((await pixelAlignment(page)).alpha, 0);
    const resized = mobile ? { width: 360, height: 800 } : { width: 1080, height: 760 };
    await page.setViewportSize(resized);
    await scrollToProgress(page, .969, 'workspace');
    const during = await pixelAlignment(page);
    assert.deepEqual({ width: during.width, height: during.height, top: during.top }, { ...resized, top: 0 });
    await scrollToProgress(page, .993, 'workspace');
    assert.equal((await pixelAlignment(page)).alpha, 1);
    assert.equal(await page.locator('.engineer-portal').getByText('Define the MVP', { exact: true }).count(), 1);
    await scrollToProgress(page, .11, 'title');
    assert.equal((await pixelAlignment(page)).alpha, 0);

    // A jump past the shot releases the pin and the real tour controls are reachable.
    await page.locator('.engineer-tour-intro').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => {
      const hero = document.querySelector('.engineer-shot')!.getBoundingClientRect();
      return hero.top < -10;
    });
    await page.close();
  }

  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  watch(page);
  const remoteWrites: string[] = [];
  const animationRequests: string[] = [];
  page.on('request', (request) => {
    if (request.method() !== 'GET') remoteWrites.push(request.url());
    if (/EngineerScene-|scrollTimeline-/.test(request.url())) animationRequests.push(request.url());
  });
  await landing(page);
  assert.equal(await page.locator('.engineer-canvas canvas').count(), 0);
  assert.equal(await page.locator('.engineer-static-preview').isVisible(), true);
  await page.keyboard.press('Tab');
  assert.equal(await page.locator(':focus').innerText(), 'Skip animation');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => location.hash === '#workflow' && document.activeElement?.id === 'workflow');
  await page.locator('.engineer-tour-nav').getByRole('link', { name: 'Build', exact: true }).focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => location.hash === '#build');
  const existing = Object.keys(screenRegistry).filter((key) => key !== 'landing');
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
  assert.deepEqual(animationRequests, [], 'Reduced motion does not fetch the animation chunks');
  await page.locator('.engineer-final').getByRole('button', { name: 'Build your first project' }).click();
  await page.locator('main[data-screen="create_project"]').waitFor();
  await landing(page);
  await page.locator('.engineer-nav').getByRole('button', { name: 'Open workspace' }).click();
  await page.locator('main[data-screen="login"]').waitFor();
  assert.equal(await page.evaluate(() => sessionStorage.getItem('devmentor_post_login_screen')), 'dashboard');
  await landing(page, '#mentor-demo');
  assert.equal(await page.locator('[data-tour-feature="ai_copilot"]').getAttribute('aria-pressed'), 'true');
  await page.close();

  const fallback = await browser.newPage({ viewport: { width: 768, height: 1024 } });
  watch(fallback);
  await fallback.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...args: unknown[]) {
      if (kind === 'webgl2') return null;
      return Reflect.apply(getContext, this, [kind, ...args]);
    } as typeof getContext;
  });
  await fallback.goto(root);
  await fallback.getByRole('heading', { name: 'Build with HeyTavo.' }).waitFor();
  await fallback.waitForFunction(() => document.querySelector<HTMLImageElement>('.engineer-poster img')?.naturalWidth);
  assert.ok((await fallback.locator('.engineer-poster img').evaluate((img) => (img as HTMLImageElement).currentSrc)).endsWith('/desk-tablet.webp'));
  await fallback.locator('.engineer-static-preview').waitFor();
  assert.equal(await fallback.locator('.engineer-canvas canvas').count(), 0);
  assert.equal(await fallback.locator('.engineer-tour-nav').getByRole('link').count(), 4);
  assert.deepEqual(errors, []);
  console.log(`Landing audit passed: desktop and touch playback, reverse, resize, rounded display fit, handoff, keyboard skip, two CTAs, two fallbacks, ${features.length} feature demos.`);
} finally {
  await browser.close();
  await new Promise<void>((resolve, reject) => server.httpServer.close((error) => error ? reject(error) : resolve()));
}
