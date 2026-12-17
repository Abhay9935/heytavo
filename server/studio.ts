// Explicit local-only entry point. Never mounted by the public workspace API.
import express from 'express';
import { randomBytes, createHash } from 'node:crypto';
import { join } from 'node:path';
import { checkpoint } from './studioOperations';
import { workspaceRunnerBlocker } from './workspaceSandbox';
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

app.post('/api/staging/:id/:action', async (req, res, next) => {
  const cancel = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) cancel.abort();
  });
  try {
    const result = await checkpoint(res.locals.directory, req.params.action, req.body, cancel.signal);
    res.status(result.status).json(result.data);
  } catch (error) {
    next(error);
  }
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
