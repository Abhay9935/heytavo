/** Controlled browser regression tests. Mocks apply ONLY to this isolated Vite
 * server, never to npm run dev, the production build, or Firebase configuration. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, type Page } from 'playwright-core';
import { createServer, loadConfigFromFile, mergeConfig } from 'vite';
import { generateCustomBlueprint } from '../src/utils/blueprintGenerator';
import { createEmptyBlueprint } from '../src/data/emptyProject';
import { academyCourses } from '../src/data/academy/learningCatalog';
import { screenRegistry, type CanonicalScreenId } from '../src/navigation/screenRegistry';

const root = process.cwd();
const port = 3300;
const base = `http://127.0.0.1:${port}`;
const fixtures = ['Alpha', 'Beta'].map((name, index) => ({
  ...generateCustomBlueprint(`Audit ${name}`, index ? 'A handmade goods shop' : 'Track campus issues', 'junior_coder', 'web_app', 'react_vite_tailwind'),
  id: `audit-${name.toLowerCase()}`, ownerId: 'audit-user',
}));
const account = `const account={uid:'audit-user',email:'audit@example.invalid',displayName:'Audit User',photoURL:null,providerData:[{providerId:'google.com'}],metadata:{},getIdToken:async()=> 'audit-token'};`;
const config = await loadConfigFromFile({ command: 'serve', mode: 'development' }, `${root}/vite.config.ts`);
assert.ok(config);
const server = await createServer(mergeConfig(config.config, {
  configFile: false, root, logLevel: 'warn',
  server: { port, host: '127.0.0.1', strictPort: true },
  plugins: [{ name: 'isolated-audit-services', enforce: 'pre', load(id: string) {
    if (id === `${root}/src/firebase/projectWorkspaceStateService.ts`) return readFileSync(id, 'utf8').replace('  if (!userId', "  window.dispatchEvent(new CustomEvent('audit-project-state-read', {detail:{projectId}}));\n  if (!userId");
    if (id === `${root}/src/firebase/config.ts`) return `import {GoogleAuthProvider} from 'firebase/auth';export const isFirebaseConfigured=false;export const app=null;export const auth=null;export const db=null;export const firebaseConfig={};export const googleProvider=new GoogleAuthProvider();`;
    if (id === `${root}/src/firebase/authContext.tsx`) return `import React from 'react';const C=React.createContext(null);${account}
      export function AuthProvider({children}){const [user,setUser]=React.useState(window.__AUDIT_AUTH__===false?null:account);return React.createElement(C.Provider,{value:{user,loading:false,authError:null,isConfigured:true,clearError(){},signInWithGoogle:async()=>setUser(account),signOut:async()=>setUser(null)}},children)}export const useAuth=()=>React.useContext(C);`;
    if (id === `${root}/src/firebase/firestoreService.ts`) return `
      export const syncUserToFirestore=async()=>{};
      export const getUserProjects=async()=>{if(window.__AUDIT_LOAD_ERROR__)throw new Error('Audit: offline');return window.__AUDIT_PROJECTS__||[]};
      export const createProjectWithBlueprint=async(uid,project)=>({project:{...project,ownerId:uid},projectId:project.id});
      export const getProjectRoadmapProgress=async()=>({});export const recordRoadmapProgress=async()=>{};
      export const updateProjectWithBlueprint=async()=>{if(window.__AUDIT_SAVE_ERROR__)throw new Error('Audit: save denied')};
      export const deleteProjectForUser=async()=>{};export const recordGeneratedPrompt=async()=>{};`;
  } }],
}));
await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE || '/usr/bin/chromium', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const results: Array<{ mode: string; id: string; heading: string[]; widths: number[] }> = [];
const errors: string[] = [];
let featureAnswer = '{}';
const watch = (page: Page) => {
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error' && !message.text().includes('Audit: save denied')) errors.push(message.text()); });
};
async function ready(page: Page, screen: string) {
  await page.locator(`main[data-screen="${screen}"]`).waitFor();
  await page.waitForFunction(() => !document.body.innerText.includes('Loading your DevMentor workspace'));
  assert.equal(await page.getByText(/hit an unexpected error|could not finish loading/).count(), 0, `${screen} crashed`);
}

try {
  const ids = Object.keys(screenRegistry) as CanonicalScreenId[];
  for (const mode of ['populated', 'empty', 'malformed']) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    await context.addInitScript(({ fixtures, mode }) => {
      if (window.top !== window.self) return;
      sessionStorage.removeItem('__audit_project_state_read');
      window.addEventListener('audit-project-state-read', (event) => sessionStorage.setItem('__audit_project_state_read', (event as CustomEvent<{projectId:string}>).detail.projectId));
      Object.assign(window, { __AUDIT_PROJECTS__: mode === 'empty' ? [] : mode === 'malformed' ? [{ id: 'audit-alpha', ownerId: 'audit-user', title: 'Legacy project', blueprint: { overview: { recommendedStack: null }, pages: [null, {}], frontend: { componentTree: [null, {}] }, backend: { endpoints: null }, database: { tables: [{}] }, roadmap: [{}, null], uiux: null, deployment: { primaryPlatform: null } } }] : fixtures });
      if (mode === 'malformed') for (const [key, value] of Object.entries({ devmentor_sidebar_collapsed_groups: 'null', devmentor_ai_toolkit: 'null', devmentor_ai_recent: '{}', 'devmentor_ai_experiments_audit-user_audit-alpha': '[null]', 'devmentor_vibe_workspace:audit-user:audit-alpha': '[{"name":2}]', 'devmentor_repository_report:audit-user:audit-alpha': '{"findings":null}' })) localStorage.setItem(key, value);
    }, { fixtures, mode });
    await context.route('**/api/**', (route) => route.fulfill({ json: { success: true, blueprint: { projectName: 'Created in audit' }, answer: route.request().postData()?.includes('Feature Builder') ? featureAnswer : 'Audit assistant response', mode: 'test' } }));
    await context.route(/^https:\/\/(fonts\.googleapis|fonts\.gstatic)\.com\//, (route) => route.fulfill({ body: '' }));
    const page = await context.newPage(); watch(page);
    for (const id of ids) {
      await page.goto(`${base}/?screen=${id}`, { waitUntil: 'domcontentloaded' });
      await ready(page, id === 'login' ? 'dashboard' : id);
      if (mode === 'empty' && id === 'error_center') assert.equal(await page.evaluate(() => sessionStorage.getItem('__audit_project_state_read')), null, 'Global Error Center must not request project state without a selected project');
      const widths = mode === 'populated' ? [1920, 1440, 1280, 1024, 768, 430, 390, 360] : [1440];
      for (const width of widths) {
        await page.setViewportSize({ width, height: width < 768 ? 844 : 1000 });
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${mode}/${id} overflows at ${width}px`);
      }
      results.push({ mode, id, heading: await page.locator('main h1').allTextContents(), widths });
    }
    if (mode === 'empty') {
      await page.addInitScript((project) => { if (window.top === window.self) Object.assign(window, { __AUDIT_PROJECTS__: [project] }); }, { ...fixtures[0], blueprint: createEmptyBlueprint(), blueprintStatus: 'missing' });
      await page.goto(`${base}/?screen=dashboard`); await ready(page, 'dashboard');
      await page.getByRole('alert').filter({ hasText: 'saved blueprint for Audit Alpha is unavailable' }).waitFor();
      assert.equal(await page.getByRole('heading', { name: 'Select a project for Dashboard.' }).count(), 0, 'Missing blueprint must not erase the selected project');
      await page.getByRole('button', { name: 'Choose another project' }).click(); await ready(page, 'projects');
      await page.getByRole('heading', { name: 'Audit Alpha', exact: true }).waitFor();
    }
    if (mode === 'populated') {
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.goto(`${base}/?screen=dashboard`); await ready(page, 'dashboard');
      const links = await page.locator('[data-screen-link]').evaluateAll((buttons) => buttons.map((button) => button.getAttribute('data-screen-link')!));
      for (const id of links) {
        const link = page.locator(`[data-screen-link="${id}"]`);
        if (!await link.isVisible()) await link.locator('xpath=ancestor::section').locator('.dm-nav-section-head').click();
        await link.click(); await ready(page, id);
        assert.equal(new URL(page.url()).searchParams.get('screen'), id);
      }
      await page.locator('[data-screen-link="profile"]').click(); await ready(page, 'profile');
      await page.locator('[data-screen-link="settings"]').click(); await ready(page, 'settings');
      await page.goBack(); await ready(page, 'profile'); await page.goForward(); await ready(page, 'settings');
      await page.reload(); await ready(page, 'settings');
      await page.locator('[data-screen-link="practice"]').click(); await ready(page, 'practice');
      assert.equal(new URL(page.url()).searchParams.get('screen'), 'practice');
      await page.reload(); await ready(page, 'practice');
      await page.goto(`${base}/?screen=vibe_workspace`); await ready(page, 'vibe_workspace');
      await page.locator('main textarea').first().fill('<main>Alpha draft only</main>');
      await page.locator('header select').selectOption('audit-beta'); await ready(page, 'vibe_workspace');
      assert.ok(!(await page.locator('main textarea').first().inputValue()).includes('Alpha draft only'));
      await page.locator('header select').selectOption('audit-alpha'); await ready(page, 'vibe_workspace');
      assert.equal(await page.locator('main textarea').first().inputValue(), '<main>Alpha draft only</main>');
      await page.goto(`${base}/?screen=roadmap`); await ready(page, 'roadmap');
      await page.evaluate(() => Object.assign(window, { __AUDIT_SAVE_ERROR__: true }));
      const task = page.getByRole('button', { name: /^Mark .* as completed$/ }).first(); const label = await task.getAttribute('aria-label');
      await task.click(); await page.getByRole('alert').filter({ hasText: 'Audit: save denied' }).waitFor();
      assert.equal(await task.getAttribute('aria-label'), label);
      await page.evaluate(() => Object.assign(window, { __AUDIT_SAVE_ERROR__: false }));
      await task.click(); await page.getByRole('button', { name: label!.replace('as completed', 'as incomplete') }).waitFor();
      await page.goto(`${base}/?screen=feature_builder`); await ready(page, 'feature_builder');
      await page.locator('main textarea').fill('Add dark mode'); await page.getByRole('button', { name: 'Analyze Feature' }).click();
      await page.getByText('Mentor AI returned an incomplete feature plan. Retry the request before accepting it.').waitFor();
      await ready(page, 'feature_builder');
      featureAnswer = JSON.stringify({ feature: 'Dark mode', why: 'Save appearance', affectedAreas: ['Settings'], likelyFiles: [], implementationSteps: ['Save preference'], securityImpact: 'No new permissions', databaseImpact: 'User preference', testing: ['Reload'], difficulty: 'Beginner', definitionOfDone: 'Theme persists', verification: ['Switch theme'] });
      await page.getByRole('button', { name: 'Analyze Feature' }).click(); await page.getByRole('button', { name: 'Accept & Add to Roadmap' }).click();
      await page.getByRole('button', { name: 'Added to Roadmap' }).waitFor(); await page.getByRole('button', { name: 'Open Roadmap', exact: true }).click(); await ready(page, 'roadmap');
      await page.getByText('Feature: Dark mode', { exact: true }).waitFor();
      // Creation is exercised with a controlled model response and cloud write.
      await page.goto(`${base}/?screen=create_project`); await ready(page, 'create_project');
      await page.getByPlaceholder('e.g. DevMentor AI').fill('Created in audit');
      await page.getByPlaceholder('Example: I want a platform', { exact: false }).fill('Track campus issues with owner-scoped tasks');
      await page.getByRole('button', { name: 'Generate Complete Project with Mentor AI' }).click();
      await ready(page, 'build_guide');
      // Delete the selected project without falling back to an unrelated screen.
      await page.locator('[data-screen-link="projects"]').click(); await ready(page, 'projects');
      const created = page.locator('article').filter({ has: page.getByRole('heading', { name: 'Created in audit', exact: true }) });
      await created.getByRole('button', { name: 'Delete', exact: true }).click();
      await page.getByRole('button', { name: 'Delete permanently' }).click();
      await page.getByText('Project permanently deleted.', { exact: true }).waitFor();
      assert.equal(await page.locator('header select').inputValue(), 'audit-alpha');
      await page.locator('[data-screen-link="learn"]').click(); await ready(page, 'learn');
      await page.evaluate((target) => { localStorage.setItem('devmentor_academy_target',target); window.dispatchEvent(new CustomEvent('devmentor-content-target',{detail:{screen:'learn'}})); }, `${academyCourses[0].id}:${academyCourses[0].lessons[0].id}`);
      await page.getByRole('heading', { name: academyCourses[0].lessons[0].title, exact: true }).waitFor();
      await page.reload(); await ready(page, 'learn');
      await page.getByRole('heading', { name: academyCourses[0].lessons[0].title, exact: true }).waitFor();
      // Phone drawer, notification popover and export controls remain reachable.
      await page.goto(`${base}/?screen=dashboard`); await ready(page, 'dashboard');
      await page.setViewportSize({ width: 360, height: 640 });
      await page.getByRole('button', { name: 'Toggle navigation sidebar' }).click();
      await page.locator('[data-screen-link="projects"]').click(); await ready(page, 'projects');
      await page.getByRole('button', { name: 'Notifications', exact: true }).click();
      await page.getByRole('dialog', { name: 'Notifications' }).waitFor();
      await page.getByRole('button', { name: 'Close notifications' }).click();
      await page.getByTitle('Export Blueprint').click();
      await page.getByRole('button', { name: 'Download', exact: true }).waitFor();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));

    }
    await context.close();
  }
  // Sign-in destination restoration and storage restrictions are tested separately.
  const context = await browser.newContext();
  await context.addInitScript((fixtures) => { if (window.top === window.self) Object.assign(window, { __AUDIT_PROJECTS__: fixtures, __AUDIT_AUTH__: false }); }, fixtures);
  await context.route('**/api/**', (route) => route.fulfill({ json: { success: true } }));
  await context.route(/^https:\/\/(fonts\.googleapis|fonts\.gstatic)\.com\//, (route) => route.fulfill({ body: '' }));
  const page = await context.newPage(); watch(page);
  await page.goto(`${base}/?screen=architecture_spec`); await ready(page, 'login');
  await page.getByRole('button', { name: /Google/ }).click(); await ready(page, 'architecture_spec');
  await context.close();
  const restricted = await browser.newContext();
  await restricted.addInitScript((fixtures) => { if (window.top !== window.self) return; Object.assign(window, { __AUDIT_PROJECTS__: fixtures }); Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Audit: storage blocked', 'SecurityError'); } }); }, fixtures);
  await restricted.route('**/api/**', (route) => route.fulfill({ json: { success: true } }));
  await restricted.route(/^https:\/\/(fonts\.googleapis|fonts\.gstatic)\.com\//, (route) => route.fulfill({ body: '' }));
  const restrictedPage = await restricted.newPage(); watch(restrictedPage);
  await restrictedPage.goto(`${base}/?screen=dashboard`); await ready(restrictedPage, 'dashboard');
  await restricted.close();
  const distinctScreens = results.filter((row) => row.mode === 'populated' && row.id !== 'login');
  assert.equal(new Set(distinctScreens.map((row) => row.heading.join('|'))).size, distinctScreens.length, 'Unrelated screens rendered identical headings');
  assert.deepEqual(errors, [], 'Unexpected browser errors');
  await mkdir('.debug', { recursive: true });
  await writeFile('.debug/application-audit.json', JSON.stringify({ testedAt: new Date().toISOString(), screens: ids.length, results, errors, note: 'Authentication, project persistence, AI responses, and fonts use controlled test doubles. Live Firebase/Google sign-in and Gemini require external configuration.' }, null, 2));
  console.log(`Browser audit passed: ${ids.length} screens, 3 project-data modes, 8 viewport widths, all sidebar destinations, history/refresh, project switching, save failures, feature acceptance, sign-in destinations and restricted storage. Live cloud credentials were not used.`);
} finally {
  await browser.close(); await server.close();
}
