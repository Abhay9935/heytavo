import { apiCors } from "./cors";
import { securityHeaders } from "../security/headers.mjs";
import {handlePracticeIntegration} from "./integrations/handler";
import {handleCodeExecutionRequest} from './codeExecutionHandler';
import 'dotenv/config';
import express from 'express';
import compression from 'compression';
import path from 'path';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { handleGenerateBlueprintRequest } from './apiHandler';
import { handleProjectAssistantRequest } from './assistantHandler';
import { handleRepositoryAuditRequest } from './repositoryAuditHandler';
import { handleAchievementSyncRequest, handleProjectNotificationRequest } from './notificationHandlers';
import { handleInternalDigest, handleInternalProductUpdate, handleInternalSystemAnnouncement } from './adminNotificationHandlers';

const app = express();
app.disable('x-powered-by');
app.use(compression());
app.use('/api', (_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
app.use((_req, res, next) => {
  res.locals.cspNonce = randomBytes(18).toString('base64');
  const sandbox = _req.path.startsWith('/sandbox/');
  const headers = securityHeaders({
    nonce: res.locals.cspNonce, sandbox,
    authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN || undefined,
    executionUrl: process.env.VITE_CODE_EXECUTION_URL || '',
  });
  for (const [key, value] of Object.entries(headers)) res.setHeader(key, value);
  next();
});
const PORT = process.env.PORT || 3001;
app.use('/api', apiCors());

// API handlers parse and size-limit their own bodies so authentication and payload limits
// behave identically in local Vite and production Express environments.

app.all('/api/integrations/*', (req,res) => { void handlePracticeIntegration(req,res); });

app.all('/api/code-execution', (req,res) => { void handleCodeExecutionRequest(req,res); });

// Secure API endpoint for Mentor AI-powered blueprint generation
app.post('/api/generate-blueprint', (req, res) => {
  handleGenerateBlueprintRequest(req, res);
});

app.post('/api/project-assistant', (req, res) => {
  handleProjectAssistantRequest(req, res);
});

app.post('/api/repository-audit', (req, res) => {
  handleRepositoryAuditRequest(req, res);
});

app.post('/api/notifications/project-created', (req, res) => {
  handleProjectNotificationRequest(req, res);
});
app.post('/api/notifications/sync-achievements', (req, res) => {
  handleAchievementSyncRequest(req, res);
});

// Trusted operational endpoints. Cloud Run should receive these secrets from
// Google Secret Manager; no browser/client route can publish system notices.
app.post('/api/internal/product-updates', (req, res) => {
  handleInternalProductUpdate(req, res);
});
app.post('/api/internal/system-announcement', (req, res) => {
  handleInternalSystemAnnouncement(req, res);
});
app.post('/api/internal/notification-digest', (req, res) => {
  handleInternalDigest(req, res);
});

app.all(['/api/generate-blueprint', '/api/project-assistant', '/api/repository-audit', '/api/notifications/project-created', '/api/notifications/sync-achievements', '/api/internal/product-updates', '/api/internal/system-announcement', '/api/internal/notification-digest'], (_req, res) => {
  res.setHeader('Allow', 'POST');
  res.setHeader('Cache-Control', 'no-store');
  res.status(405).json({ success: false, error: 'Method Not Allowed. Use POST.' });
});
app.use('/api', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.status(404).json({ success: false, error: 'API endpoint not found.' });
});

// Serve frontend build if dist exists
const distPath = path.resolve(process.cwd(), 'dist');
app.use('/assets', express.static(path.join(distPath, 'assets'), { maxAge: '1y', immutable: true }), (_req, res) => {
  res.status(404).type('text/plain').send('Asset not found. Reload the application to request the current build.');
});
app.use(express.static(distPath, { maxAge: 0, index: false }));

app.get('*', async (_req, res, next) => {
  try {
    const html = await readFile(path.join(distPath, 'index.html'), 'utf8');
    res.setHeader('Cache-Control', 'no-store');
    res.type('html').send(html.replace('</head>', `<meta name="devmentor-csp-nonce" content="${res.locals.cspNonce}"></head>`));
  } catch (error) { next(error); }
});

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[HTTP] Request failed:', error instanceof Error ? error.name : 'Unknown error');
  if (!res.headersSent) res.status(500).json({ success: false, error: 'The service is temporarily unavailable.' });
});

const isManagedRuntime = Boolean(
  process.env.K_SERVICE ||
  process.env.FUNCTION_TARGET ||
  process.env.FIREBASE_CONFIG ||
  process.env.GAE_SERVICE
);

// Local/standalone Node runs need an HTTP listener. Firebase Functions/Cloud Run
// provide the listener themselves, so calling app.listen() there would break deploys.
if (process.env.NODE_ENV !== 'test' && !isManagedRuntime) {
  app.listen(PORT, () => {
    console.log(`[DevMentor Backend] Secure Mentor AI server listening on port ${PORT}`);
  });
}

export default app;
