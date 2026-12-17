import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import type { Page } from 'playwright-core';
import { newDiscovery } from '../src/components/discovery/discoveryEngine';
import { projectFromDiscovery } from '../src/components/discovery/discoveryProject';
import { applyProductPlan, getProductPlan } from '../src/project/productPlan';

export async function checkPagesPlanner(page: Page, base: string) {
  const draft = newDiscovery();
  draft.details.title = 'Campus equipment booking';
  draft.answers = {
    idea: 'Build a simple campus equipment booking web app. Students reserve lab equipment and staff approve requests.',
    users: 'Students and lab staff', roles: 'Students and lab staff',
    features: 'Equipment availability, slot selection, staff approval, booking status',
    accounts: 'No login', data: 'Equipment, time slots, reservations',
  };
  const campus = projectFromDiscovery(draft, 'audit-user');
  const legacy = applyProductPlan(campus, { ...getProductPlan(campus).requirements, domain: 'education' });
  assert.ok(legacy.blueprint.pages.some(p => p.path === '/dashboard'));
  await page.addInitScript(project => {
    Object.assign(window, { __AUDIT_PROJECTS__: [project] });
  }, legacy);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(base + '/?screen=pages_planner&project=' + legacy.id);
  const details = page.getByRole('region', { name: 'Route details' });
  const heading = details.getByRole('heading', {level: 2});
  await heading.waitFor({timeout: 12000});
  assert.equal(await heading.innerText(), 'Equipment availability');
  assert.match(await details.innerText(), /slot becomes unavailable/);
  const list = page.locator('.route-list');
  const select = page.locator('.route-layout select');
  assert.doesNotMatch(await list.textContent() || '', /Learning dashboard|\/progress/);
  await mkdir('.debug/pages-planner', {recursive:true});
  for (const width of [1976, 1536, 1440, 1280, 1024, 768, 390, 320]) {
    await page.setViewportSize({width, height:width > 1000 ? 1024 : 844});
    const desktop = await list.isVisible();
    assert.notEqual(await select.isVisible(), desktop, 'Exactly one route selector at ' + width);
    if (width >= 1280 || width <= 390) assert.equal(desktop, width >= 1280);
    const geometry = await details.evaluate(el => {
      const bounds = el.getBoundingClientRect();
      const parent = el.parentElement!.getBoundingClientRect();
      const nav = el.parentElement!.querySelector('nav')!.getBoundingClientRect();
      const title = el.querySelector('h2')!;
      return {
        rightGap: parent.right - bounds.right,
        aligned: !nav.width || (bounds.left >= nav.right && Math.abs(nav.top - bounds.top) < 2),
        titleLines: title.clientHeight / parseFloat(getComputedStyle(title).lineHeight),
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    assert.ok(geometry.rightGap < 2 && geometry.aligned && geometry.titleLines <= 2.1 && geometry.overflow <= 1,
      width + 'px ' + JSON.stringify(geometry));
    if ([1536,390].includes(width)) await page.screenshot({path: '.debug/pages-planner/' + width + '.png'});
    if (desktop) await list.getByRole('button', {name:/My reservations/}).click();
    else await select.selectOption({label:'My reservations · /reservations'});
    assert.equal(await heading.innerText(), 'My reservations');
    if (desktop) await list.getByRole('button', {name:/Equipment availability/}).click();
    else await select.selectOption({label:'Equipment availability · /availability'});
  }
  await page.setViewportSize({width:1440,height:968});
  const filters = page.getByRole('group', {name:'Filter routes by access'});
  await filters.getByRole('button', {name:/protected/i}).click();
  assert.equal(await heading.innerText(), 'My reservations');
  await list.getByRole('button', {name:/Reservation requests/}).click();
  assert.equal(await heading.innerText(), 'Reservation requests');
  assert.match(await details.innerText(), /Only authorized reviewers/);
  await filters.getByRole('button', {name:/public/i}).click();
  assert.equal(await heading.innerText(), 'Equipment availability');
  console.log('Required Pages passed for legacy campus bookings, route choices and filters at eight sizes.');
}
