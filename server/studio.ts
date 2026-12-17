// Explicit local-only entry point. Never mounted by the public workspace API.
import express from 'express';
import { randomBytes, createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { validFiles } from '../src/studio/files';
import { checkWorkspaceChanges, workspaceRunnerBlocker } from './workspaceSandbox';
import { mountDataStudio } from './studioData';

process.umask(0o077);
const app = express();
const port = Number(process.env.STUDIO_PORT || 3417);
const host = '127.0.0.1:' + port;
const root = join(process.cwd(), '.debug', 'studio', String(port));
process.env.WORKSPACE_SANDBOX_IMAGE ||= 'node:24-bookworm-slim';
app.disable('x-powered-by');
app.use((req, res, next) => {
  if (req.headers.host !== host || (req.headers.origin && req.headers.origin !== 'http://' + host)) {
    res.sendStatus(403);
    return;
  }
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});
app.get('/api/workspace/health', async (_req, res) => {
  res.json({
    service: 'heytavo-workspace',
    runnerConfigured: !(await workspaceRunnerBlocker()),
    staging: true,
  });
});
app.use(
  '/api/staging',
  (req, res, next) => {
    if (
      req.headers['x-heytavo'] !== 'studio' ||
      (req.method !== 'GET' && req.headers.origin !== 'http://' + host)
    ) {
      res.status(403).json({ error: 'Open HeyTavo on this staging host.' });
      return;
    }
    let session = req.headers.cookie?.match(/(?:^|; *)studio=([a-f0-9]{64})(?:;|$)/)?.[1];
    if (!session) {
      session = randomBytes(32).toString('hex');
      res.cookie('studio', session, {
        httpOnly: true,
        sameSite: 'strict',
        path: '/api/staging',
        maxAge: 30 * 86400000,
      });
    }
    res.locals.owner = createHash('sha256').update(session).digest('hex');
    next();
  },
  express.json({ limit: '2mb' }),
);
app.get('/api/staging/status', (_req, res) => {
  res.json({ studio: true });
});
app.param('id', (_req, res, next, id) => {
  if (!/^proj_[a-f0-9-]{36}$/i.test(id)) {
    res.status(400).json({ error: 'Invalid project.' });
    return;
  }
  res.locals.directory = join(root, res.locals.owner, id);
  next();
});
mountDataStudio(app);

let running = false;
app.post('/api/staging/:id/:action', async (req, res) => {
  const { action } = req.params;
  const { files, version } = req.body || {};
  const dir = join(res.locals.directory, 'checkpoints');
  if (action === 'test' || action === 'save') {
    if (!validFiles(files)) {
      res.status(400).json({ error: 'Use up to 60 relative paths and 500 KB of source.' });
      return;
    }
    if (action === 'test') {
      if (running) {
        res.status(429).json({ error: 'Another check is running. Retry when it finishes.' });
        return;
      }
      running = true;
      const start = Date.now();
      const cancel = new AbortController();
      res.on('close', () => {
        if (!res.writableEnded) cancel.abort();
      });
      try {
        const blocker = await workspaceRunnerBlocker();
        if (blocker) {
          res.status(503).json({ error: blocker });
          return;
        }
        const checks = files
          .filter((file) => /\.(?:[cm]?js|[cm]?ts)$/.test(file.name))
          .map((file) => 'node --check ' + JSON.stringify('./' + file.name));
        const tests = files
          .filter((file) => /\.test\.[cm]?js$/.test(file.name))
          .map((file) => JSON.stringify('./' + file.name));
        if (!checks.length) {
          res.json({ message: 'Untested. Add a JavaScript or TypeScript file.' });
          return;
        }
        if (tests.length) checks.push('node --test ' + tests.join(' '));
        const result = await checkWorkspaceChanges(
          gzipSync(Buffer.alloc(1024)),
          files.map((f) => ({ path: f.name, content: f.content })),
          checks.join(' && '),
          cancel.signal,
        );
        res.json({
          message: [
            result.status.toUpperCase() + ' · ' + (Date.now() - start) + ' ms',
            tests.length ? 'Syntax and Node tests' : 'Syntax only. No .test.mjs files found.',
            result.output,
          ].join('\n'),
        });
      } finally {
        running = false;
      }
      return;
    }
  }
  mkdirSync(dir, { recursive: true });
  const list = () =>
    readdirSync(dir)
      .filter((x) => /^\d{13}$/.test(x))
      .sort()
      .reverse();
  if (action === 'save') {
    if (list().length >= 50) {
      res.status(409).json({ error: 'Checkpoint limit reached. Export your files before continuing.' });
      return;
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
  } else if (action === 'restore' && list().includes(version)) {
    const target = join(dir, version);
    const manifest = JSON.parse(readFileSync(join(target, 'manifest.json'), 'utf8'));
    const restored = manifest.map((f: { name: string; language: string }) => ({
      ...f,
      content: readFileSync(join(target, 'source', f.name), 'utf8'),
    }));
    if (!validFiles(restored)) {
      res.status(409).json({ error: 'Invalid checkpoint. Kept current files.' });
      return;
    }
    res.json({ files: restored, message: 'Restored checkpoint.' });
    return;
  } else if (action !== 'list') {
    res.status(404).json({ error: 'Unknown checkpoint or action.' });
    return;
  }
  const versions = list();
  res.json({
    versions,
    message:
      action === 'save'
        ? 'Checkpoint saved.'
        : versions.length + ' checkpoints for this browser and project.',
  });
});
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Unavailable on local staging.' });
});
app.use(express.static('dist'));
app.use(((err, _req, res, _next) => {
  console.warn('Staging operation failed', err.code || 'unknown');
  res.status(500).json({ error: 'Staging operation failed. Check available storage and try again.' });
}) as express.ErrorRequestHandler);
app.listen(port, '127.0.0.1', () =>
  console.log('HeyTavo private staging http://' + host + '/?screen=landing'),
);
