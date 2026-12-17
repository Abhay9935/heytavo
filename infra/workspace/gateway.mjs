import { createServer } from 'node:http';
import { handleWorkspaceRequest } from '../../server/workspaceHandler';
import { handlePracticeIntegration } from '../../server/integrations/handler';
import { workspaceRunnerBlocker } from '../../server/workspaceSandbox';

process.umask(0o077);
const origins = (process.env.WORKSPACE_ALLOWED_ORIGINS || '').split(',');
if (!process.env.FIREBASE_PROJECT_ID || Buffer.from(process.env.WORKSPACE_MODEL_ENCRYPTION_KEY || '', 'base64').length !== 32 ||
    !origins.every(origin => new URL(origin).origin === origin && origin.startsWith('https://')) ||
    process.env.FIREBASE_AUTH_EMULATOR_HOST || process.env.FIRESTORE_EMULATOR_HOST) {
  throw Error('Check the workspace project, origins and encryption secret before serving traffic.');
}

const mentorOnly = process.env.WORKSPACE_MENTOR_ONLY === 'true';
let active = 0;
let builds = 0;
createServer({ maxHeaderSize: 16384, requestTimeout: 30_000, headersTimeout: 15_000 }, async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const reply = (status, body) => {
    if (!res.headersSent) res.writeHead(status, { 'Content-Type': 'application/json' });
    if (!res.writableEnded) res.end(JSON.stringify(body));
  };
  const path = req.url.split('?')[0];
  const build = req.method === 'POST' && /^\/api\/workspace\/runs(?:\/[^/]+\/retry)?\/?$/.test(path);
  if (req.headers.origin && !origins.includes(req.headers.origin)) return reply(403, { error: 'Origin denied.' });
  if (Number(req.headers['content-length']) > 3_700_000) return reply(413, { error: 'Request too large.' });
  if (active >= 24 || (build && builds >= 2)) return reply(429, { error: 'Workspace busy. Retry shortly.' });
  active++;
  if (build) builds++;
  try {
    if (path === '/health' && req.method === 'GET') return reply(200, { service: 'HeyTavo workspace' });
    if (mentorOnly && path !== '/api/workspace/health' && path !== '/api/workspace/mentor' && !/^\/api\/workspace\/models(?:\/[a-zA-Z0-9_-]+)?\/?$/.test(path)) {
      return reply(404, { error: 'Only linked models and project Mentor are enabled.' });
    }
    if (path === '/api/integrations/github/callback') return await handlePracticeIntegration(req, res);
    if (path.startsWith('/api/workspace/')) return await handleWorkspaceRequest(req, res);
    return reply(404, { error: 'Unknown route.' });
  } catch {
    reply(500, { error: 'Workspace request failed.' });
  } finally {
    active--;
    if (build) builds--;
  }
}).listen(Number(process.env.PORT || 3001), process.env.BIND_HOST || '127.0.0.1', async () => {
  if (mentorOnly) return;
  console.log(await workspaceRunnerBlocker() || 'Isolated workspace runner ready.');
});
