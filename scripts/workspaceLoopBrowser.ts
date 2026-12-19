import assert from 'node:assert/strict';
import type { Page } from 'playwright-core';
import { getProductPlan } from '../src/project/productPlan';
import { generateCustomBlueprint } from '../src/utils/blueprintGenerator';
import type { WorkspaceModelConnection } from '../src/services/workspaceModels';
import type { RunConfiguration, WorkspaceRun } from '../src/services/workspaceRuns';

const projectId = 'studio-north';
const taskId = 'product_field-notes';
const title = 'Build the Field Notes route';
const checks = [
  'A published project opens by slug.',
  'An unknown slug returns 404.',
  'An unpublished project returns 404.',
];
const project = {
  ...generateCustomBlueprint(
    'Studio North',
    'Portfolio for Studio North. Visitors can open published design case studies by slug. Only the portfolio owner can see drafts.',
    'junior_coder',
    'web_app',
    'react_vite_tailwind',
  ),
  id: projectId,
  ownerId: 'audit-user',
};
const plan = getProductPlan(project);
const task = {
  ...plan.tasks.find(task => task.phase === 'frontend')!,
  id: taskId,
  title,
  goal: 'Reuse ProjectCard and the existing route structure to open published case studies.',
  tests: checks,
  definitionOfDone: checks,
  completed: false,
  prompt: `Reuse ProjectCard and preserve the existing route structure. Build the Field Notes route.\n${checks.join('\n')}`,
};
project.blueprint.productPlan = { ...plan, tasks: [task, ...plan.tasks.filter(task => task.phase !== 'frontend')] };

const openaiModel = 'gpt-fixture';
const anthropicModel = 'claude-fixture';
const openai = { connectionId: 'fixture-openai', modelId: openaiModel };
const anthropic = { connectionId: 'fixture-anthropic', modelId: anthropicModel };
const configuration: RunConfiguration = {
  repository: 'studio-north/portfolio',
  branch: 'field-notes',
  paths: ['src/routes/field-notes.mjs'],
  checkCommand: 'node --test',
};
const runId = 'a'.repeat(64);
const failedCheck = 'An unpublished project returns 404. Expected: 404. Received: 200.';
const advice = 'The unpublished-slug check returned 200. Filter by publication status before rendering the case study.';
const knownUsage = { inputTokens: 380, outputTokens: 54 };

export async function runWorkspaceLoopChecks(page: Page, base: string) {
  const connections: WorkspaceModelConnection[] = [];
  let run: WorkspaceRun | null = null;
  let buildCalls = 0;
  let mentorCalls = 0;
  let supportRequests = 0;
  let applyCalls = 0;
  const context = page.context();
  await context.addInitScript(project => {
    Reflect.set(window, '__AUDIT_PROJECTS__', [project]);
    Reflect.set(window, '__AUDIT_AUTH__', sessionStorage.getItem('workspace-fixture-auth') === 'signed-in');
  }, project);
  await context.route('**/api/workspace/models**', async route => {
    const request = route.request();
    assert.equal(request.headers().authorization, 'Bearer audit-token');
    if (request.method() === 'GET') {
      return route.fulfill({ json: { connections } });
    }
    assert.equal(request.method(), 'POST');
    const { provider, label, apiKey } = request.postDataJSON();
    assert.equal(apiKey, `fixture-key-for-${provider}`);
    const model = provider === 'openai' ? openaiModel : anthropicModel;
    const connection: WorkspaceModelConnection = {
      id: `fixture-${provider}`,
      provider,
      label,
      status: 'connected',
      models: [{ id: model, name: model, verified: true }],
    };
    connections.push(connection);
    return route.fulfill({ status: 201, json: { connection } });
  });
  await context.route('**/api/workspace/github/**', route => {
    const url = new URL(route.request().url());
    assert.equal(route.request().headers().authorization, 'Bearer audit-token');
    const action = url.pathname.split('/').at(-1);
    if (action === 'status') return route.fulfill({ json: { configured: true, connected: true, login: 'studio-north' } });
    if (action === 'repositories') return route.fulfill({ json: { repositories: [
      { fullName: configuration.repository, defaultBranch: configuration.branch, private: false },
    ] } });
    if (action === 'branches') return route.fulfill({ json: { branches: [configuration.branch] } });
    throw new Error(`Unexpected fixture GitHub action ${action}`);
  });
  await context.route('**/api/workspace/runs**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    const suffix = url.pathname.slice('/api/workspace/runs'.length);
    assert.equal(request.headers().authorization, 'Bearer audit-token');
    if (request.method() === 'GET') {
      if (suffix === '/configuration') return route.fulfill({ json: { configuration } });
      return route.fulfill({ json: { run } });
    }
    assert.equal(request.method(), 'POST');
    const body = request.postDataJSON();
    if (!suffix) {
      assert.equal(body.projectId, projectId);
      assert.equal(body.taskId, task.id);
      assert.deepEqual(body.selection, openai);
      buildCalls++;
      run = {
        id: runId, projectId, task: { id: task.id, title, acceptanceCriteria: checks, context: project.appIdea },
        selection: openai, diff: '+return projects.find(project => project.slug === slug);',
        checks: [{ name: 'Repository check', output: failedCheck, status: 'failed' }],
        status: 'blocked', blocker: failedCheck, blockerCode: 'check_failed', configuration,
        baseSha: 'b'.repeat(40), appliedSha: null, updatedAt: Date.now(), version: 1,
        attempts: [{ selection: openai, usage: knownUsage, blocker: failedCheck }],
        usage: { ...knownUsage, missing: 0, reserved: 0, budget: 96_000 },
      };
    } else if (suffix === `/${runId}/mentor`) {
      assert.ok(run);
      mentorCalls++;
      if (mentorCalls === 1) {
        assert.deepEqual(body.selection, openai);
        return route.fulfill({ status: 401, json: { error: 'The provider rejected this API key. Reconnect or choose another connection.', code: 'credential_invalid' } });
      }
      assert.deepEqual(body.selection, anthropic);
      run.usage = { ...run.usage, inputTokens: 650, outputTokens: 95 };
      return route.fulfill({ json: { answer: advice, selection: anthropic } });
    } else if (suffix === `/${runId}/retry`) {
      assert.ok(run);
      assert.equal(body.version, 1);
      assert.deepEqual(body.selection, anthropic);
      assert.equal(body.advisory, advice);
      buildCalls++;
      run = {
        ...run, selection: anthropic, diff: '+return projects.find(project => project.slug === slug && project.published);',
        checks: [{ name: 'Repository check', output: 'All three Field Notes checks passed.', status: 'passed' }],
        status: 'review', blocker: null, blockerCode: null, version: 2,
        attempts: [...run.attempts, { selection: anthropic, usage: knownUsage, blocker: null }],
        usage: { ...run.usage, inputTokens: 1030, outputTokens: 149 },
      };
    } else if (suffix === `/${runId}/support`) {
      supportRequests++;
      assert.deepEqual(body, { approved: true, report: 'A redacted fixture report.' });
      return route.fulfill({ json: { sent: true } });
    } else if (suffix === `/${runId}/apply`) {
      assert.ok(run);
      assert.equal(body.version, 2);
      applyCalls++;
      run = { ...run, status: 'applied', appliedSha: 'c'.repeat(40), version: 3 };
    } else {
      throw new Error(`Unexpected build fixture request to ${suffix}`);
    }
    return route.fulfill({ json: { run } });
  });
  await page.goto(`${base}/?screen=build_guide&project=${projectId}&build=run`);
  await page.getByRole('button', { name: /Google/ }).click();
  await page.locator('main[data-screen="build_guide"]').getByRole('region', { name: 'Verified build' }).waitFor();
  assert.equal(new URL(page.url()).searchParams.get('project'), projectId);
  await page.locator('[data-screen-link="models"]').click();
  await page.getByRole('heading', { name: 'Models', exact: true }).waitFor();
  await page.evaluate(() => sessionStorage.setItem('workspace-fixture-auth', 'signed-in'));
  await page.getByRole('button', { name: 'API connections' }).click();
  for (const provider of ['openai', 'anthropic']) {
    await page.getByRole('button', { name: 'Connect an API account' }).click();
    await page.getByLabel('Provider', { exact: true }).selectOption(provider);
    await page.getByLabel('Connection name (optional)').fill(`Studio ${provider}`);
    await page.getByLabel('Provider API key').fill(`fixture-key-for-${provider}`);
    await page.getByRole('button', { name: 'Connect', exact: true }).click();
    await page.getByRole('heading', { name: new RegExp(`Studio ${provider}`) }).waitFor();
  }
  assert.equal(connections.length, 2);
  const localData = await page.evaluate(() => JSON.stringify(localStorage));
  assert.ok(!localData.includes('fixture-key-for-'));
  await page.goto(`${base}/?screen=architecture_spec&project=${projectId}`);
  await page.getByRole('link', { name: 'Open Implementation Guide', exact: true }).click();
  const main = page.locator('main[data-screen="build_guide"]');
  await main.waitFor();
  await main.getByRole('combobox', { name: 'Model and API connection' }).selectOption(`${openai.connectionId}/${openai.modelId}`);
  await main.getByRole('button', { name: 'Run next task', exact: true }).click();
  await main.getByText(failedCheck, { exact: true }).first().waitFor();
  assert.equal(applyCalls, 0);
  await page.reload();
  await main.getByText(failedCheck, { exact: true }).first().waitFor();
  assert.equal(buildCalls, 1);
  await main.getByRole('button', { name: 'Ask Mentor', exact: true }).click();
  const mentor = main.getByRole('complementary', { name: 'Run guidance and support' });
  await mentor.getByText('API billing connection · Studio openai · OpenAI', { exact: true }).waitFor();
  await mentor.getByRole('button', { name: 'Send to Mentor', exact: true }).click();
  await mentor.getByRole('alert').filter({ hasText: 'The provider rejected this API key' }).waitFor();
  await mentor.getByRole('combobox', { name: 'Model and API connection' }).selectOption(`${anthropic.connectionId}/${anthropic.modelId}`);
  await mentor.getByText('API billing connection · Studio anthropic · Anthropic', { exact: true }).waitFor();
  await mentor.getByRole('button', { name: 'Send to Mentor', exact: true }).click();
  await mentor.getByText(advice, { exact: true }).waitFor();
  await mentor.getByRole('button', { name: `Approve retry with ${anthropicModel}` }).click();
  await main.getByRole('button', { name: 'Approve and apply', exact: true }).waitFor();
  assert.match(await main.getByText('Repository check · passed').innerText(), /passed/);
  await main.locator('pre').filter({ hasText: 'project.published' }).waitFor();
  assert.ok((await main.innerText()).includes('1030') || (await main.innerText()).includes('1,030'));
  assert.equal(applyCalls, 0);

  await mentor.getByRole('button', { name: 'Share this run with support' }).click();
  const support = page.getByRole('dialog', { name: 'Share this run with support' });
  const preview = support.getByRole('textbox', { name: 'Report preview' });
  assert.match(await preview.inputValue(), /Checks: 1 passed/);
  assert.doesNotMatch(await preview.inputValue(), /case study|return projects|slug/i);
  await support.getByRole('button', { name: 'Cancel' }).click();
  assert.equal(supportRequests, 0);
  await mentor.getByRole('button', { name: 'Share this run with support' }).click();
  await preview.fill('A redacted fixture report.');
  await support.getByRole('button', { name: 'Send to support' }).click();
  await support.getByRole('status').filter({ hasText: 'approved report was sent' }).waitFor();
  await support.getByRole('button', { name: 'Done' }).click();
  await main.getByRole('button', { name: 'Approve and apply', exact: true }).click();
  const approvedCommit = main.getByRole('link', { name: 'View approved commit' });
  await approvedCommit.waitFor();
  assert.equal(await approvedCommit.getAttribute('href'), `https://github.com/${configuration.repository}/commit/${'c'.repeat(40)}`);
  assert.equal(buildCalls, 2);
  assert.equal(mentorCalls, 2);
  assert.equal(supportRequests, 1);
  assert.equal(applyCalls, 1);

  await page.goto(`${base}/?screen=prompt_generator&project=${projectId}`);
  const studio = page.locator('main[data-screen="prompt_generator"]');
  await studio.getByText('Custom tasks and saved prompts', { exact: true }).click();
  await studio.getByLabel('Exact goal').fill(title);
  await studio.getByRole('button', { name: 'Generate Prompt Contract' }).click();
  const original = await studio.locator('pre').filter({ hasText: title }).innerText();
  const editor = studio.locator('.journey-technical section').filter({ hasText: 'Code / refactor: ' + title }).first();
  await editor.locator('.chat-handoff summary').click();
  const rewrite = await editor.getByLabel('Text to copy into another chat').inputValue();
  assert.ok(rewrite.includes('DRAFT TO IMPROVE') && rewrite.endsWith(original));
  await editor.getByRole('button', { name: 'Copy rewrite request' }).waitFor();
  await editor.getByLabel('Tavo AI model').selectOption('gemini-4-hydrogen');
  await editor.getByRole('button', { name: 'Improve with Tavo AI' }).click();
  await editor.getByRole('button', { name: 'Use rewrite' }).click();
  assert.equal(await editor.locator('pre').innerText(), 'Revised with gemini-4-hydrogen — ' + original);
  await editor.getByRole('button', { name: 'Restore original' }).click();
  assert.equal(await editor.locator('pre').innerText(), original);
  await studio.getByRole('button', { name: 'Save', exact: true }).click();
  await page.reload();
  await studio.getByText('Custom tasks and saved prompts', { exact: true }).click();
  await studio.getByRole('button', { name: /Code \/ refactor: Build the Field Notes route/ }).click();
  await studio.locator('pre').filter({ hasText: title }).first().waitFor();
  await page.getByRole('button', { name: 'Export Blueprint' }).click();
  const downloadRequested = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  assert.match((await downloadRequested).suggestedFilename(), /studio[-_]north-blueprint\.md/i);

  let workspaceRequests = 0;
  await page.route('**/api/workspace/**', route => {
    workspaceRequests++;
    return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>Firebase Hosting shell</title>' });
  });
  await page.goto(`${base}/?screen=build_guide&project=${projectId}&build=run`);
  const build = main.getByRole('region', { name: 'Verified build' });
  await build.getByRole('heading', { name: 'Guided build' }).waitFor();
  await build.locator('ol li').first().waitFor();
  await build.getByText(/Automatic checks are offline/).waitFor();
  assert.equal(workspaceRequests, 1, 'The build panel should stop loading after detecting the Hosting fallback');
  assert.equal(await build.getByRole('combobox', { name: 'Model and API connection' }).count(), 0);
  assert.equal(await build.getByRole('button', { name: 'Run next task' }).count(), 0);
  await build.getByText('Build prompt', { exact: true }).click();
  await build.locator('pre').filter({ hasText: title }).waitFor();
  await build.getByRole('button', { name: 'Ask Mentor about this task' }).click();
  const composer = page.getByRole('textbox', { name: 'Message Tavo AI' });
  const picker = page.getByRole('button', { name: /^Choose model, current selection/ });
  const dialog = page.getByRole('dialog', { name: 'Choose a model' });
  await page.getByRole('heading', { name: 'What can I help you build?' }).waitFor();
  assert.match(await picker.innerText(), /Tavo AI Flow/);
  await page.locator('.header-context').getByText('Tavo AI', { exact: true }).waitFor();
  const previousNames = /\bgemini\b|\btabo ai\b|hydrogen|3\.8 flash|flash-lite/i;
  assert.doesNotMatch(await page.locator('.header-context').innerText(), previousNames);
  const view = (name: string) => page.screenshot({ path: '.debug/tavo-' + name + '.png', animations: 'disabled' });
  assert.equal(workspaceRequests, 1, 'Gemini works independently of linked model routes');
  const draft = await composer.inputValue();
  assert.ok(draft.includes(title) && draft.includes(checks[0]));
  const submit = page.getByRole('button', { name: 'Send message' });
  await composer.fill('');
  assert.ok(await submit.isDisabled());
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: width === 1440 ? 900 : 844 });
    await page.evaluate(w => {
      document.documentElement.dataset.devmentorTheme = w === 390 ? 'light' : 'dark';
      document.documentElement.dataset.devmentorAccent = w === 1440 ? 'amber' : 'violet';
      window.scrollTo(0, 0);
    }, width);
    await page.evaluate(() => document.fonts.ready);
    await page.mouse.move(0, 0);
    await composer.focus();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    assert.doesNotMatch(await page.locator('.mentor-page').innerText(), previousNames);
    await view('mentor-' + width);
    await picker.click();
    await dialog.getByRole('button', { name: 'Tavo AI Atlas' }).waitFor();
    assert.doesNotMatch(await dialog.innerText(), previousNames);
    for (const model of ['Flow', 'Atlas', 'Swift']) {
      assert.equal(await dialog.getByRole('button', { name: 'Tavo AI ' + model, exact: true }).count(), 1);
    }
    if (width === 390) await view('models');
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.getByRole('button', { name: 'Expert', exact: true }).click();
  await page.getByRole('button', { name: /Frontend prompt/ }).click();
  assert.match(await composer.inputValue(), /implementation prompt/);
  await composer.press('Shift+Enter');
  assert.ok((await composer.inputValue()).includes('\n'));
  await page.locator('.mentor-compose input[type=file]').setInputFiles({name: 'screen.png', mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64')});
  await page.getByRole('button', {name:'Remove screenshot'}).waitFor();
  await picker.click();
  assert.ok(await dialog.getByRole('button', { name: 'On-device Mentor' }).isDisabled());
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Remove screenshot' }).click();
  await composer.evaluate(input => {
    const canvas = document.createElement('canvas');
    const binary = atob(canvas.toDataURL().split(',')[1]);
    const file = new File([Uint8Array.from(binary, c => c.charCodeAt(0))], 'clipboard.png', {type: 'image/png'});
    const clipboardData = new DataTransfer();
    clipboardData.items.add(file);
    input.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
  });
  await page.getByText('clipboard.png', {exact: true}).waitFor();
  const stop = page.getByRole('button', { name: 'Stop response' });
  const partial = page.locator('.mentor-reply[aria-busy="true"]');
  await page.evaluate(() => Reflect.set(window, '__AUDIT_PENDING_MENTOR__', true));
  // A greeting with an attachment must still go to the selected model.
  await composer.fill('hello');
  await submit.click();
  await partial.waitFor({timeout: 5000});
  assert.equal(await composer.inputValue(), '');
  assert.equal(await page.locator('.mentor-attachment').count(), 0);
  await stop.click();
  await page.getByText('clipboard.png', {exact: true}).waitFor();
  assert.equal(await composer.inputValue(), 'hello');
  await page.getByRole('button', { name: 'Remove screenshot' }).click();
  await composer.fill(draft);
  await composer.press('Enter');
  assert.equal(await composer.inputValue(), '', 'Enter should clear the input before the answer arrives');
  await partial.getByText('Start with a route', {exact: true}).waitFor({timeout: 5000});
  assert.equal(await page.locator('.mentor-mine').count(), 1);
  await stop.click();
  await page.getByRole('status').filter({hasText: 'Stopped.'}).waitFor({timeout: 5000});
  assert.equal(await composer.inputValue(), draft);
  assert.equal(await page.locator('.mentor-mine').count(), 0);
  assert.equal(await partial.count(), 0);
  await page.evaluate(() => Reflect.set(window, '__AUDIT_PENDING_MENTOR__', false));
  await page.evaluate(() => Reflect.set(window, '__AUDIT_GEMINI_QUOTA__', true));
  await submit.click();
  await page.getByRole('alert').filter({ hasText: 'request limit' }).waitFor();
  assert.equal(await composer.inputValue(), draft);
  assert.equal(await page.getByText('private fixture error').count(), 0);
  const handoff = page.locator('.chat-handoff');
  await handoff.getByRole('button', { name: 'Copy with project context' }).waitFor();
  const handoffText = await handoff.getByLabel('Text to copy into another chat').inputValue();
  assert.ok(handoffText.includes('Studio North') && handoffText.includes(title));
  assert.deepEqual(await handoff.locator('a').evaluateAll(links => links.map(link => link.getAttribute('href'))),
    ['https://chatgpt.com/', 'https://gemini.google.com/app', 'https://claude.ai/new']);
  await page.evaluate(() => Reflect.set(window, '__AUDIT_GEMINI_QUOTA__', false));
  await picker.click();
  await dialog.getByRole('button', { name: 'Tavo AI Atlas' }).click();
  assert.equal(await composer.inputValue(), draft);
  await submit.click();
  await page.getByText(/Mentor fixture for Studio North/).waitFor();
  assert.equal(await composer.inputValue(), '');
  assert.equal(await handoff.count(), 0);
  assert.equal(workspaceRequests, 1);
  assert.equal(await page.getByText(/670 MB/).filter({ visible: true }).count(), 0);
  const codeCopy = page.getByRole('button', { name: 'Copy code', exact: true });
  await codeCopy.waitFor({timeout: 5000});
  await view('reply');
  await codeCopy.click();
  await codeCopy.getByText('Copied', { exact: true }).waitFor({timeout: 5000});
  assert.doesNotMatch(await page.locator('.mentor-log').innerText(), previousNames);
  assert.equal(await page.locator('.mentor-reply header').innerText(), 'Tavo AI Atlas');
  await page.goto(`${base}/?screen=ai_copilot&project=${projectId}`);
  await composer.fill('hello');
  await composer.press('Enter');
  await page.getByText('Tavo AI · Local greeting').waitFor({timeout: 2000});
  assert.equal(await composer.inputValue(), '');
  assert.equal(await page.locator('.mentor-mine').innerText(), 'hello');
  assert.equal(await page.locator('.mentor-answer').innerText(), 'Hi! What would you like to work on in ' + project.title + '?');
  assert.equal(await page.evaluate(() => Reflect.get(window, '__AUDIT_MENTOR_COUNT__') || 0), 0);
  assert.equal(await page.locator('.mentor-thinking').count(), 0);
  await view('greeting');
  await page.evaluate(() => Reflect.set(window, '__AUDIT_PENDING_MENTOR__', true));
  const followup = 'Hello, how do I protect my drafts?';
  await composer.fill(followup);
  await submit.click();
  await partial.waitFor({timeout: 5000});
  assert.equal(await page.evaluate(() => Reflect.get(window, '__AUDIT_HISTORY_SIZE__')), 0);
  assert.equal(await composer.inputValue(), '');
  await composer.fill('Explain the tests');
  await stop.click();
  await page.getByRole('button', { name: 'Insert previous draft' }).waitFor({timeout: 5000});
  assert.equal(await composer.inputValue(), 'Explain the tests');
  await page.getByRole('button', { name: 'Insert previous draft' }).click();
  assert.equal(await composer.inputValue(), followup + '\nExplain the tests');
  await submit.click();
  await partial.waitFor({timeout: 5000});
  assert.equal(await composer.inputValue(), '');
  // Even a new draft identical to the sent message must survive completion.
  await composer.fill(followup + '\nExplain the tests');
  await page.evaluate(() => Reflect.get(window, '__AUDIT_COMPLETE_REPLY__')());
  await page.getByText('Start with a route guard.', {exact: true}).waitFor({timeout: 5000});
  assert.equal(await composer.inputValue(), followup + '\nExplain the tests');
  assert.equal(await partial.count(), 0);
  assert.equal(await page.locator('.mentor-mine').count(), 2);
  await composer.fill(draft);
  await picker.click();
  await dialog.getByRole('button', { name: 'Linked model', exact: true }).click();
  await page.getByText(/Linked models are offline/).waitFor();
  const beforeLocal = workspaceRequests;
  await picker.click();
  await dialog.getByRole('button', { name: 'On-device Mentor', exact: true }).click();
  await page.locator('.mentor-device').filter({ hasText: '670 MB' }).waitFor();
  const send = page.getByRole('button', { name: 'Send message' });
  assert.ok(await send.isEnabled());
  assert.equal(await page.getByRole('button', { name: 'Attach screenshot' }).count(), 0);
  // Block model startup to check draft recovery without downloading weights in CI.
  await page.evaluate(() => { window.Worker = class { constructor() { throw new Error('Blocked'); } } as unknown as typeof Worker; });
  await send.click();
  await page.getByText(/The model could not finish/).waitFor();
  assert.equal(await composer.inputValue(), draft);
  assert.equal(workspaceRequests, beforeLocal);
  await page.goto(`${base}/?screen=models`);
  await page.getByText('This site needs a workspace server connection for automated builds and linked models.').waitFor();
  assert.equal(await page.getByLabel('Provider API key').count(), 0);
  console.log('Studio North browser fixtures passed: complete build flow, saved prompts, exports, and the manual build path on Firebase Hosting without an API.');
}
