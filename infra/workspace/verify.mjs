import assert from 'node:assert/strict';
const [base,origin]=process.argv.slice(2);
for(const value of [base,origin]) {
  if(!value?.startsWith('https://')||new URL(value).origin!==value)throw Error('Use node verify.mjs https://api.example.org https://tavoworkbench.web.app');
}
async function request(path,method,status){
  const response=await fetch(base+'/api/workspace/'+path,{method,redirect:'error',headers:{
    origin,...(method==='OPTIONS'?{'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization,content-type'}:{})
  },signal:AbortSignal.timeout(15000)});
  assert.equal(response.status,status,method+' '+path+' returned '+response.status);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'),origin);
  if(method==='OPTIONS'){
    assert.match(response.headers.get('Access-Control-Allow-Headers'),/authorization/i);
    assert.match(response.headers.get('Access-Control-Allow-Methods'),/POST/);
    return;
  }
  assert.match(response.headers.get('content-type'),/^application\/json/);
  return response.json();
}
const health=await request('health','GET',200);
assert.equal(health.service,'heytavo-workspace');
await request('mentor','OPTIONS',204);
for(const [path,method] of [['models','GET'],['mentor','POST'],['runs/configuration','GET'],['studio/proj_check/list','POST']])await request(path,method,401);
console.log('HTTPS, CORS and signed-out route checks passed. Test a saved project separately.');
assert.equal(health.studioConfigured,true,'Workspace storage missing.');
assert.equal(health.runnerConfigured,true,'Isolated runner unavailable.');
console.log('Storage configured and runner detected. Run a real test in the editor before release.');
