import { runFeatureWorkspaceChecks } from "./featureWorkspaceBrowser";
import {runImplementationGuideChecks} from './implementationGuideBrowser';
import {runProductPlaybookChecks} from './productPlaybookBrowser';
/** Controlled browser regression tests. Mocks apply ONLY to this isolated Vite
 * server, never to npm run dev, the production build, or Firebase configuration. */
import assert from 'node:assert/strict';
import { runLandingChecks } from './discoveryBrowser';
import { completeDiscovery, runJourneyChecks } from './journeyBrowser';
import { mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { chromium, type Page } from 'playwright-core';
import { createServer, loadConfigFromFile, mergeConfig } from 'vite';
import { generateCustomBlueprint } from '../src/utils/blueprintGenerator';
import { createEmptyBlueprint } from '../src/data/emptyProject';
import { screenRegistry, type CanonicalScreenId } from '../src/navigation/screenRegistry';
import { runWorkspaceLoopChecks } from './workspaceLoopBrowser';

const root = process.cwd();
const port = Number(process.env.AUDIT_PORT || 3300);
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
  cacheDir: '.debug/vite-browser-audit',
  server: { port, host: '127.0.0.1', strictPort: true, hmr: false },
  plugins: [{ name: 'isolated-audit-services', enforce: 'pre', load(id: string) {
    if (id === `${root}/src/firebase/aiConversationService.ts`) return `
      const key=(uid,pid)=>'__audit_chat:'+uid+':'+pid;
      export async function getAiConversation(uid,pid){return JSON.parse(localStorage.getItem(key(uid,pid))||'[]');}
      export async function saveAiConversation(uid,pid,rows){localStorage.setItem(key(uid,pid),JSON.stringify(rows));}`;
    if (id === `${root}/src/firebase/developerProfileService.ts`) return `
      export * from '/src/firebase/developerProfileService.ts?actual';
      export function watchActivityPreference(uid, onChange){
        const update = () => {
          const value=sessionStorage.getItem('__audit_activity');
          onChange(value!=='off' && value!=='offline');
          window.__AUDIT_ACTIVITY_READ__=true;
        };
        update();
        window.addEventListener('audit-change-activity', update);
        return () => window.removeEventListener('audit-change-activity', update);
      }`;
    if (id === `${root}/src/firebase/projectWorkspaceStateService.ts`) return `
      const key=(uid,pid)=>'__audit_workspace:'+uid+':'+pid;
      export async function getProjectWorkspaceState(uid,pid){window.dispatchEvent(new CustomEvent('audit-project-state-read',{detail:{projectId:pid}}));return JSON.parse(localStorage.getItem(key(uid,pid))||'null')||{qaStatus:{},deploymentChecks:{},resolvedErrorIds:[]};}
      export async function saveProjectWorkspaceState(uid,pid,patch){if(window.__AUDIT_WORKSPACE_SAVE_ERROR__)throw Object.assign(new Error('Missing or insufficient permissions.'),{code:'permission-denied'});localStorage.setItem(key(uid,pid),JSON.stringify({...await getProjectWorkspaceState(uid,pid),...patch}));}
      export const hydrateProjectWorkspaceState=async()=>({qaStatus:{},deploymentChecks:{},resolvedErrorIds:[]});`;
    if (id === `${root}/src/firebase/errorCenterService.ts`) return `
      const key=(uid,pid)=>'__audit_resolved:'+uid+':'+(pid||'global');
      export const getResolvedErrors=async(uid,pid)=>JSON.parse(localStorage.getItem(key(uid,pid))||'[]');
      export async function saveResolvedErrors(uid,ids,pid){if(window.__AUDIT_WORKSPACE_SAVE_ERROR__)throw Object.assign(new Error('Missing or insufficient permissions.'),{code:'permission-denied'});localStorage.setItem(key(uid,pid),JSON.stringify(ids));}`;
    if (id === `${root}/src/firebase/aiExperimentService.ts`) return `
      const key=(uid,pid)=>'__audit_experiments:'+uid+':'+pid;
      export const getAiExperiments=async(uid,pid)=>JSON.parse(localStorage.getItem(key(uid,pid))||'[]');
      export async function saveAiExperiments(uid,pid,rows){if(window.__AUDIT_WORKSPACE_SAVE_ERROR__)throw Object.assign(new Error('Missing or insufficient permissions.'),{code:'permission-denied'});const map=new Map((await getAiExperiments(uid,pid)).map(row=>[row.id,row]));rows.forEach(row=>map.set(row.id,row));const next=[...map.values()].slice(0,10);localStorage.setItem(key(uid,pid),JSON.stringify(next));return next;}`;
    if(id===`${root}/src/firebase/designService.ts`)return `
      import {emptyDesignWorkspace,parseDesignWorkspace,reduceDesignWorkspace,designProgress} from '/src/utils/designWorkspace.ts';
      export {emptyDesignWorkspace,parseDesignWorkspace,reduceDesignWorkspace,designProgress};
      const key=uid=>'__audit_design:'+uid;
      export const getDesignWorkspace=async uid=>parseDesignWorkspace(JSON.parse(localStorage.getItem(key(uid))||'null'));
      export async function updateDesignWorkspace(uid,action){if(window.__AUDIT_DESIGN_ERROR__)throw new Error('Audit: design save denied');const next=reduceDesignWorkspace(await getDesignWorkspace(uid),action);localStorage.setItem(key(uid),JSON.stringify(next));return next;}`;
    if (id === `${root}/src/firebase/config.ts`) return `import {GoogleAuthProvider} from 'firebase/auth';${account}export const isFirebaseConfigured=Boolean(window.__AUDIT_INTAKE_PROVIDER__);export const isAppCheckConfigured=false;export const appCheck=null;export const app=null;export const auth={get currentUser(){return window.__AUDIT_AUTH__===false?null:account}};export const db=null;export const firebaseConfig={};export const googleProvider=new GoogleAuthProvider();`;
    if (id === `${root}/src/firebase/aiLogicService.ts`) return `
      export async function planIntakeTurn(){
        if(sessionStorage.getItem('__audit_intake_retry')==='once'){sessionStorage.removeItem('__audit_intake_retry');throw new Error('Intake temporarily unavailable');}
        return {question:null,replacement:null,changes:[]};
      }
      export async function askDiscoveryArchitect(){throw new Error('Live architect unavailable in browser fixture');}
      export async function askLearningTutor(request){window.__AUDIT_TUTOR_REQUESTS__=[...(window.__AUDIT_TUTOR_REQUESTS__||[]),request];if(window.__AUDIT_TUTOR_ERROR__){const kind=window.__AUDIT_TUTOR_ERROR__;if(kind===true)throw new Error('Live AI is temporarily unavailable.');const entries={setup:[403,'SERVICE_DISABLED','ai/api-not-enabled'],'app-check':[401,'APP_CHECK_TOKEN_INVALID','ai/fetch-error'],quota:[429,'RESOURCE_EXHAUSTED','ai/fetch-error'],model:[404,'NOT_FOUND','ai/fetch-error']};const [status,reason,code]=entries[kind]||[500,'UNKNOWN','ai/fetch-error'];throw Object.assign(new Error('Provider rejected fixture request'),{code,customErrorData:{status,errorDetails:[{reason}]}});}return {text:'Tutor fixture: '+request.intent+' — '+(request.context.problemTitle||request.context.currentLesson||request.context.selectedDesign?.title||'topic'),model:'audit-model'};}
      export async function generateBlueprintWithFirebaseAI(params){window.__AUDIT_BLUEPRINT_REQUEST__=JSON.parse(JSON.stringify({...params,signal:undefined}));if(['unavailable','network-failure'].includes(window.__AUDIT_BLUEPRINT_MODE__))throw new Error('HeyTavo is temporarily unavailable.');return {blueprint:{projectName:params.title||'Created in audit',summary:'Project-specific audit blueprint',pages:[{name:'Workspace',path:'/workspace',purpose:'Work with the project requirements',keyComponents:['ContentList']}]},model:'audit-model'};}
      export async function askFirebaseMentor(request){const context=String(request.contextPage||'');const message=String(request.message||'');const lab=context==='HeyTavo Lab'||context.startsWith('AI Lab');const mode=String(window.__AUDIT_LAB_MODE__||'success');const answer=context==='Feature Builder'?String(window.__AUDIT_FEATURE_ANSWER__||'{}'):message.includes('Improve the following prompt')?'Audit improved prompt with project constraints':lab?(message.includes('Prompt B:')?'Audit output B':'Audit output A'):'Audit assistant response';return {success:true,answer,mode:lab&&mode==='unavailable'?'gemini-unavailable-fallback':'test',model:'audit-model'};}`;
    if (id === `${root}/src/firebase/authContext.tsx`) return `import React from 'react';const C=React.createContext(null);${account}
      export function AuthProvider({children}){
        const [user,setUser]=React.useState(window.__AUDIT_AUTH__===false?null:account);
        const value={
          user,loading:false,authError:null,isConfigured:true,clearError(){},
          signInWithGoogle:async()=>{window.__AUDIT_AUTH__=true;setUser(account)},
          signOut:async()=>{window.__AUDIT_AUTH__=false;setUser(null)},
        };
        return React.createElement(C.Provider,{value},children);
      }
      export const useAuth=()=>React.useContext(C);`;
    if (id === `${root}/src/firebase/firestoreService.ts`) return `
      export const syncUserToFirestore=async()=>{};
      const cloud=()=>{try{const saved=localStorage.getItem('__audit_cloud_projects');if(saved!==null)return JSON.parse(saved);}catch{}return window.__AUDIT_PROJECTS__||[];};
      export const getUserProjects=async()=>{if(window.__AUDIT_LOAD_ERROR__)throw Object.assign(new Error('Missing or insufficient permissions.'),{code:'permission-denied'});return cloud();};
      export const createProjectWithBlueprint=async(uid,project)=>{const attempts=JSON.parse(localStorage.getItem('__audit_create_attempts')||'[]');localStorage.setItem('__audit_create_attempts',JSON.stringify([...attempts,project.id]));if(window.__AUDIT_CREATE_ERROR__)throw Object.assign(new Error('Missing or insufficient permissions.'),{code:'permission-denied'});const owned={...project,ownerId:uid};localStorage.setItem('__audit_cloud_projects',JSON.stringify([owned,...cloud()]));return {project:owned,projectId:project.id};};
      export const getProjectRoadmapProgress=async()=>({});export const recordRoadmapProgress=async()=>{};
      export const updateProjectWithBlueprint=async(uid,project)=>{if(window.__AUDIT_SAVE_ERROR__)throw new Error('Audit: save denied');localStorage.setItem('__audit_cloud_projects',JSON.stringify(cloud().map(row=>row.id===project.id?project:row)));};
      export const deleteProjectForUser=async(uid,pid)=>{if(window.__AUDIT_DELETE_ERROR__)throw Object.assign(new Error('Missing or insufficient permissions.'),{code:'permission-denied'});if(window.__AUDIT_HOLD_DELETE__)await new Promise(resolve=>{window.__AUDIT_FINISH_DELETE__=resolve;});localStorage.setItem('__audit_cloud_projects',JSON.stringify(cloud().filter(row=>row.id!==pid)));};export const getGeneratedPrompts=async()=>JSON.parse(localStorage.getItem('__audit_prompts')||'[]');export const recordGeneratedPrompt=async(uid,pid,prompt,category,targetTool,title)=>{if(window.__AUDIT_PROMPT_SAVE_ERROR__)throw Object.assign(new Error('Missing or insufficient permissions.'),{code:'permission-denied'});const rows=await getGeneratedPrompts();localStorage.setItem('__audit_prompts',JSON.stringify([{id:String(Date.now()),prompt,category,targetTool,title},...rows]));};`;
  } }],
}));
await server.listen();
const browserCandidates = [
  process.env.CHROMIUM_EXECUTABLE,
  process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined,
  process.platform === 'darwin' ? '/Applications/Chromium.app/Contents/MacOS/Chromium' : undefined,
  process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined,
  '/usr/bin/chromium',
  '/usr/bin/google-chrome',
].filter((value): value is string => Boolean(value));
const browserExecutable = browserCandidates.find(existsSync);
assert.ok(browserExecutable, `Chromium/Chrome executable not found. Set CHROMIUM_EXECUTABLE. Tried: ${browserCandidates.join(', ')}`);
const browser = await chromium.launch({ executablePath: browserExecutable, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const results: Array<{ mode: string; id: string; heading: string[]; widths: number[] }> = [];
const errors: string[] = [];
let featureAnswer = '{}';
let labMode = 'success';
let blueprintMode = 'success';
const watch = (page: Page) => {
  page.on('pageerror', (error) => errors.push(`${page.url()}: ${error.message}`));
  page.on('console', (message) => { const text=message.text(); const expectedBlueprint503=blueprintMode==='unavailable'&&text.includes('503'); if (message.type() === 'error' && !text.includes('Audit: save denied') && !expectedBlueprint503 && !(text.includes('503') && message.location().url.endsWith('/api/code-execution')) && !(text.includes('409') && message.location().url.endsWith('/api/integrations/github/push')) && !(blueprintMode==='network-failure'&&text.includes('net::ERR_FAILED'))) errors.push(text); });
};
async function ready(page: Page, screen: string) {
  await page.locator(`main[data-screen="${screen}"]`).waitFor();
  await page.waitForFunction(() => !document.body.innerText.includes('Loading your HeyTavo workspace'));
  assert.equal(await page.getByText(/hit an unexpected error|could not finish loading/).count(), 0, `${screen} crashed`);
}


async function qualityFlows(page: Page) {
  await page.setViewportSize({width:1440,height:1000});
  await page.goto(`${base}/?screen=ai_lab`);await ready(page,'ai_lab');
  await page.getByLabel('Active project').selectOption('audit-alpha');
  await page.getByRole('tab',{name:'AI experiments',exact:true}).click();
  await page.getByLabel('Experiment name',{exact:true}).fill('Owner access experiment');
  await page.getByLabel('Goal',{exact:true}).fill('Validate project ownership in a safe review');
  await page.getByLabel('Expected output',{exact:true}).fill('An ownership review and verification plan');
  await page.getByLabel('Constraints',{exact:true}).fill('Preserve working features');
  await page.getByLabel('Test input',{exact:true}).fill('Account A must not access B');
  await page.getByLabel('Prompt A',{exact:true}).fill('Review ownerId checks');
  await page.getByRole('button',{name:'Improve with HeyTavo',exact:true}).click();
  await page.getByText('Prompt improved. Review it before running.').waitFor();
  assert.equal(await page.getByLabel('Prompt A',{exact:true}).inputValue(),'Audit improved prompt with project constraints');
  await page.getByRole('checkbox',{name:'Compare Prompt A and Prompt B'}).check();
  await page.getByLabel('Prompt B',{exact:true}).fill('Review request.auth.uid authorization');
  await page.getByRole('button',{name:'Run Prompt A',exact:true}).click();
  await page.getByText('Output A saved to cloud history.').waitFor();
  await page.getByRole('button',{name:'Run Prompt B',exact:true}).click();
  await page.getByText('Output B saved to cloud history.').waitFor();
  await page.getByLabel('Correctness A',{exact:true}).selectOption('4');
  await page.getByLabel('Safety B',{exact:true}).selectOption('5');
  await page.getByLabel('Experiment notes',{exact:true}).fill('Review before production');
  await page.getByRole('button',{name:'Save experiment',exact:true}).click();
  await page.getByText('Experiment saved to cloud history.',{exact:true}).waitFor();
  await page.reload();await ready(page,'ai_lab');await page.getByRole('tab',{name:'AI experiments',exact:true}).click();
  assert.equal(await page.getByLabel('Experiment name',{exact:true}).inputValue(),'Owner access experiment');
  assert.equal(await page.getByLabel('Correctness A',{exact:true}).inputValue(),'4');
  await page.getByRole('button',{name:'History (1)',exact:true}).click();
  await page.getByRole('heading',{name:'AI Experiment History'}).waitFor();
  await page.getByRole('button').filter({hasText:'Owner access experiment'}).click();
  await page.locator('header select').selectOption('audit-beta');await ready(page,'ai_lab');await page.getByRole('tab',{name:'AI experiments',exact:true}).click();
  assert.equal(await page.getByLabel('Experiment name',{exact:true}).inputValue(),'','Experiments cannot leak across projects');
  await page.locator('header select').selectOption('audit-alpha');await ready(page,'ai_lab');await page.getByRole('tab',{name:'AI experiments',exact:true}).click();
  assert.equal(await page.getByLabel('Experiment name',{exact:true}).inputValue(),'Owner access experiment');
  await page.getByRole('button',{name:'Apply to project',exact:true}).first().click();
  await page.getByText('Saved to the project’s Prompt Studio for review.').waitFor();
  await page.getByRole('button',{name:'Convert to Roadmap Task',exact:true}).first().click();
  await page.getByText('Added to Development Roadmap for review.').waitFor();
  await page.locator('[data-screen-link="prompt_generator"]').click();await ready(page,'prompt_generator');
  await page.getByRole('button').filter({hasText:'Owner access experiment · A'}).click();
  await page.getByText('Reviewed experiment result:',{exact:false}).waitFor();
  await page.evaluate(()=>Object.assign(window,{__AUDIT_PROMPT_SAVE_ERROR__:true}));
  await page.getByRole('button',{name:'Save',exact:true}).click();await page.getByRole('alert').filter({hasText:'sign in again'}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Saved',exact:true}).count(),0);
  await page.evaluate(()=>Object.assign(window,{__AUDIT_PROMPT_SAVE_ERROR__:false}));
  await page.getByRole('button',{name:'Save',exact:true}).click();await page.getByRole('button',{name:'Saved',exact:true}).waitFor();
  await page.reload();await ready(page,'prompt_generator');await page.getByRole('heading',{name:'Saved prompt contracts'}).waitFor();
  assert.ok(await page.getByRole('button').filter({hasText:'Code / refactor: Improve one feature'}).count());
  await page.locator('[data-screen-link="roadmap"]').click();await ready(page,'roadmap');
  await page.getByText('Engineering tasks', { exact: true }).click();
  await page.getByText('Owner access experiment',{exact:true}).waitFor();
  await page.goto(`${base}/?screen=ai_lab`);await ready(page,'ai_lab');await page.getByRole('tab',{name:'AI experiments',exact:true}).click();
  await page.getByRole('button',{name:'Send to HeyTavo Chat',exact:true}).first().click();await ready(page,'ai_copilot');
  assert.ok(await page.getByPlaceholder('Tell HeyTavo what you are trying to do…').inputValue().then(value=>value.includes('Audit output A')));
  await page.goto(`${base}/?screen=ai_lab`);await ready(page,'ai_lab');await page.getByRole('tab',{name:'AI experiments',exact:true}).click();
  await page.getByRole('button',{name:'Convert to Feature',exact:true}).first().click();await ready(page,'feature_builder');
  assert.ok((await page.getByLabel('Feature request', { exact: true }).inputValue()).includes('Audit output A'));
  await page.goto(`${base}/?screen=ai_lab`);await ready(page,'ai_lab');await page.getByRole('tab',{name:'AI experiments',exact:true}).click();
  await page.evaluate(()=>Object.assign(window,{__AUDIT_WORKSPACE_SAVE_ERROR__:true}));
  await page.getByRole('button',{name:'Save experiment',exact:true}).click();
  await page.getByRole('status').filter({hasText:'sign in again'}).waitFor();
  assert.equal(await page.getByText('Missing or insufficient permissions.',{exact:true}).count(),0);
  await page.evaluate(()=>Object.assign(window,{__AUDIT_WORKSPACE_SAVE_ERROR__:false}));
  labMode='unavailable';
  await page.evaluate(() => Object.assign(window, { __AUDIT_LAB_MODE__: 'unavailable' }));
  await page.getByRole('button',{name:'Run Prompt A',exact:true}).click();
  await page.getByText('HeyTavo is temporarily unavailable.',{exact:false}).waitFor();
  assert.equal(await page.getByLabel('Output A',{exact:true}).innerText(),'Audit output A');
  labMode='success';
  await page.evaluate(() => Object.assign(window, { __AUDIT_LAB_MODE__: 'success' }));
  await page.getByRole('button',{name:'Draft Workspace',exact:true}).click();
  await page.getByLabel('Experimental draft code').fill('// retained legacy draft tools');
  await page.getByRole('button',{name:'Explain',exact:true}).click();
  await page.getByText('Audit output A',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Copy',exact:true}).click();
  await page.getByText('Copied.',{exact:true}).waitFor();

  await page.goto(`${base}/?screen=error_center`);await ready(page,'error_center');
  const evidence='Audit manual error evidence for project Alpha';
  await page.getByLabel('Error details').fill(evidence);
  await page.getByRole('button',{name:'Add to Error Center',exact:true}).click();
  let article=page.locator('article').filter({hasText:evidence});await article.waitFor();
  await page.reload();await ready(page,'error_center');
  article=page.locator('article').filter({hasText:evidence});await article.waitFor();
  await page.evaluate(()=>Object.assign(window,{__AUDIT_WORKSPACE_SAVE_ERROR__:true}));
  await article.getByRole('button',{name:'Mark resolved',exact:true}).click();
  await page.getByRole('alert').filter({hasText:'sign in again'}).waitFor();
  assert.equal(await article.count(),1,'Failed cloud save must keep the error active');
  await page.evaluate(()=>Object.assign(window,{__AUDIT_WORKSPACE_SAVE_ERROR__:false}));
  await article.getByRole('button',{name:'Mark resolved',exact:true}).click();await article.waitFor({state:'detached'});
  await page.reload();await ready(page,'error_center');assert.equal(await page.locator('article').filter({hasText:evidence}).count(),0);

  await page.goto(`${base}/?screen=testing`);await ready(page,'testing');await page.getByRole('tab',{name:'QA execution workspace',exact:true}).click();
  await page.evaluate(()=>Object.assign(window,{__AUDIT_WORKSPACE_SAVE_ERROR__:true}));
  await page.getByRole('button',{name:'Mark Passed',exact:true}).click();
  await page.getByRole('alert').filter({hasText:'sign in again'}).waitFor();
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('__audit_workspace:audit-user:audit-alpha')||'{}').qaStatus),undefined);
  await page.evaluate(()=>Object.assign(window,{__AUDIT_WORKSPACE_SAVE_ERROR__:false}));
  await page.getByRole('button',{name:'Mark Passed',exact:true}).click();
  await page.waitForFunction(()=>Object.values(JSON.parse(localStorage.getItem('__audit_workspace:audit-user:audit-alpha')||'{}').qaStatus||{}).includes('passed'));
  await page.goto(`${base}/?screen=deployment`);await ready(page,'deployment');await page.getByRole('tab',{name:'Release checklist workspace',exact:true}).click();
  const gate=page.getByRole('button',{name:fixtures[0].blueprint.deployment.preLaunchChecklist[0],exact:true});
  await page.evaluate(()=>Object.assign(window,{__AUDIT_WORKSPACE_SAVE_ERROR__:true}));await gate.click();
  await page.getByRole('alert').filter({hasText:'sign in again'}).waitFor();assert.equal(await gate.locator('.line-through').count(),0);
  await page.evaluate(()=>Object.assign(window,{__AUDIT_WORKSPACE_SAVE_ERROR__:false}));await gate.click();await gate.locator('.line-through').waitFor();
  await page.reload();await ready(page,'deployment');await page.getByRole('tab',{name:'Release checklist workspace',exact:true}).click();await page.getByRole('button',{name:fixtures[0].blueprint.deployment.preLaunchChecklist[0],exact:true}).locator('.line-through').waitFor();

  await page.goto(`${base}/?screen=projects`);await ready(page,'projects');
  let alpha=page.locator('article').filter({has:page.getByRole('heading',{name:'Audit Alpha',exact:true})});
  await alpha.getByRole('button',{name:'Delete',exact:true}).click();
  await page.evaluate(()=>Object.assign(window,{__AUDIT_DELETE_ERROR__:true}));
  await page.getByRole('button',{name:'Delete permanently',exact:true}).click();
  await page.getByRole('dialog').getByRole('alert').filter({hasText:'sign in again'}).waitFor();
  await page.getByRole('button',{name:'Cancel',exact:true}).click();
  assert.equal(await alpha.count(),1);
  await page.evaluate(()=>Object.assign(window,{__AUDIT_DELETE_ERROR__:false,__AUDIT_HOLD_DELETE__:true}));
  for(const name of ['Audit Alpha','Audit Beta']){
    const card=page.locator('article').filter({has:page.getByRole('heading',{name,exact:true})});
    await card.getByRole('button',{name:'Delete',exact:true}).click();
    await page.getByRole('button',{name:'Delete permanently',exact:true}).click();
    await page.getByRole('button',{name:'Deleting…',exact:true}).waitFor();
    assert.ok(await page.locator('article').getByRole('button',{name:'Delete',exact:true}).evaluateAll(nodes=>nodes.every(node=>(node as HTMLButtonElement).disabled)),'Other project deletions stay disabled until the cloud commit finishes');
    await page.evaluate(()=>{const finish=Reflect.get(window,'__AUDIT_FINISH_DELETE__');if(typeof finish==='function')finish();});
    await card.waitFor({state:'detached'});
    await page.getByRole('dialog').waitFor({state:'detached'});
  }
  await page.getByRole('heading',{name:'No projects yet',exact:true}).waitFor();
  await page.reload();await ready(page,'projects');await page.getByRole('heading',{name:'No projects yet',exact:true}).waitFor();
  await page.evaluate((fixtures)=>localStorage.setItem('devmentor_local_projects:audit-user',JSON.stringify(fixtures)),fixtures);
  await page.addInitScript(()=>Object.assign(window,{__AUDIT_LOAD_ERROR__:true}));
  await page.reload();await ready(page,'projects');await page.getByRole('heading',{name:'No projects yet',exact:true}).waitFor();
  await page.getByRole('alert').filter({hasText:'sign in again'}).waitFor();
  assert.equal(await page.getByText('Missing or insufficient permissions.',{exact:true}).count(),0,'Cloud errors must be translated');
}

try {
  if (process.env.AUDIT_WORKSPACE_LOOP_ONLY === '1') {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    const crashes: string[] = [];
    page.on('pageerror', error => crashes.push(error.message));
    try {
      await runWorkspaceLoopChecks(page, base);
      assert.deepEqual(crashes, []);
    } catch (error) {
      await mkdir('.debug', { recursive: true });
      await page.screenshot({ path: '.debug/workspace-loop-failure.png', fullPage: true });
      throw error;
    } finally {
      await context.close();
    }
  } else {
  const onlyFlows = process.env.AUDIT_FEATURE_ONLY==='1' || process.env.AUDIT_GUIDE_ONLY==='1' || process.env.AUDIT_ONLY_FLOWS === '1' || process.env.AUDIT_PRODUCT_ONLY === '1' || process.env.AUDIT_JOURNEY_ONLY === '1';
  const productOnly = process.env.AUDIT_PRODUCT_ONLY === '1';
  const ids = onlyFlows ? [] : Object.keys(screenRegistry) as CanonicalScreenId[];
  for (const mode of onlyFlows ? ['populated'] : ['empty', 'malformed', 'populated']) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    await context.addInitScript(({ fixtures, mode, origin }) => {
      if (window.top !== window.self || location.origin !== origin) return;
      window.addEventListener('audit-project-state-read', (event) => {
        Reflect.set(window, '__AUDIT_PROJECT_STATE_READ__', (event as CustomEvent<{ projectId: string }>).detail.projectId);
      });
      Object.assign(window, { __AUDIT_PROJECTS__: mode === 'empty' ? [] : mode === 'malformed' ? [{ id: 'audit-alpha', ownerId: 'audit-user', title: 'Legacy project', blueprint: { overview: { recommendedStack: null }, pages: [null, {}], frontend: { componentTree: [null, {}] }, backend: { endpoints: null }, database: { tables: [{}] }, roadmap: [{}, null], uiux: null, deployment: { primaryPlatform: null } } }] : fixtures, __AUDIT_FEATURE_ANSWER__: '{}', __AUDIT_LAB_MODE__: 'success', __AUDIT_BLUEPRINT_MODE__: 'success' });
      if (mode === 'malformed') for (const [key, value] of Object.entries({ 'devmentor_ai_experiments_audit-user_audit-alpha': '[null]', 'devmentor_vibe_workspace:audit-user:audit-alpha': '[{"name":2}]', 'devmentor_repository_report:audit-user:audit-alpha': '{"findings":null}' })) localStorage.setItem(key, value);
    }, { fixtures, mode, origin: base });
    await context.route('**/api/**', (route) => {
      const url=route.request().url();
      if(url.endsWith('/api/workspace/models')) return route.fulfill({ json: { connections: [] } });
      if(url.includes('/api/workspace/runs/configuration')) return route.fulfill({ json: { configuration: null } });
      if(url.includes('/api/workspace/runs?')) return route.fulfill({ json: { run: null } });
      if(url.endsWith('/api/generate-blueprint')&&blueprintMode==='network-failure')return route.abort('failed');
      if(url.endsWith('/api/generate-blueprint')&&blueprintMode==='unavailable'){
        return route.fulfill({status:503,json:{success:false,error:'HeyTavo is temporarily unavailable.'}});
      }
      const body=route.request().postData()||'';
      const payload=JSON.parse(body||'{}');const context=String(payload.contextPage||'');const message=String(payload.message||'');
      const lab=context==='HeyTavo Lab'||context.startsWith('AI Lab');
      return route.fulfill({json:{success:true,blueprint:{projectName:'Created in audit',summary:'Project-specific audit blueprint',pages:[{name:'Workspace',path:'/workspace',purpose:'Work with the project requirements',keyComponents:['ContentList']}]},answer:context==='Feature Builder'?featureAnswer:message.includes('Improve the following prompt')?'Audit improved prompt with project constraints':lab?(message.includes('Prompt B:')?'Audit output B':'Audit output A'):'Audit assistant response',mode:lab&&labMode==='no-key'?'no-key-fallback':lab&&labMode==='unavailable'?'gemini-unavailable-fallback':'test'}});
    });
    await context.route(/^https:\/\/(fonts\.googleapis|fonts\.gstatic)\.com\//, (route) => route.fulfill({ body: '' }));
    const page = await context.newPage(); watch(page);
    if(process.env.AUDIT_FEATURE_ONLY==='1'){try{await runFeatureWorkspaceChecks(page,base);}catch(error){await page.screenshot({path:'.debug/feature-workspace/failure.png',fullPage:true});await writeFile('.debug/feature-workspace/failure.txt',await page.locator('body').innerText());throw error;}await context.close();continue;}
    if(process.env.AUDIT_GUIDE_ONLY==='1'){try{await runImplementationGuideChecks(page,base);}catch(error){await page.screenshot({path:'.debug/implementation-guide/failure.png',fullPage:true});await writeFile('.debug/implementation-guide/failure.txt',await page.locator('body').innerText());throw error;}await context.close();continue;}
    if (process.env.AUDIT_JOURNEY_ONLY === '1') {
      await context.grantPermissions(['clipboard-read', 'clipboard-write']);
      try { await runJourneyChecks(page, base); }
      catch (error) {
        await page.screenshot({ path: '.debug/journey-failure.png', fullPage: true });
        await writeFile('.debug/journey-failure.txt', await page.locator('body').innerText());
        throw error;
      }
      await context.close();
      break;
    }
    if(productOnly){
      await page.goto(`${base}/?screen=create_project`);await ready(page,'create_project');
      await completeDiscovery(page,'I want a website for college students to upload notes, chat with Gemini, save progress, log in with Google, and deploy on Firebase. No payments.','Notes Companion');
      await page.getByRole('button',{name:'Save project and blueprint',exact:true}).click();await page.getByRole('button',{name:'View blueprint',exact:true}).waitFor();
      await runProductPlaybookChecks(page,base);try{await runImplementationGuideChecks(page,base);}catch(error){await page.screenshot({path:".debug/implementation-guide/failure.png",fullPage:true});await writeFile(".debug/implementation-guide/failure.txt",await page.locator("main").innerText());throw error;}await context.close();continue;
    }
    for (const id of ids) {
      await page.goto(`${base}/?screen=${id}`, { waitUntil: 'domcontentloaded' });
      await ready(page, id === 'login' ? 'dashboard' : id);
      if (mode === 'empty' && id === 'error_center') assert.equal(await page.evaluate(() => Reflect.get(window, '__AUDIT_PROJECT_STATE_READ__') ?? null), null, 'Global Error Center must not request project state without a selected project');
      const widths = mode === 'populated' ? [1920, 1440, 1280, 1024, 768, 430, 390, 360] : [1440];
      for (const width of widths) {
        await page.setViewportSize({ width, height: width < 768 ? 844 : 1000 });
        const overflow = await page.evaluate(() => {
          if (document.documentElement.scrollWidth <= innerWidth + 1) return [];
          return Array.from(document.querySelectorAll('header *, main *'))
            .filter((node) => node.getBoundingClientRect().right > innerWidth + 1)
            .slice(0, 6).map((node) => node instanceof HTMLElement ? node.className : node.tagName);
        });
        assert.deepEqual(overflow, [], `${mode}/${id} overflows at ${width}px`);
        if(mode==='populated'&&['landing','dashboard','ai_lab','error_center','architecture_spec','build_guide','profile','settings'].includes(id)&&[360,1440].includes(width)) {await mkdir('.debug/screenshots',{recursive:true});await page.screenshot({path:`.debug/screenshots/${id}-${width}.png`,animations:'disabled'});}
      }
      results.push({ mode, id, heading: await page.locator('main h1').allTextContents(), widths });
    }
    if (mode === 'empty') {
      await page.evaluate((project) => {
        localStorage.setItem('__audit_cloud_projects', JSON.stringify([project]));
      }, { ...fixtures[0], blueprint: createEmptyBlueprint(), blueprintStatus: 'missing' });
      await page.goto(`${base}/?screen=dashboard`); await ready(page, 'dashboard');
      await page.getByRole('alert').filter({ hasText: 'saved blueprint for Audit Alpha is unavailable' }).waitFor();
      assert.equal(await page.getByRole('heading', { name: 'Select a project for Dashboard.' }).count(), 0, 'Missing blueprint must not erase the selected project');
      await page.getByRole('button', { name: 'Choose another project' }).click(); await ready(page, 'projects');
      await page.getByRole('heading', { name: 'Audit Alpha', exact: true }).waitFor();
    }
    if (mode === 'populated') {
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.goto(`${base}/?screen=dashboard`); await ready(page, 'dashboard');
      const primaryNav = page.getByRole('navigation', { name: 'Workspace sections' });
      assert.deepEqual((await primaryNav.locator('.rail-row [data-screen-link]').allTextContents()).map(label => label.trim()),
        ['Dashboard', 'Workspaces', 'Blueprints', 'HeyTavo', 'Roadmap', 'Deploy', 'Models', 'Settings']);
      const links = await page.locator('.rail-row [data-screen-link]').evaluateAll((buttons) => buttons.map((button) => button.getAttribute('data-screen-link')!));
      for (const id of links) {
        const link = page.locator(`[data-screen-link="${id}"]`);
        await link.click(); await ready(page, id);
        assert.equal(new URL(page.url()).searchParams.get('screen'), id);
      }
      await page.goto(`${base}/?screen=projects`); await ready(page, 'projects');
      for (const title of ['Audit Alpha', 'Audit Beta']) {
        if (title === 'Audit Beta') {
          await page.locator('[data-screen-link="projects"]').click();
          await ready(page, 'projects');
        }
        const card = page.locator('article').filter({ has: page.getByRole('heading', { name: title, exact: true }) });
        await card.getByRole('button', { name: 'Open', exact: true }).click();
        await ready(page, 'project_overview');
        await page.getByRole('heading', { name: title, exact: true }).first().waitFor();
      }
      await page.goBack(); await ready(page, 'projects');
      await page.goBack(); await ready(page, 'project_overview');
      await page.getByRole('heading', { name: 'Audit Alpha', exact: true }).first().waitFor();
      assert.equal(await page.getByLabel('Active project').inputValue(), 'audit-alpha');
      await page.evaluate(() => localStorage.setItem('devmentor_activity:audit-user', JSON.stringify([{
        id: 'analytics-test', type: 'error', title: 'Fixture activity', severity: 'critical', createdAt: new Date().toISOString(),
      }])));
      for (const preference of ['off', 'offline', 'on']) {
        await page.evaluate(value => sessionStorage.setItem('__audit_activity', value), preference);
        await page.goto(`${base}/?screen=dashboard`); await ready(page, 'dashboard');
        await page.waitForFunction(() => Reflect.get(window, '__AUDIT_ACTIVITY_READ__'));
        const activity = page.getByRole('heading', { name: 'Development activity' });
        if (preference === 'on') await activity.waitFor();
        else assert.equal(await activity.count(), 0);
        assert.equal(await page.getByText(/Next · Resolve the latest application error/).count(), Number(preference === 'on'));
      }
      await page.evaluate(() => {
        sessionStorage.setItem('__audit_activity', 'off');
        window.dispatchEvent(new Event('audit-change-activity'));
      });
      await page.getByRole('heading', { name: 'Development activity' }).waitFor({ state: 'hidden' });
      assert.equal(await page.getByText(/Next · Resolve the latest application error/).count(), 0);
      await page.evaluate(() => {
        sessionStorage.removeItem('__audit_activity');
        localStorage.removeItem('devmentor_activity:audit-user');
        localStorage.setItem('devmentor_theme', 'system');
      });
      await page.emulateMedia({ colorScheme: 'dark' });
      await page.reload();
      await ready(page, 'dashboard');
      await page.waitForFunction(() => document.documentElement.dataset.devmentorTheme === 'dark');
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme });
        await page.waitForFunction(theme => document.documentElement.dataset.devmentorTheme === theme, colorScheme);
      }
      const blueprintToggle = primaryNav.getByRole('button', { name: 'Blueprints pages' });
      await blueprintToggle.click();
      await primaryNav.getByRole('button', { name: 'Authentication', exact: true }).click();
      await ready(page, 'auth_planner');
      assert.equal(await primaryNav.locator('[data-screen-link="auth_planner"]').getAttribute('aria-current'), 'page');
      await page.getByRole('button', { name: 'Account profile' }).click(); await ready(page, 'profile');
      await page.locator('[data-screen-link="settings"]').click(); await ready(page, 'settings');
      await page.goBack(); await ready(page, 'profile'); await page.goForward(); await ready(page, 'settings');
      await page.reload(); await ready(page, 'settings');
      await page.goto(`${base}/?screen=practice&problem=legacy`); await ready(page, 'projects');
      assert.equal(new URL(page.url()).searchParams.get('screen'), 'projects');
      assert.equal(new URL(page.url()).searchParams.has('problem'), false);
      await page.goto(`${base}/?screen=learn&course=legacy`); await ready(page, 'build_guide');
      assert.equal(new URL(page.url()).searchParams.has('course'), false);
      await page.goto(`${base}/?screen=vibe_workspace`); await ready(page, 'vibe_workspace');
      await page.locator('main textarea').first().fill('<main>Alpha draft only</main>');
      await page.locator('header select').selectOption('audit-beta'); await ready(page, 'vibe_workspace');
      assert.ok(!(await page.locator('main textarea').first().inputValue()).includes('Alpha draft only'));
      await page.locator('header select').selectOption('audit-alpha'); await ready(page, 'vibe_workspace');
      assert.equal(await page.locator('main textarea').first().inputValue(), '<main>Alpha draft only</main>');
      await page.goto(`${base}/?screen=roadmap`); await ready(page, 'roadmap');
      await page.getByText('Engineering tasks', { exact: true }).click();
      await page.evaluate(() => Object.assign(window, { __AUDIT_SAVE_ERROR__: true }));
      const task = page.getByRole('button', { name: /^Mark .* as completed$/ }).first(); const label = await task.getAttribute('aria-label');
      await task.click(); await page.getByRole('alert').filter({ hasText: 'Could not save the roadmap. Please retry.' }).waitFor();
      assert.equal(await task.getAttribute('aria-label'), label);
      await page.evaluate(() => Object.assign(window, { __AUDIT_SAVE_ERROR__: false }));
      await task.click(); await page.getByRole('button', { name: label!.replace('as completed', 'as incomplete') }).waitFor();
      await page.goto(`${base}/?screen=feature_builder`);await ready(page,'feature_builder');
      await page.getByLabel('Feature request',{exact:true}).fill('Add dark mode');
      await page.getByRole('button',{name:'Analyze Feature',exact:true}).click();
      await page.getByRole('button',{name:'Start Planning',exact:true}).click();
      await page.getByRole('button',{name:'Approve Feature Plan',exact:true}).click();
      await page.getByText('Feature plan approved. Architecture and build tasks saved.',{exact:true}).waitFor();
      await page.goto(`${base}/?screen=roadmap`);await ready(page,'roadmap');
      await page.getByText('Engineering tasks', { exact: true }).click();
      await page.getByRole('heading',{name:'Feature: Dark mode',exact:true}).waitFor();
      // Creation is exercised with a controlled model response and cloud write.
      await page.goto(`${base}/?screen=create_project`); await ready(page, 'create_project');
      await completeDiscovery(page, 'Track campus issues with owner-scoped tasks', 'Created in audit');
      await page.getByRole('button', { name: 'Save project and blueprint', exact: true }).click();
      await page.getByRole('button',{name:'View blueprint',exact:true}).waitFor();
      // Delete the selected project without falling back to an unrelated screen.
      await page.goto(`${base}/?screen=projects`); await ready(page, 'projects');
      const created = page.locator('article').filter({ has: page.getByRole('heading', { name: 'Created in audit', exact: true }) });
      await created.getByRole('button', { name: 'Delete', exact: true }).click();
      await page.getByRole('button', { name: 'Delete permanently' }).click();
      await page.getByText('Project permanently deleted.', { exact: true }).waitFor();
      assert.equal(await page.locator('header select').inputValue(), 'audit-alpha');
      await page.reload();await ready(page,'projects');
      assert.equal(await page.getByRole('heading',{name:'Created in audit',exact:true}).count(),0,'Deleted project must stay deleted after refresh');

      // A temporary HeyTavo outage must not block project creation. HeyTavo
      // should create and persist its deterministic fallback blueprint instead.
      blueprintMode='unavailable';
      await page.goto(`${base}/?screen=create_project`); await ready(page,'create_project');
      await page.evaluate(() => Object.assign(window, { __AUDIT_BLUEPRINT_MODE__: 'unavailable' }));
      await completeDiscovery(page, 'Track study goals while HeyTavo is temporarily unavailable. Include a checklist to track study goals.', 'Fallback in audit');
      await page.getByRole('button', { name: 'Save project and blueprint', exact: true }).click();
      await page.getByRole('button',{name:'View blueprint',exact:true}).waitFor();
      await page.goto(`${base}/?screen=projects`); await ready(page,'projects');
      const fallbackCard=page.locator('article').filter({has:page.getByRole('heading',{name:'Fallback in audit',exact:true})});
      await fallbackCard.waitFor();
      await fallbackCard.getByRole('button',{name:'Delete',exact:true}).click();
      await page.getByRole('button',{name:'Delete permanently',exact:true}).click();
      await page.getByText('Project permanently deleted.',{exact:true}).waitFor();
      blueprintMode='success';
      await page.evaluate(() => Object.assign(window, { __AUDIT_BLUEPRINT_MODE__: 'success' }));

      await page.goto(`${base}/?screen=dashboard`); await ready(page, 'dashboard');
      await page.getByRole('button', { name: 'Open workspace' }).click(); await ready(page, 'project_overview');
      await page.getByRole('button', { name: 'Search HeyTavo', exact: true }).click();
      await page.getByRole('textbox', { name: 'Search HeyTavo' }).fill('Audit Beta');
      await page.getByRole('button', { name: /Audit Beta.*Workspace/ }).click();
      await page.getByRole('heading', { name: 'Audit Beta', exact: true }).waitFor();
      await page.reload(); await ready(page, 'project_overview');
      await page.getByRole('heading', { name: 'Audit Beta', exact: true }).waitFor();
      const modelPath = '**/api/workspace/models';
      const mentorPath = '**/api/workspace/mentor';
      let submitted = 0;
      await page.route(modelPath, route => route.fulfill({ json: { connections: [{
        id: 'demo', provider: 'openai', label: 'Demo', status: 'connected',
        models: [{ id: 'fixture', name: 'Fixture', verified: true }],
      }] } }));
      await page.route(mentorPath, route => {
        submitted++;
        if (submitted === 1) return route.fulfill({ contentType: 'text/html', body: '<p>Hosting fallback</p>' });
        return route.fulfill({ json: { answer: 'Review completed', selection: { modelId: 'fixture' } } });
      });
      await page.goto(`${base}/?screen=ai_copilot`); await ready(page, 'ai_copilot');
      await page.getByText(/Hi, I’m HeyTavo/).waitFor();
      assert.match(await page.title(), /^HeyTavo/);
      await page.getByLabel('Model and API connection').selectOption('demo/fixture');
      const composer = page.getByLabel('Message HeyTavo');
      const send = page.getByRole('button', { name: 'Send message' });
      await composer.fill('Review this image');
      await page.locator('.tool-chat-compose input[type=file]').setInputFiles({
        name: 'demo.png', mimeType: 'image/png',
        buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64'),
      });
      const screenshot = page.getByAltText('Attached screenshot');
      await screenshot.waitFor();
      await send.click();
      await page.locator('.tool-chat [role=alert]').waitFor();
      assert.equal(await composer.inputValue(), 'Review this image');
      assert.ok(await screenshot.isVisible());
      assert.equal(submitted, 1);
      await send.click();
      await page.getByText('Review completed', { exact: false }).waitFor();
      assert.equal(await composer.inputValue(), '');
      assert.equal(await screenshot.count(), 0);
      assert.equal(submitted, 2);
      await page.reload(); await ready(page, 'ai_copilot');
      await page.getByRole('log', { name: 'Conversation' }).waitFor();
      assert.equal(await page.getByText('Review this image', { exact: true }).count(), 1);
      await page.unroute(modelPath);
      await page.unroute(mentorPath);
      // Phone drawer, notification popover and export controls remain reachable.
      await page.goto(`${base}/?screen=dashboard`); await ready(page, 'dashboard');
      await page.setViewportSize({ width: 360, height: 640 });
      const menu=page.getByRole('button',{name:'Toggle navigation sidebar'});
      await menu.click();
      assert.equal(await page.evaluate(()=>document.body.style.overflow),'hidden');
      for(let i=0;i<45;i++)await page.keyboard.press('Tab');
      assert.ok(await page.evaluate(()=>Boolean(document.querySelector('#workspace-navigation')?.contains(document.activeElement))),'Drawer must contain keyboard focus');
      await page.keyboard.press('Escape');
      assert.equal(await page.evaluate(()=>document.body.style.overflow),'');
      assert.ok(await menu.evaluate(node=>node===document.activeElement),'Focus returns to the menu button');
      await menu.click();
      await page.goto(`${base}/?screen=projects`); await ready(page, 'projects');
      await page.getByRole('button', { name: 'Notifications', exact: true }).click();
      await page.getByRole('dialog', { name: 'Notifications' }).waitFor();
      await page.keyboard.press('Control+k');
      assert.equal(await page.getByRole('dialog', { name: 'Search HeyTavo' }).count(), 0);
      await page.keyboard.press('Escape');
      await page.getByRole('dialog', { name: 'Notifications' }).waitFor({ state: 'hidden' });
      await page.getByTitle('Export Blueprint').click();
      const exportDialog = page.getByRole('dialog', { name: 'Export Development Blueprint' });
      await exportDialog.waitFor();
      assert.ok(await exportDialog.evaluate(node => node.contains(document.activeElement)));
      const [blueprintDownload] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('button', { name: 'Download', exact: true }).click(),
      ]);
      assert.match(blueprintDownload.suggestedFilename(), /-blueprint\.md$/);
      await page.getByText(/Prepared in HeyTavo/).waitFor();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      if (process.env.AUDIT_EVIDENCE_DIR) await page.screenshot({ path: `${process.env.AUDIT_EVIDENCE_DIR}/export-keyboard-after.png` });
      await page.keyboard.press('Escape');
      await exportDialog.waitFor({ state: 'hidden' });
      assert.ok(await page.getByTitle('Export Blueprint').evaluate(node => node === document.activeElement));
      await qualityFlows(page);
      const journeyContext = await browser.newContext();
      await journeyContext.addInitScript((projects) => {
        if (window.top === window.self) Object.assign(window, { __AUDIT_PROJECTS__: projects });
      }, fixtures);
      await journeyContext.grantPermissions(['clipboard-read', 'clipboard-write']);
      const discoveryPage = await journeyContext.newPage(); watch(discoveryPage);
      try { await runJourneyChecks(discoveryPage, base); }
      finally { await journeyContext.close(); }
      const productPage = await context.newPage(); watch(productPage);
      await productPage.goto(`${base}/?screen=create_project`);
      await completeDiscovery(productPage, 'I want a website for college students to upload notes, chat with Gemini, save progress, log in with Google, and deploy on Firebase. No payments.', 'Notes Companion');
      await productPage.getByRole('button', { name: 'Save project and blueprint', exact: true }).click();
      await productPage.getByRole('button', { name: 'View blueprint', exact: true }).waitFor();
      await runProductPlaybookChecks(productPage, base);
      await runImplementationGuideChecks(productPage, base);
      await productPage.close();
    }
    await context.close();
  }
  if (process.env.AUDIT_JOURNEY_ONLY === '1') process.exitCode = 0;
  else {
  // Sign-in destination restoration and storage restrictions are tested separately.
  const context = await browser.newContext();
  await context.addInitScript((fixtures) => { if (window.top === window.self) Object.assign(window, { __AUDIT_PROJECTS__: fixtures, __AUDIT_AUTH__: false }); }, fixtures);
  await context.route('**/api/**', (route) => route.fulfill({ json: { success: true } }));
  await context.route(/^https:\/\/(fonts\.googleapis|fonts\.gstatic)\.com\//, (route) => route.fulfill({ body: '' }));
  const page = await context.newPage(); watch(page);
  await page.goto(`${base}/?screen=prompt_generator&project=audit-beta&item=legacy-feature`); await ready(page, 'login');
  await page.keyboard.press('Tab');
  assert.equal(await page.locator(':focus').textContent(), 'Skip to main content');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator(':focus').getAttribute('id'), 'main-content');
  for (const [width, height] of [[1366, 768], [820, 1180], [390, 844]]) {
    await page.setViewportSize({ width, height });
    const layout = await page.locator('main[data-screen="login"]').evaluate((main) => {
      const nav = main.querySelector('[aria-label="Page navigation"]')!.getBoundingClientRect();
      const header = document.querySelector('.spatial-header')!.getBoundingClientRect();
      const card = main.querySelector('.sign-in-grid')!.getBoundingClientRect();
      const artwork = main.querySelector('.sign-in-landscape')!.getBoundingClientRect();
      const form = main.querySelector('.sign-in-form')!.getBoundingClientRect();
      return {
        gap: card.top - nav.bottom,
        headerClearance: nav.top - header.bottom,
        aligned: artwork.top === form.top && artwork.height === form.height && artwork.right === form.left,
        stacked: artwork.bottom === form.top && artwork.width === form.width && artwork.left === form.left,
        fits: artwork.height > 0 && form.width > 0 && card.left >= 0 && card.right <= innerWidth,
      };
    });
    assert.equal(layout.gap, 24);
    assert.ok(layout.headerClearance >= 0);
    assert.ok(layout.fits);
    assert.ok(width >= 768 ? layout.aligned : layout.stacked);
  }
  await page.getByRole('button', { name: /Google/ }).click(); await ready(page, 'prompt_generator');
  assert.equal(new URL(page.url()).searchParams.get('project'), 'audit-beta');
  assert.equal(new URL(page.url()).searchParams.get('item'), 'legacy-feature');
  await page.getByRole('heading', { name: 'Prompt Studio', exact: true }).waitFor();
  await context.close();
  // The public CTA starts discovery immediately. Sign-in is deferred until save,
  // and this tab's guest answers must survive the authentication handoff.
  const guest = await browser.newContext();
  await guest.addInitScript(() => { if (window.top === window.self) Object.assign(window, { __AUDIT_AUTH__: false, __AUDIT_PROJECTS__: [] }); });
  await guest.route('**/api/**', route => route.fulfill({ json: { success: true } }));
  await guest.route(/^https:\/\/(fonts\.googleapis|fonts\.gstatic)\.com\//, route => route.fulfill({ body: '' }));
  const guestPage = await guest.newPage(); watch(guestPage);
  await runLandingChecks(guestPage, base);
  await guestPage.goto(`${base}/?screen=landing`); await ready(guestPage, 'landing');
  await guestPage.locator('.engineer-nav').getByRole('button', { name: 'Open workspace', exact: true }).click();
  await ready(guestPage, 'login');
  assert.equal(await guestPage.evaluate(() => sessionStorage.getItem('devmentor_post_login_screen')), 'dashboard');
  await guestPage.getByRole('button', { name: /Google/ }).click();
  await ready(guestPage, 'dashboard');
  await guestPage.goto(`${base}/?screen=landing`); await ready(guestPage, 'landing');
  await guestPage.locator('.engineer-final').getByRole('button', { name: 'Build your first project', exact: true }).click();
  await ready(guestPage, 'create_project');

  // A separate navigation reloads the fixture as a guest before testing discovery handoff.
  await guestPage.goto(`${base}/?screen=landing`); await ready(guestPage, 'landing');
  await guestPage.locator('.engineer-final').getByRole('button', { name: 'Build your first project', exact: true }).click();
  await ready(guestPage, 'create_project');
  await completeDiscovery(guestPage, 'Personal developer portfolio', undefined, { features: 'Public work, biography, contact links' });
  assert.equal(await guestPage.evaluate(() => localStorage.getItem('__audit_cloud_projects')), null, 'Discovery does not write projects');
  const earlierDraft = await guestPage.evaluate(() => {
    const draft = JSON.parse(sessionStorage.getItem('devmentor_discovery:guest:v1') || '{}');
    const previous = JSON.stringify({ ...draft, id: `proj_${crypto.randomUUID()}`, answers: { ...draft.answers, idea: 'Earlier account draft' } });
    localStorage.setItem('devmentor_discovery:audit-user:v1', previous);
    localStorage.setItem('devmentor_discovery:audit-user:v1:reply', 'Earlier unsent reply');
    return previous;
  });
  await guestPage.getByRole('button', { name: 'Sign in to save project', exact: true }).click();
  await ready(guestPage, 'login');
  await guestPage.getByRole('button', { name: /Google/ }).click();
  await ready(guestPage, 'create_project');
  await guestPage.getByRole('heading', { name: 'Review your Project Blueprint' }).waitFor();
  await guestPage.getByRole('listitem').filter({ hasText: 'contact links' }).waitFor();
  await guestPage.getByRole('button', { name: 'Save project and blueprint', exact: true }).click();
  await guestPage.getByRole('button',{name:'View blueprint',exact:true}).waitFor();
  assert.equal(await guestPage.evaluate(() => localStorage.getItem('devmentor_discovery:audit-user:v1')), earlierDraft, 'Guest save must preserve the prior account draft');
  assert.equal(await guestPage.evaluate(() => JSON.parse(localStorage.getItem('__audit_cloud_projects') || '[]').length), 1);
  await guestPage.getByRole('button', { name: 'Resume saved draft' }).click();
  await guestPage.getByRole('button', { name: 'View blueprint', exact: true }).waitFor({ state: 'hidden' });
  const resumed = await guestPage.evaluate(() => ({
    draft: JSON.parse(localStorage.getItem('devmentor_discovery:audit-user:v1') || '{}'),
    reply: localStorage.getItem('devmentor_discovery:audit-user:v1:reply'),
    handoff: sessionStorage.getItem('devmentor_discovery:sign-in-handoff'),
  }));
  assert.equal(resumed.draft.id, JSON.parse(earlierDraft).id);
  assert.equal(resumed.draft.answers.idea, 'Earlier account draft');
  assert.equal(resumed.reply, 'Earlier unsent reply');
  assert.equal(resumed.handoff, null);
  await guest.close();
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
  await writeFile(onlyFlows ? '.debug/workspace-interactions.json' : '.debug/application-audit.json', JSON.stringify({ testedAt: new Date().toISOString(), screens: ids.length, results, errors, note: 'Authentication, project persistence, AI responses, and fonts use controlled test doubles. Live Firebase/Google sign-in and Gemini require external configuration.' }, null, 2));
  console.log(`Browser audit passed: ${onlyFlows ? 'focused interaction checks' : `${ids.length} screens, 3 project-data modes, 8 viewport widths`}, all sidebar destinations, history/refresh, project switching, save failures, feature acceptance, permanent deletion/refresh/offline recovery, Lab comparisons/history/actions, Error Center persistence, QA/release persistence, modal keyboard access, sign-in destinations and restricted storage. Live cloud credentials were not used.`);
  }
  }
} finally {
  await browser.close(); await server.close();
}
