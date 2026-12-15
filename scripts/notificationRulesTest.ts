import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { deleteDoc, doc, getDoc, getDocFromServer, setDoc, Timestamp, updateDoc, writeBatch, type Firestore } from 'firebase/firestore';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { createServer } from 'vite';

const host=(process.env.FIRESTORE_EMULATOR_HOST||'127.0.0.1:8080').split(':');
assert.ok(['localhost', '127.0.0.1'].includes(host[0]), 'Local emulator only.');
const testEnv=await initializeTestEnvironment({projectId:'devmentor-notification-rules-test',firestore:{host:host[0],port:Number(host[1]||8080),rules:readFileSync('firestore.rules','utf8')}});
const batchIds = Array.from({length: 102}, (_, index) => `notice-batch-${index}`);
try{
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async context=>{
    const db=context.firestore();
    await setDoc(doc(db,'projects','existing-project'),{ownerId:'user-a'});
    await setDoc(doc(db,'notifications','notice-a'),{userId:'user-a',title:'A',message:'Own notice',category:'project',priority:'normal',channel:'in_app',inAppVisible:true,read:false,emailSent:false,emailStatus:'not_required',emailAttempts:0,createdAt:Timestamp.now(),expiresAt:null});
    await setDoc(doc(db,'notifications','notice-b'),{userId:'user-b',title:'B',message:'Other notice',category:'security',priority:'high',channel:'in_app',inAppVisible:true,read:false,emailSent:false,emailStatus:'pending',emailAttempts:0,createdAt:Timestamp.now(),expiresAt:null});
    await setDoc(doc(db,'productUpdates','release-1'),{title:'Release',summary:'Summary',description:'Description',category:'feature',published:true,publishedAt:Timestamp.now()});
    const batch = writeBatch(db);
    for (const id of batchIds) batch.set(doc(db,'notifications',id), { userId: 'user-a', inAppVisible: true, read: false });
    await batch.commit();
  });
  const a=testEnv.authenticatedContext('user-a').firestore();
  const b=testEnv.authenticatedContext('user-b').firestore();
  // A new project's optional state documents do not exist yet. Their owner must
  // be able to receive exists:false rather than a misleading permission error.
  for (const name of ['projectWorkspaceState','aiConversations','repositoryScans']) {
    const missing = await assertSucceeds(getDoc(doc(a,name,'user-a_new-project')));
    assert.equal(missing.exists(),false);
    await assertFails(getDoc(doc(b,name,'user-a_new-project')));
    await assertSucceeds(setDoc(doc(a,name,'user-a_existing-project'),{ownerId:'user-a',projectId:'existing-project'}));
    await assertSucceeds(getDoc(doc(a,name,'user-a_existing-project')));
    await assertFails(getDoc(doc(b,name,'user-a_existing-project')));
    await assertFails(updateDoc(doc(b,name,'user-a_existing-project'),{ownerId:'user-b'}));
  }
  await assertSucceeds(getDoc(doc(a,'notifications','notice-a')));
  await assertFails(getDoc(doc(a,'notifications','notice-b')));
  await assertSucceeds(getDoc(doc(b,'notifications','notice-b')));
  await assertFails(setDoc(doc(a,'notifications','forged'),{userId:'user-a',title:'Fake',message:'Fake',inAppVisible:true,read:false,priority:'critical'}));
  await assertFails(updateDoc(doc(a,'notifications','notice-a'),{priority:'critical'}));
  await assertFails(updateDoc(doc(a,'notifications','notice-a'),{read:false,readAt:Timestamp.now()}));
  await assertSucceeds(updateDoc(doc(a,'notifications','notice-a'),{read:true,readAt:Timestamp.now()}));
  await assertSucceeds(deleteDoc(doc(a,'notifications','notice-a')));
  await assertFails(deleteDoc(doc(b,'notifications','notice-a')));
  await assertSucceeds(getDoc(doc(a,'productUpdates','release-1')));
  await assertFails(setDoc(doc(a,'productUpdates','release-2'),{published:true,title:'Fake'}));
  const vite = await createServer({
    configFile: false,
    envDir: false,
    envPrefix: 'NOTIFICATION_AUDIT_',
    server: { middlewareMode: true, ws: false },
  });
  try {
    // The actual client service uses Vite's import.meta.env for Firebase configuration.
    const { markNotificationsRead } = await vite.ssrLoadModule('/src/firebase/notificationService.ts');
    await assertSucceeds(markNotificationsRead('user-a', [batchIds[0], ...batchIds], a as unknown as Firestore));
    const final = await getDocFromServer(doc(a, 'notifications', batchIds.at(-1)!));
    assert.equal(final.data()?.read, true, 'IDs beyond the first batch are persisted');
    assert.ok(final.data()?.readAt instanceof Timestamp);
  } finally {
    await vite.close();
  }
  console.log('Firestore notification ownership/rule tests passed.');
} finally { await testEnv.cleanup(); }
