import assert from 'node:assert/strict';
import { bundle, check, proposal, unpack, read, preview, sensitive } from '../src/studio/build';
import { github } from '../src/studio/publish';
const files = proposal(
  JSON.stringify({
    'index.html': '<h1 id="hello">Héllo 🐳</h1>',
    'styles.css': 'h1 {color: green}',
    'script.js': 'document.querySelector("#hello").title="Hi";',
  }),
  [{ name: 'private.txt', content: 'excluded material', language: 'text' }],
);
const site = bundle(files);
assert.ok(!site.includes('excluded material'));
assert.equal(bundle(unpack(site)), site);
assert.deepEqual(check(files), []);
assert.throws(() => unpack(site + 'extra'));
assert.throws(() => proposal('{"../config":"no"}', files));
assert.throws(() => proposal('{"script.js":42}', files));
assert.throws(() => bundle(proposal('{"index.html":""}', [])));
assert.throws(() => bundle(proposal('{"index.html":"<p>Missing ID</p>"}', files)));
assert.ok(sensitive('password="sample_value"'));
assert.ok(preview(files, '', '123', false).includes("default-src 'none'"));
assert.throws(() => github('../owner/repo', 'dummy'));
const original = globalThis.fetch;
let docs: string | undefined;
let content: string | undefined;
let active = false;
let writes = 0;
globalThis.fetch = async (input, init) => {
  const path = String(input).replace('https://api.github.com/repos/test/demo', '');
  assert.equal(init?.redirect, 'error');
  assert.equal(init?.credentials, 'omit');
  const missing = () => new Response(null, { status: 404 });
  if (!path) return Response.json({ default_branch: 'main', private: false });
  if (path === '/pages') {
    if (init?.method === 'POST') {
      assert.deepEqual(JSON.parse(String(init.body)).source, { branch: 'main', path: '/docs' });
      active = true;
    }
    return active
      ? Response.json({
          html_url: 'https://test.github.io/demo/',
          source: { branch: 'main', path: '/docs' },
          status: 'built',
        })
      : missing();
  }
  if (path === '/contents/docs?ref=main')
    return docs ? Response.json([{ name: 'index.html', sha: docs }]) : missing();
  if (path === '/contents/docs/index.html?ref=main') return Response.json({ sha: docs, content });
  assert.equal(path, '/contents/docs/index.html');
  assert.equal(init?.method, 'PUT');
  const body = JSON.parse(String(init.body));
  assert.equal(body.sha, docs);
  docs = String(++writes);
  content = body.content;
  return Response.json({ content: { sha: docs } });
};
try {
  const api = github('test/demo', 'dummy');
  assert.deepEqual(await api.publish(site), { enabled: true, sha: '1' });
  assert.equal((await api.status()).url, 'https://test.github.io/demo/');
  assert.equal(read((await api.pull()).files, 'index.html'), read(files, 'index.html'));
  await assert.rejects(api.publish(site), /Remote changes/);
  await api.publish(site, '1');
  await assert.rejects(api.publish(site, '1'), /Remote changes/);
  assert.equal(writes, 2);
} finally {
  globalThis.fetch = original;
}
console.log('Studio build, isolated preview policy, GitHub publication and conflict checks passed.');
const fenced = '```json\n' + JSON.stringify({ 'index.html': '<main>Demo</main>' }) + '\n```';
assert.equal(
  read(proposal('Here is the site.\n' + fenced + '\nCheck the preview.', []), 'index.html'),
  '<main>Demo</main>',
);
assert.throws(() => proposal(fenced + '\n' + fenced, []));
assert.throws(() => proposal(fenced.slice(0, -3), []));
