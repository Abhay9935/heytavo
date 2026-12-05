import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { currentProductionSite, publishedSite } from './productionSite.mjs';

// Retained filename for compatibility with earlier workspace changes. Publishing
// is exclusively performed by the repository's GitHub Actions main workflow.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = publishedSite(process.env.HEY_TAVO_PUBLIC_SITE_URL || currentProductionSite)?.href;
if (!site) throw new Error('A production site URL is required.');
async function prepare() {
  const workflow = await readFile(path.join(root, '.github/workflows/firebase-hosting-merge.yml'), 'utf8');
  const config = JSON.parse(await readFile(path.join(root, 'firebase.json'), 'utf8'));
  assert.equal(config.hosting.public, 'dist');
  assert.ok(config.hosting.rewrites.some(rule => rule.source === '**' && rule.destination === '/index.html'), 'Preserve the Firebase Hosting SPA rewrite.');
  for (const expected of ['push:', '- main', 'npm run lint', 'npm run test', 'npm run build:client', 'channelId: live', 'projectId: devblueprint-ai-abk-1022']) {
    assert.ok(workflow.includes(expected), `The main deployment workflow must include ${expected}.`);
  }
  if (process.argv.includes('--verify')) {
    for (const script of ['lint', 'test', 'build:client']) {
      const result = spawnSync('npm', ['run', script], { cwd: root, stdio: 'inherit', env: process.env });
      if (result.status !== 0) throw new Error(`npm run ${script} failed; do not publish.`);
    }
  }
  const commit = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' });
  if (commit.status !== 0) throw new Error('Cannot identify the source commit.');
  const output = path.join(root, '.debug', 'firebase-release');
  await mkdir(output, { recursive: true });
  await writeFile(path.join(output, 'release-plan.json'), JSON.stringify({
    site, workflow: '.github/workflows/firebase-hosting-merge.yml', inspectedCommit: commit.stdout.trim(),
    publishing: 'Commit verified changes and push to origin/main. A pull request must reach main before the permanent site updates.',
    verification: 'Check the matching GitHub Actions deployment run and the permanent URL after publishing.',
    directCloudDeployment: false,
  }, null, 2) + '\n');
  console.log(`GitHub Actions publishing configuration checked. Push verified changes to main to update ${site}. No deployment was performed by this command.`);
}
prepare().catch(error => { console.error(error.message); process.exitCode = 1; });
