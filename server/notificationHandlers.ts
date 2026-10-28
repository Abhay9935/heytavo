import { logServerFailure } from "./securityLog";
import { assertJsonObject } from './requestValidation.ts';
import type { IncomingMessage, ServerResponse } from 'http';
import { getFirestore } from 'firebase-admin/firestore';
import { enforceRateLimit, verifyFirebaseRequest } from './security.ts';
import { createNotification } from './notificationService.ts';
import { requireAdminFirestore } from './firebaseAdminRuntime.ts';

async function readJson(req:IncomingMessage){const chunks:Buffer[]=[];let total=0;for await(const chunk of req){const b=typeof chunk==='string'?Buffer.from(chunk):chunk;total+=b.length;if(total>16*1024)throw Object.assign(new Error('Request too large.'),{statusCode:413});chunks.push(b);}try{const value=chunks.length?JSON.parse(Buffer.concat(chunks).toString('utf8')):{};assertJsonObject(value);return value;}catch{throw Object.assign(new Error('Malformed JSON payload.'),{statusCode:400});}}

export async function handleAchievementSyncRequest(req:IncomingMessage,res:ServerResponse){
  res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');
  if(req.method!=='POST'){res.setHeader('Allow','POST');res.statusCode=405;res.end(JSON.stringify({success:false,error:'Method Not Allowed.'}));return;}
  try{enforceRateLimit(req);const user=await verifyFirebaseRequest(req);requireAdminFirestore('Achievement notification sync');if(!user)throw Object.assign(new Error('Authentication required.'),{statusCode:401});const db=getFirestore();
    const [projects,lessons,practice,roadmap]=await Promise.all([db.collection('projects').where('ownerId','==',user.uid).limit(100).get(),db.collection('courseProgress').where('ownerId','==',user.uid).limit(1000).get(),db.collection('practiceProgress').where('ownerId','==',user.uid).limit(3000).get(),db.collection('roadmapProgress').where('ownerId','==',user.uid).limit(2000).get()]);
    const values={projects:projects.size,lessons:lessons.docs.filter(d=>d.data().completed===true).length,practice:practice.docs.filter(d=>d.data().status==='solved').length,roadmap:roadmap.docs.filter(d=>d.data().completed===true).length};
    const achievements=[
      ['first-project','Project Builder','You created your first real DevMentor project.',values.projects>=1],['multi-project','Multi-Project Builder','You created three different DevMentor projects.',values.projects>=3],
      ['first-lesson','First Lesson','You completed your first DevMentor lesson.',values.lessons>=1],['lesson-10','Learning Momentum','You completed 10 DevMentor lessons.',values.lessons>=10],['lesson-50','Deep Learner','You completed 50 DevMentor lessons.',values.lessons>=50],
      ['first-practice','Practice Starter','You solved your first coding practice problem.',values.practice>=1],['practice-10','Problem Explorer','You solved 10 coding practice problems.',values.practice>=10],['roadmap-10','Execution Started','You completed 10 roadmap tasks.',values.roadmap>=10],
    ] as const;
    let unlocked=0;for(const [id,title,message,met] of achievements){if(!met)continue;const result=await createNotification({userId:user.uid,category:'achievement',priority:'normal',title:`Achievement unlocked: ${title}`,message,actionLabel:'View Achievement',actionScreen:'achievements',sourceId:id,dedupeKey:`achievement:${id}`,emailPolicy:'auto'});if(result.created)unlocked++;}
    res.statusCode=200;res.end(JSON.stringify({success:true,unlocked,values}));
  }catch(error:any){logServerFailure('achievement-sync',error);const status=Number(error?.statusCode)||500;res.statusCode=status;res.end(JSON.stringify({success:false,error:status<500?error.message:'Achievement sync failed.'}));}
}

export async function handleProjectNotificationRequest(req:IncomingMessage,res:ServerResponse){
  res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');
  if(req.method!=='POST'){res.setHeader('Allow','POST');res.statusCode=405;res.end(JSON.stringify({success:false,error:'Method Not Allowed.'}));return;}
  try{enforceRateLimit(req);const user=await verifyFirebaseRequest(req);requireAdminFirestore('Project notification sync');const body=await readJson(req);const projectId=body.projectId;if(typeof projectId!=='string'||!projectId.trim()||projectId.length>160||projectId.includes('/'))throw Object.assign(new Error('A valid project id is required.'),{statusCode:400});if(!user||!projectId)throw Object.assign(new Error('Project id is required.'),{statusCode:400});
    const db=getFirestore();const projectRef=db.doc(`projects/${projectId}`);const snap=await projectRef.get();if(!snap.exists||snap.data()?.ownerId!==user.uid)throw Object.assign(new Error('Project not found.'),{statusCode:404});const project=snap.data()!;
    await createNotification({userId:user.uid,category:'project',priority:'normal',title:'Project blueprint generated',message:`Your architecture for ${String(project.title||'your project').slice(0,100)} is ready.`,actionLabel:'Open Project',actionScreen:'dashboard',sourceId:projectId,dedupeKey:`project-created:${projectId}`,emailPolicy:'never'});
    const projects=await db.collection('projects').where('ownerId','==',user.uid).limit(2).get();if(projects.size===1)await createNotification({userId:user.uid,category:'achievement',priority:'normal',title:'Achievement unlocked: Project Builder',message:'You created your first real DevMentor project.',actionLabel:'View Achievement',actionScreen:'achievements',sourceId:'first-project',dedupeKey:'achievement:first-project',emailPolicy:'auto'});
    res.statusCode=200;res.end(JSON.stringify({success:true}));
  }catch(error:any){logServerFailure('project-notification',error);const status=Number(error?.statusCode)||500;res.statusCode=status;res.end(JSON.stringify({success:false,error:status<500?error.message:'Notification event failed.'}));}
}
