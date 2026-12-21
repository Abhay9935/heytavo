import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';

const base = 'http://127.0.0.1:3495';
const origin = 'https://tavoworkbench.web.app';
const mentorOnly = process.argv.includes('--mentor-only');
const service = spawn(process.execPath, [process.argv[2]], {
  env: {
    PATH: process.env.PATH, WORKSPACE_MENTOR_ONLY:String(mentorOnly), NODE_ENV: 'production', PORT: '3495',
    FIREBASE_PROJECT_ID: 'demo-heytavo', WORKSPACE_ALLOWED_ORIGINS: origin,
    WORKSPACE_MODEL_ENCRYPTION_KEY: randomBytes(32).toString('base64'),
    WORKSPACE_SANDBOX_IMAGE: 'node:24-bookworm-slim',
  }, stdio: 'inherit',
});
try {
  let ready;
  for (let n = 0; n < 60; n++) {
    ready = await fetch(base + '/health').catch(() => null);
    if (ready?.ok) break;
    await wait(150);
  }
  assert.ok(ready?.ok);
  assert.deepEqual(await ready.json(), { service: 'HeyTavo workspace' });
  const health = await fetch(base+'/api/workspace/health',{headers:{origin}});
  const data = await health.json();
  assert.equal(data.service,'heytavo-workspace');
  assert.equal(typeof data.runnerConfigured,'boolean');
  assert.ok(!('studioConfigured' in data));
  assert.equal((await fetch(base+'/api/workspace/studio/proj_check/list',{method:'POST'})).status,404);
  if(mentorOnly)assert.equal(data.runnerConfigured,false);
  const routes = [['models','GET'],['mentor','POST']];
  if(!mentorOnly)routes.push(['runs/configuration','GET'],['github/connect','POST']);
  else assert.equal((await fetch(base+'/api/workspace/runs/configuration')).status,404);
  for (const [path, method] of routes) {
    const res = await fetch(base + '/api/workspace/' + path, { method, headers: { origin } });
    assert.equal(res.status, 401, path);
    assert.equal(res.headers.get('Access-Control-Allow-Origin'), origin);
    assert.match(res.headers.get('Content-Type'), /application\/json/);
    assert.ok((await res.json()).error);
  }
  assert.equal((await fetch(base + '/api/workspace/models', {headers: {origin:'https://example.invalid'}})).status, 403);
  assert.equal((await fetch(base + '/api/workspace/mentor', {method: 'OPTIONS',headers:{origin}})).status, 204);
  assert.equal((await fetch(base + '/api/notifications/project-created')).status, 404);
  console.log('Gateway route, health and CORS checks passed.',mentorOnly?'Mentor only':'Full workspace');
} finally {
  service.kill();
}
