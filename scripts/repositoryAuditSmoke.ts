import assert from 'node:assert/strict';
import { RepositoryScanError, scanPublicGitHubRepository } from '../src/services/repositoryAuditClient';

const repositoryUrl = 'https://github.com/example/repository';
const tree = [{ path: 'package.json', type: 'blob', size: 50 },
  ...Array.from({ length: 12 }, (_, index) => ({ path: `src/file-${index}.ts`, type: 'blob', size: 40 }))];
const originalFetch = globalThis.fetch;
let fileStatus = 429;
let inFlight = 0;
let maximumInFlight = 0;
let returnedEntries: unknown = tree;
globalThis.fetch = async (input, init) => {
  const { pathname } = new URL(String(input));
  assert.ok(init?.signal, 'Every GitHub request should have a deadline.');
  init.signal.throwIfAborted();
  if (pathname.endsWith('/git/trees/main')) return Response.json({ tree: returnedEntries, truncated: false });
  if (pathname.includes('/contents/')) {
    if (pathname.endsWith('/package.json') && fileStatus !== 200) return Response.json({}, { status: fileStatus });
    inFlight++;
    maximumInFlight = Math.max(maximumInFlight, inFlight);
    await new Promise(resolve => setTimeout(resolve, 1));
    inFlight--;
    return new Response(pathname.endsWith('/package.json') ? JSON.stringify({ dependencies: { fixture: '1.0.0' } }) : '');
  }
  return Response.json({ private: false, default_branch: 'main', html_url: repositoryUrl });
};

try {
  await assert.rejects(scanPublicGitHubRepository(repositoryUrl), { message: /rate limit interrupted the scan/ });
  fileStatus = 404;
  await assert.rejects(scanPublicGitHubRepository(repositoryUrl), { message: /could not return all the selected files/ });
  await new Promise(resolve => setTimeout(resolve, 5));

  fileStatus = 200;
  maximumInFlight = 0;
  const report = await scanPublicGitHubRepository(repositoryUrl);
  assert.equal(report.signals.dependencyCount, 1);
  assert.match(report.limitations[0], /read 13 selected/);
  assert.ok(maximumInFlight > 1 && maximumInFlight <= 6);

  returnedEntries = [...tree, ...Array.from({ length: 5000 }, (_, index) => ({ path: `docs/${index}.md`, type: 'blob' }))];
  const limited = await scanPublicGitHubRepository(repositoryUrl);
  assert.equal(limited.repository.fileCount, 5000);
  assert.equal(limited.repository.truncated, true);
  assert.match(limited.limitations[1], /file tree was incomplete/);

  returnedEntries = undefined;
  await assert.rejects(scanPublicGitHubRepository(repositoryUrl), RepositoryScanError);
  const canceled = new AbortController();
  canceled.abort();
  await assert.rejects(scanPublicGitHubRepository(repositoryUrl, canceled.signal), { name: 'AbortError' });
} finally {
  globalThis.fetch = originalFetch;
}
console.log('Repository scanner detects failed and truncated reads and bounds cancellable GitHub requests.');
