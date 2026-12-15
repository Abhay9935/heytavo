import 'dotenv/config';
import {handlePracticeIntegration} from "./integrations/handler";
import {handleCodeExecutionRequest} from './codeExecutionHandler';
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
import { handleWorkspaceRequest } from './workspaceHandler';

const app = express();
app.disable('x-powered-by');
app.use(compression());
app.use((_req, res, next) => {
  res.locals.cspNonce = randomBytes(18).toString('base64');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader(
    'Content-Security-Policy',
    `default-src 'self'; script-src 'self' 'nonce-${res.locals.cspNonce}' https://apis.google.com; worker-src 'self' blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self' https://*.googleapis.com https://*.firebaseio.com wss://*.firebaseio.com; frame-src https://accounts.google.com https://*.firebaseapp.com; object-src 'none'; base-uri 'self'; frame-ancestors 'none'`
  );
  next();
});
const PORT = process.env.PORT || 3001;

// API handlers parse and size-limit their own bodies so authentication and payload limits
// behave identically in local Vite and production Express environments.

app.all('/api/integrations/*', (req,res) => { void handlePracticeIntegration(req,res); });

app.all('/api/code-execution', (req,res) => { void handleCodeExecutionRequest(req,res); });
app.all('/api/workspace/*', (req,res) => { void handleWorkspaceRequest(req,res); });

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
    console.log(`[HeyTavo Backend] Secure HeyTavo server listening on port ${PORT}`);
  });
}

export default app;
