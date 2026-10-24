import 'dotenv/config';
import express from 'express';
import compression from 'compression';
import path from 'path';
import { handleGenerateBlueprintRequest } from './apiHandler';
import { handleProjectAssistantRequest } from './assistantHandler';
import { handleRepositoryAuditRequest } from './repositoryAuditHandler';
import { handleAchievementSyncRequest, handleProjectNotificationRequest } from './notificationHandlers';
import { handleInternalDigest, handleInternalProductUpdate, handleInternalSystemAnnouncement } from './adminNotificationHandlers';

const app = express();
app.disable('x-powered-by');
app.use(compression());
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' https://apis.google.com; worker-src 'self' blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self' https://*.googleapis.com https://*.firebaseio.com wss://*.firebaseio.com; frame-src https://accounts.google.com https://*.firebaseapp.com; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
  );
  next();
});
const PORT = process.env.PORT || 3001;

// API handlers parse and size-limit their own bodies so authentication and payload limits
// behave identically in local Vite and production Express environments.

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

// Serve frontend build if dist exists
const distPath = path.resolve(process.cwd(), 'dist');
app.use('/assets', express.static(path.join(distPath, 'assets'), { maxAge: '1y', immutable: true }));
app.use(express.static(distPath, { maxAge: 0 }));

app.get('*', (req, res) => {
  res.sendFile(path.join(distPath, 'index.html'));
});

if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => {
    console.log(`[DevMentor Backend] Secure Mentor AI server listening on port ${PORT}`);
  });
}

export default app;
