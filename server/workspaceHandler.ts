import { handleWorkspaceStudio, studioConfigured } from './workspaceStudio';
import { workspaceRunnerBlocker } from './workspaceSandbox';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleWorkspaceModelsRequest } from './workspaceModels';
import { handleWorkspaceRunsRequest } from './workspaceRuns';
import { handleWorkspaceMentorRequest } from './workspaceMentor';
import { handlePracticeIntegration } from './integrations/handler';

function reply(res: ServerResponse, status: number, code: string, error: string) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ code, error }));
}

let runnerProbe: Promise<boolean> | undefined;
let nextProbe=0;
function runnerReady(){
  if (process.env.WORKSPACE_MENTOR_ONLY==='true') return false;
  if(!runnerProbe || Date.now()>=nextProbe) {
    nextProbe=Date.now()+30000;
    runnerProbe=workspaceRunnerBlocker().then(blocker=>!blocker).catch(()=>false);
  }
  return runnerProbe;
}
export async function handleWorkspaceRequest(req: IncomingMessage, res: ServerResponse) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const vary = res.getHeader('Vary');
  res.setHeader('Vary', vary ? `${vary}, Origin` : 'Origin');

  const origin = req.headers.origin;
  if (origin) {
    const additionalOrigins = (process.env.WORKSPACE_ALLOWED_ORIGINS || '').split(',').map(value => value.trim());
    const forwardedProto = req.headers['x-forwarded-proto'];
    const directProtocol = 'encrypted' in req.socket && req.socket.encrypted ? 'https' : 'http';
    const requestProtocol = forwardedProto === 'https' ? 'https' : directProtocol;
    if (origin !== `${requestProtocol}://${req.headers.host}` && !additionalOrigins.includes(origin)) {
      return reply(res, 403, 'origin_denied', 'This origin is unauthorized to use the workspace API.');
    }
    res.setHeader('Access-Control-Allow-Origin', origin);
  }

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Firebase-AppCheck, Idempotency-Key');
    return res.end();
  }

  const path = (req.url || '').split('?')[0];
  if (path === '/api/workspace/health' && req.method === 'GET') {
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ service: 'heytavo-workspace', runnerConfigured: await runnerReady(), studioConfigured: studioConfigured() }));
  }
  try {
    if (path.startsWith('/api/workspace/studio/')) return await handleWorkspaceStudio(req,res);
    if (/^\/api\/workspace\/models(?:\/|$)/.test(path)) {
      return await handleWorkspaceModelsRequest(req, res);
    }
    if (path === '/api/workspace/mentor' || /^\/api\/workspace\/runs\/[^/]+\/(mentor|support)$/.test(path)) {
      return await handleWorkspaceMentorRequest(req, res);
    }
    if (/^\/api\/workspace\/runs(?:\/|$)/.test(path)) {
      return await handleWorkspaceRunsRequest(req, res);
    }
    if (req.url && /^\/api\/workspace\/github\/(status|connect|disconnect|repositories|branches)$/.test(path)) {
      const originalUrl = req.url;
      req.url = originalUrl.replace('/api/workspace/github/', '/api/integrations/github/');
      try {
        return await handlePracticeIntegration(req, res);
      } finally {
        req.url = originalUrl;
      }
    }
    return reply(res, 404, 'not_found', 'Workspace endpoint not found.');
  } catch {
    if (!res.headersSent) {
      return reply(res, 500, 'workspace_unavailable', 'The workspace request failed. Please retry.');
    }
    if (!res.writableEnded) res.end();
  }
}
