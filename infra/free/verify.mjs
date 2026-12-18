import assert from 'node:assert/strict';
const base = process.argv[2];
if (!base || !/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(base))
  throw new Error('Provide the workers.dev origin including https and no trailing slash.');
const origin = 'https://tavoworkbench.web.app';
async function check(path, status, method = 'GET', site = origin) {
  const result = await fetch(base + '/api/workspace/' + path, {
    method, headers: {origin:site}, redirect:'error', signal:AbortSignal.timeout(15000)
  });
  assert.equal(result.status,status,method+' '+path+' returned '+result.status);
  assert.equal(result.headers.get('access-control-allow-origin'),site===origin?origin:null);
  if (status !== 204) return result.json();
  assert.match(result.headers.get('access-control-allow-headers'),/authorization/i);
}
const health = await check('health',200);
assert.equal(health.service,'heytavo-workspace');
for (const feature of ['studioConfigured','freeOnly','mentorConfigured']) assert.equal(health[feature],true,feature);
assert.equal(health.runnerConfigured,false);
assert.equal(health.personalKeysConfigured,true,'Missing personal key vault');
assert.equal(health.storage,'Supabase');
assert.deepEqual(health.freeModels,['llama-3.3-70b','qwen-coder-32b','mistral-small-24b','llama-4-scout','granite-4-micro','gpt-oss-20b','gpt-oss-120b']);
await check('mentor',204,'OPTIONS');
await check('models',401);
await check('mentor',401,'POST');
await check('models',401,'POST');
await check('models/byok-check',401,'DELETE');
await check('models/byok-check',401,'PUT');
await check('studio/proj_check/list',401,'POST');
await check('health',403,'GET','https://other.invalid');
console.log('Storage health, CORS and signed-out checks passed. Verify signed-in access and AI separately.');
