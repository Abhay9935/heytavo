import { simulateInbox } from './inboxSimulation';
import { randomUUID } from 'node:crypto';
import { readFileSync, existsSync, mkdirSync, readdirSync, writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { validFiles } from '../src/studio/files';
import { checkWorkspaceChanges, workspaceRunnerBlocker } from './workspaceSandbox';
import { openStore } from '../src/studio/records/records.mjs';

const ok = <T extends object>(data: T) => ({ status: 200, data });
const fail = (status: number, error: string) => ({ status, data: { error } });
let running = false;
let nextSimulation = 0;
export async function checkpoint(
  directory: string,
  action: string,
  body: Record<string, unknown>,
  signal: AbortSignal,
) {
  const { files, version } = body || {};
  const dir = join(directory, 'checkpoints');
  if (action === 'simulate') {
    // Bound the cost of credential hashing even on private staging.
    if (Date.now() < nextSimulation) return fail(429, 'Wait a second before replaying the inbox scenario.');
    nextSimulation = Date.now() + 1000;
    return ok(simulateInbox());
  }
  if (action === 'test') {
    if (!validFiles(files)) {
      return fail(400, 'Use up to 60 relative paths and 500 KB of source.');
    }
    if (running) {
      return fail(429, 'Another check is running. Retry when it finishes.');
    }
    running = true;
    const start = Date.now();
    try {
      const blocker = await workspaceRunnerBlocker();
      if (blocker) {
        return fail(503, blocker);
      }
      const checks = files
        .filter((file) => /\.(?:[cm]?js|[cm]?ts)$/.test(file.name))
        .map((file) => 'node --check ' + JSON.stringify('./' + file.name));
      const tests = files
        .filter((file) => /\.test\.[cm]?js$/.test(file.name))
        .map((file) => JSON.stringify('./' + file.name));
      if (!checks.length) {
        return ok({ message: 'Untested. Add a JavaScript or TypeScript file.' });
      }
      if (tests.length) checks.push('node --test ' + tests.join(' '));
      const result = await checkWorkspaceChanges(
        gzipSync(Buffer.alloc(1024)),
        files.map((f) => ({ path: f.name, content: f.content })),
        checks.join(' && '),
        signal,
      );
      return ok({
        message: [
          result.status.toUpperCase() + ' · ' + (Date.now() - start) + ' ms',
          tests.length ? 'Syntax and Node tests' : 'Syntax only. No .test.mjs files found.',
          result.output,
        ].join('\n'),
      });
    } finally {
      running = false;
    }
  }
  mkdirSync(dir, { recursive: true });
  const list = () =>
    readdirSync(dir)
      .filter((x) => /^\d{13}$/.test(x))
      .sort()
      .reverse();
  if (action === 'save') {
    if (!validFiles(files)) return fail(400, 'Invalid files.');
    if (list().length >= 50) {
      return fail(409, 'Checkpoint limit reached. Export your files before continuing.');
    }
    const target = join(dir, String(Date.now()));
    mkdirSync(target);
    for (const file of files) {
      const dest = join(target, 'source', file.name);
      mkdirSync(join(dest, '..'), { recursive: true });
      writeFileSync(dest, file.content, { flag: 'wx' });
    }
    writeFileSync(
      join(target, 'manifest.json'),
      JSON.stringify(
        files.map(({ name, language }: { name: string; language: string }) => ({ name, language })),
      ),
    );
  } else if (action === 'restore' && typeof version === 'string' && list().includes(version)) {
    const target = join(dir, version);
    const manifest = JSON.parse(readFileSync(join(target, 'manifest.json'), 'utf8'));
    const restored = manifest.map((f: { name: string; language: string }) => ({
      ...f,
      content: readFileSync(join(target, 'source', f.name), 'utf8'),
    }));
    if (!validFiles(restored)) {
      return fail(409, 'Invalid checkpoint. Kept current files.');
    }
    return ok({ files: restored, message: 'Restored checkpoint.' });
  } else if (action !== 'list') {
    return fail(404, 'Unknown checkpoint or action.');
  }
  const versions = list();
  return ok({
    versions,
    message: action === 'save' ? 'Checkpoint saved.' : versions.length + ' checkpoints for this project.',
  });
}
type Config = { title: string; heading: string; label: string };
const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const valid = (id: unknown) => typeof id === 'string' && /^[a-f0-9-]{36}$/.test(id);

export function previewDatabase(directory: string, apps: string) {
  const pointer = join(directory, 'preview');
  if (!existsSync(pointer)) return;
  const id = read(pointer);
  if (!valid(id) || !existsSync(join(apps, id, 'history.json'))) return;
  return join(apps, id, 'data.sqlite');
}

export function dataPreview(directory: string, apps: string, body: Record<string, any>) {
  const pointer = join(directory, 'preview');
  const { operation, config, login, password } = body;
  const id = existsSync(pointer) ? read(pointer) : randomUUID();
  if (!valid(id)) throw Error('Invalid preview');
  const dir = join(apps, id);
  const file = join(dir, 'data.sqlite');
  const history = join(dir, 'history.json');
  let versions: Config[] = existsSync(history) ? read(history) : [];
  if (operation !== 'status' && body.version !== versions.length) {
    return fail(409, 'The preview changed. Reconnect staging before continuing.');
  }
  if (operation === 'create' || operation === 'update') {
    if (versions.length >= 100) return fail(409, 'Preview history is full. Roll back before updating.');
    if ((operation === 'create') !== !versions.length) {
      return fail(409, 'Refresh project status before applying.');
    }
    if (
      ![config?.title, config?.heading, config?.label].every(
        (v) => typeof v === 'string' && v.trim() && v.length <= 120,
      )
    ) {
      return fail(400, 'Enter a title, heading and field label of up to 120 characters each.');
    }
    if (!versions.length) {
      if (
        typeof login !== 'string' ||
        !/^[a-z][a-z0-9_-]{2,29}$/i.test(login) ||
        typeof password !== 'string' ||
        password.length < 12 ||
        password.length > 128
      ) {
        return fail(400, 'Check your manager username and password.');
      }
      mkdirSync(directory, { recursive: true });
      mkdirSync(dir, { recursive: true });
      openStore(file, { login, password }).db.close();
      writeFileSync(pointer, JSON.stringify(id), { flag: 'wx' });
    }
    versions = [...versions, { title: config.title, heading: config.heading, label: config.label }];
  } else if (operation === 'rollback' && versions.length > 1) versions = versions.slice(0, -1);
  else if (operation !== 'status') {
    return fail(409, 'No previous revision.');
  }
  if (operation !== 'status') {
    writeFileSync(history + '.tmp', JSON.stringify(versions));
    renameSync(history + '.tmp', history);
  }
  return ok({
    path: versions.length ? '/preview/' + id + '/' : '',
    config: versions.at(-1),
    version: versions.length,
  });
}
