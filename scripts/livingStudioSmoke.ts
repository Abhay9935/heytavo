import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { changedFiles, checkpoint, forecast, parseVersions } from '../src/studio/living/model';
import { compose, generate, parseVariants } from '../src/studio/living/composition';
import { inboxLinks, isTarget, parseSteps, trace, type Target } from '../src/studio/living/trace';

const control: Target = {
  tag: 'button',
  id: 'save',
  label: 'Save',
  form: '',
  ordinal: 1,
  classes: ['submit'],
  action: 'click',
};
const controls: Target[] = [{ ...control, action: 'fill' }, control];
assert(isTarget(control));
assert(!isTarget({ ...control, tag: 'invalid()' }));
assert(!isTarget({ ...control, classes: [{}] }));
assert.deepEqual(
  parseSteps('[0,1,1]', controls).map((s) => s.index),
  [0, 1, 1],
);
for (const bad of ['null', '[0]', '[0,2]', '[1.5]', '["1"]', '[-1,1]', '[1,1,1,1,1,1,1,1,1]', 'other']) {
  assert.throws(() => parseSteps(bad, controls));
}
const file = (name: string, content: string) => ({ name, language: name.split('.').pop()!, content });
const files = [
  file('index.html', '<button id="save-more"></button>\n<button id="save">Save</button>'),
  file('styles.css', '.submit-more {color: black}\n.submit {color: red}'),
  file(
    'script.js',
    "const other = document.querySelector('#save-more');\ndocument.querySelector('#save').onclick = submit;",
  ),
  file('flow.test.js', "verify('/api/items')"),
];
assert.deepEqual(
  trace(files, control, ['POST /api/items']).map((h) => h.line),
  [2, 2, 2, 1],
);
const starter = ['app.js', 'records.mjs', 'schema.sql', 'records.test.mjs'].map((name) =>
  file(name, readFileSync(new URL('../src/studio/records/' + name, import.meta.url), 'utf8')),
);
for (const form of ['submit', 'login', 'reviewer', 'decide', 'logout', 'requests']) {
  const links = inboxLinks({ ...control, form }, starter);
  assert.equal(links.length, 4, form);
  assert(links.every((l) => l.line > 0 && l.snippet.length > 0));
}
const versions = [0, 1, 2].map((i) => generate('<test>', 'Vote', i));
assert.deepEqual(parseVariants(JSON.stringify(versions)), versions);
assert(versions.every((v) => v[0].includes('&lt;test&gt;')));
for (const bad of [
  [],
  [versions[0], versions[0], versions[1]],
  [versions[1], versions[2], ['<script></script>', 'a', 'b']],
]) {
  assert.throws(() => parseVariants(JSON.stringify(bad)));
}
const combined = compose(files, versions, [0, 1, 2], true);
assert(
  combined
    .slice(0, 3)
    .every((f, i) => f.content.startsWith(files[i].content) && f.content.endsWith(versions[i][i])),
);
assert.equal(combined[3], files[3]);
assert.deepEqual(changedFiles(files, combined), ['index.html', 'styles.css', 'script.js']);
const initial = checkpoint([], files, files, 'Manual');
assert.equal(initial.length, 1);
assert.equal(checkpoint(initial, files, combined, 'Add').length, 2);
let history = checkpoint([], files, combined, 'Feature');
assert.deepEqual(history[1].files, files);
assert.deepEqual(parseVersions(JSON.stringify(history)), history);
assert.deepEqual(parseVersions('[null,{}]'), []);
assert.deepEqual(parseVersions('bad'), []);
for (let i = 0; i < 30; i++) history = checkpoint(history, combined, combined, 'Checkpoint');
assert.equal(history.length, 20);
const large = [file('index.html', 'x'.repeat(450000))];
assert.equal(
  checkpoint(checkpoint(history, combined, large, 'Large'), large, files, 'Small').length >= 2,
  true,
);
const params = {
  users: 10000,
  visits: 2,
  actions: 5,
  hours: 10,
  peak: 5,
  latency: 250,
  price: 1,
  transfer: 20,
  perGB: 0.1,
  queries: 2,
  queryMs: 40,
  connections: 10,
};
const estimate = forecast(params, 1000)!;
assert.equal(estimate.calls, 100000);
assert(estimate.utilization < 1);
assert(forecast({ ...params, queryMs: 500 }, 1000)!.utilization > 1);
assert.equal(estimate.gb, 60.6);
assert.equal(estimate.concurrent, estimate.peak / 4);
assert(Math.abs(estimate.cost - 9.06) < 0.00001);
for (const overrides of [
  { connections: 0 },
  { connections: 1.1 },
  { hours: 0 },
  { peak: 0.2 },
  { hours: 25 },
  { visits: NaN },
  { users: -1 },
  { price: Infinity },
])
  assert.equal(forecast({ ...params, ...overrides }, 1000), null);
console.log('Studio simulation validation, code links, variants, history and cost projections passed.');
