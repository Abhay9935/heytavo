import { logServerFailure } from "./securityLog";
import { assertJsonObject, optionalString } from './requestValidation.ts';
import { timingSafeEqual } from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';
import { broadcastNotification, publishProductUpdate } from './notificationService.ts';
import { cleanupExpiredNotifications, processNotificationDigests } from './digestService.ts';
import { enforceRateLimit } from './security.ts';

async function readJson(req:IncomingMessage){const chunks:Buffer[]=[];let total=0;for await(const chunk of req){const b=typeof chunk==='string'?Buffer.from(chunk):chunk;total+=b.length;if(total>64*1024)throw Object.assign(new Error('Request too large.'),{statusCode:413});chunks.push(b);}try{const value=chunks.length?JSON.parse(Buffer.concat(chunks).toString('utf8')):{};assertJsonObject(value);return value;}catch{throw Object.assign(new Error('Malformed JSON payload.'),{statusCode:400});}}
function safeSecret(header:string|undefined,expected:string|undefined){if(!header||!expected)return false;const a=Buffer.from(header),b=Buffer.from(expected);return a.length===b.length&&timingSafeEqual(a,b);}
function json(res:ServerResponse,status:number,payload:unknown){res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify(payload));}

export async function handleInternalProductUpdate(req:IncomingMessage,res:ServerResponse){
  if(req.method!=='POST'){res.setHeader('Allow','POST');return json(res,405,{success:false,error:'Method Not Allowed.'});}
  try{enforceRateLimit(req);}catch(error:any){return json(res,Number(error?.statusCode)||429,{success:false,error:'Too many requests.'});}
  if(!process.env.NOTIFICATION_ADMIN_SECRET)return json(res,503,{success:false,error:'Trusted publishing is not configured.'});
  if(!safeSecret(String(req.headers['x-devmentor-admin-secret']||''),process.env.NOTIFICATION_ADMIN_SECRET))return json(res,401,{success:false,error:'Unauthorized.'});
  try{const b=await readJson(req);for(const key of ['title','summary','description','category','version','actionScreen','updateId'])optionalString(b,key,key==='description'?5000:500);if(b.updateId&&!/^[A-Za-z0-9_-]{1,160}$/.test(b.updateId))return json(res,400,{success:false,error:'Invalid update id.'});if(!b.title||!b.summary||!b.description||!['feature','academy','practice','ai','improvement'].includes(b.category))return json(res,400,{success:false,error:'Valid title, summary, description, and category are required.'});const id=await publishProductUpdate({title:b.title,summary:b.summary,description:b.description,category:b.category,version:b.version,actionScreen:b.actionScreen,updateId:b.updateId});return json(res,200,{success:true,id});}catch(error:any){logServerFailure('admin-publish',error);return json(res,Number(error?.statusCode)||500,{success:false,error:'Publishing failed.'});}
}

export async function handleInternalSystemAnnouncement(req:IncomingMessage,res:ServerResponse){
  if(req.method!=='POST'){res.setHeader('Allow','POST');return json(res,405,{success:false,error:'Method Not Allowed.'});}
  try{enforceRateLimit(req);}catch(error:any){return json(res,Number(error?.statusCode)||429,{success:false,error:'Too many requests.'});}
  if(!process.env.NOTIFICATION_ADMIN_SECRET)return json(res,503,{success:false,error:'Trusted publishing is not configured.'});
  if(!safeSecret(String(req.headers['x-devmentor-admin-secret']||''),process.env.NOTIFICATION_ADMIN_SECRET))return json(res,401,{success:false,error:'Unauthorized.'});
  try{const b=await readJson(req);for(const key of ['title','message','category','priority','actionLabel','actionScreen','dedupeKey','sourceId'])optionalString(b,key,key==='message'?5000:500);if(!b.title||!b.message)return json(res,400,{success:false,error:'Title and message are required.'});const delivered=await broadcastNotification({category:b.category==='important'?'important':'system',priority:['low','normal','high','critical'].includes(b.priority)?b.priority:'normal',title:String(b.title),message:String(b.message),actionLabel:b.actionLabel,actionScreen:b.actionScreen,dedupeKey:b.dedupeKey||`announcement:${String(b.sourceId||b.title).slice(0,120)}`,sourceId:b.sourceId,emailPolicy:'auto'});return json(res,200,{success:true,delivered});}catch(error){logServerFailure('admin-announcement',error);return json(res,Number((error as {statusCode?:number})?.statusCode)||500,{success:false,error:'Announcement failed.'});}
}

export async function handleInternalDigest(req:IncomingMessage,res:ServerResponse){
  if(req.method!=='POST'){res.setHeader('Allow','POST');return json(res,405,{success:false,error:'Method Not Allowed.'});}
  try{enforceRateLimit(req);}catch(error:any){return json(res,Number(error?.statusCode)||429,{success:false,error:'Too many requests.'});}
  if(!process.env.NOTIFICATION_CRON_SECRET)return json(res,503,{success:false,error:'Digest scheduler is not configured.'});
  if(!safeSecret(String(req.headers['x-devmentor-cron-secret']||''),process.env.NOTIFICATION_CRON_SECRET))return json(res,401,{success:false,error:'Unauthorized.'});
  try{const b=await readJson(req);if(b.frequency!=='daily'&&b.frequency!=='weekly')return json(res,400,{success:false,error:'frequency must be daily or weekly.'});const expiredDeleted=await cleanupExpiredNotifications();const result=await processNotificationDigests(b.frequency);return json(res,200,{success:true,expiredDeleted,...result});}catch(error){logServerFailure('admin-digest',error);return json(res,Number((error as {statusCode?:number})?.statusCode)||500,{success:false,error:'Digest processing failed.'});}
}
