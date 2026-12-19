import { readFile, writeFile } from 'node:fs/promises';
import { bundle, entries } from '../src/studio/build';

// Only repository-reviewed source belongs on the application origin.
const files = await Promise.all(
  entries.map(async (name) => ({
    name,
    language: name.split('.')[1],
    content: await readFile('examples/brew/' + name, 'utf8'),
  })),
);
await writeFile('dist/studio-demo.html', bundle(files));
