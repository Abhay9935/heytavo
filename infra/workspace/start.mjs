// Portable production entry point. No public listener before preflight succeeds.
import {randomUUID} from 'node:crypto';
import {statSync,accessSync,constants} from 'node:fs';
import {isAbsolute} from 'node:path';
import {initializeApp,applicationDefault} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore} from 'firebase-admin/firestore';

process.env.NODE_ENV='production';
process.env.BIND_HOST='127.0.0.1';
process.umask(0o077);
const env=process.env;
let step='Node 24, project, allowed origins and server secrets';
try{
  if(process.versions.node.split('.')[0]!=='24'||env.FIREBASE_PROJECT_ID!=='devblueprint-ai-abk-1022'||
     env.FIREBASE_AUTH_EMULATOR_HOST||env.FIRESTORE_EMULATOR_HOST||
     !/^[A-Za-z0-9+/]{43}=$/.test(env.WORKSPACE_MODEL_ENCRYPTION_KEY||'')||
     !(env.WORKSPACE_ALLOWED_ORIGINS||'').split(',').every(value=>value.startsWith('https://')&&new URL(value).origin===value))
     throw Error();
  step='private data directory and schema';
  const dir=env.WORKSPACE_DATA_DIR;
  if(!dir||!isAbsolute(dir)||!statSync(dir).isDirectory()||(statSync(dir).mode&0o077))throw Error();
  accessSync(dir,constants.R_OK|constants.W_OK|constants.X_OK);
  accessSync(new URL('./schema.sql',import.meta.url),constants.R_OK);
  step='Firebase Admin credentials and Auth read permission';
  const app=initializeApp({projectId:env.FIREBASE_PROJECT_ID,credential:applicationDefault()});
  const id='heytavo-check-'+randomUUID();
  await getAuth(app).getUser(id).catch(error=>{if(error.code!=='auth/user-not-found')throw error;});
  step='Firestore project read permission';
  await getFirestore(app).collection('projects').doc(id).get();
  step='gateway startup';
  await import('./workspace.mjs');
  console.log('Firebase Admin preflight passed. Check /api/workspace/health for runner status.');
}catch{
  console.error('Workspace startup stopped. Check '+step+'.');
  process.exit(1);
}
