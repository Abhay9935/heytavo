import { logServerFailure } from "./server/securityLog";
import { securityHeaders } from "./security/headers.mjs";
import 'dotenv/config';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, Plugin } from 'vite';

function geminiApiPlugin(): Plugin {
  return {
    name: 'gemini-api-plugin',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.url?.startsWith('/sandbox/')) {
          for (const [key, value] of Object.entries(securityHeaders({ sandbox: true }))) res.setHeader(key, value);
        }
        if (req.url?.startsWith('/api/integrations/')) {
          const {handlePracticeIntegration}=await import('./server/integrations/handler.ts');
          await handlePracticeIntegration(req,res);
        } else if (req.url?.split('?')[0] === '/api/code-execution') {
          const {handleCodeExecutionRequest}=await import('./server/codeExecutionHandler.ts');
          await handleCodeExecutionRequest(req,res);
        } else if (req.url === '/api/generate-blueprint' || req.url?.startsWith('/api/generate-blueprint?')) {
          try {
            const { handleGenerateBlueprintRequest } = await import('./server/apiHandler.ts');
            await handleGenerateBlueprintRequest(req, res);
          } catch (err: any) {
            logServerFailure('[geminiApiPlugin] Blueprint middleware error:', err);
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: 'The API service is unavailable.' }));
          }
        } else if (req.url === '/api/project-assistant' || req.url?.startsWith('/api/project-assistant?')) {
          try {
            const { handleProjectAssistantRequest } = await import('./server/assistantHandler.ts');
            await handleProjectAssistantRequest(req, res);
          } catch (err: any) {
            logServerFailure('[geminiApiPlugin] Assistant middleware error:', err);
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: 'The API service is unavailable.' }));
          }
        } else if (req.url === '/api/repository-audit' || req.url?.startsWith('/api/repository-audit?')) {
          try {
            const { handleRepositoryAuditRequest } = await import('./server/repositoryAuditHandler.ts');
            await handleRepositoryAuditRequest(req, res);
          } catch (err: any) {
            logServerFailure('[geminiApiPlugin] Repository audit middleware error:', err);
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: 'The API service is unavailable.' }));
          }
        } else if (req.url === '/api/notifications/project-created' || req.url?.startsWith('/api/notifications/project-created?')) {
          try {
            const { handleProjectNotificationRequest } = await import('./server/notificationHandlers.ts');
            await handleProjectNotificationRequest(req, res);
          } catch (err: any) {
            logServerFailure('[notifications] Project event middleware error:', err);
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: 'Notification event failed.' }));
          }
        } else if (req.url === '/api/notifications/sync-achievements' || req.url?.startsWith('/api/notifications/sync-achievements?')) {
          try {
            const { handleAchievementSyncRequest } = await import('./server/notificationHandlers.ts');
            await handleAchievementSyncRequest(req, res);
          } catch (err: any) {
            logServerFailure('[notifications] Achievement sync middleware error:', err);
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: 'Achievement sync failed.' }));
          }
        } else {
          next();
        }
      });
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), geminiApiPlugin()],
    resolve: {
      alias: {
        '@': import.meta.dirname || path.resolve(),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
