import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const { hosting } = JSON.parse(await readFile('firebase.json', 'utf8'));
assert.equal(hosting.public, 'dist');
assert.ok(hosting.rewrites.some(({ source, destination }) => source === '**' && destination === '/index.html'));

await mkdir('.debug', { recursive: true });
const staging = await mkdtemp(join('.debug', 'tavoworkbench-hosting-'));
await cp(hosting.public, join(staging, hosting.public), { recursive: true });
await writeFile(join(staging, 'firebase.json'), JSON.stringify({
  hosting: { ...hosting, site: 'tavoworkbench' },
}, null, 2) + '\n');
console.log(staging);
