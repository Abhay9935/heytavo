import { createHash, randomUUID } from 'crypto';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, Timestamp, getFirestore, type DocumentData, type QueryDocumentSnapshot } from 'firebase-admin/firestore';
import { brandedEmail, emailDeliveryEnabled, sendEmail } from './emailService.ts';
import { requireAdminFirestore } from './firebaseAdminRuntime.ts';

export type NotificationCategory='important'|'security'|'account'|'project'|'learning'|'practice'|'achievement'|'repository'|'product_update'|'ai'|'system';
export type NotificationPriority='low'|'normal'|'high'|'critical';
export type EmailStatus='not_required'|'pending'|'sent'|'failed';
const validScreens=new Set(['landing','login','create_project','dashboard','architecture_spec','pages_planner','frontend_planner','backend_planner','database_planner','auth_planner','uiux_planner','learn','courses','practice','code_editor','projects','skills','profile','achievements','analytics','settings','ai_tools','ai_copilot','ai_lab','prompt_generator','build_guide','roadmap','security','testing','deployment','repository_health','project_doctor','error_center','feature_builder','vibe_workspace','notifications','whats_new']);
export const defaultNotificationPreferences={notificationImportant:true,notificationSecurityAlerts:true,notificationAccountNotices:true,notificationProjectActivity:true,notificationLearning:true,notificationPractice:true,notificationAchievements:true,notificationProductUpdates:true,notificationAiSuggestions:true,emailImportant:true,emailSecurity:true,emailAccount:true,emailProject:true,emailLearning:false,emailProductUpdates:false,emailAchievements:false,emailDigest:'never'} as const;

type Input={userId:string;category:NotificationCategory;priority:NotificationPriority;title:string;message:string;actionLabel?:string;actionScreen?:string;actionUrl?:string;sourceId?:string;dedupeKey?:string;expiresAt?:Date;emailPolicy?:'auto'|'never'};
const clean=(v:unknown,max:number)=>String(v||'').replace(/[\u0000-\u001f]/g,' ').trim().slice(0,max);
const categoryInApp=(category:NotificationCategory,p:any,priority:NotificationPriority)=>priority==='critical'?true:category==='important'?p.notificationImportant!==false:category==='security'||category==='repository'?p.notificationSecurityAlerts!==false:category==='account'?p.notificationAccountNotices!==false:category==='project'?p.notificationProjectActivity!==false:category==='learning'?p.notificationLearning!==false:category==='practice'?p.notificationPractice!==false:category==='achievement'?p.notificationAchievements!==false:category==='product_update'?p.notificationProductUpdates!==false:category==='ai'?p.notificationAiSuggestions!==false:true;
const categoryEmail=(category:NotificationCategory,p:any,priority:NotificationPriority)=>{if(category==='product_update')return p.emailProductUpdates===true;if(category==='achievement')return p.emailAchievements===true;if(category==='learning'||category==='practice')return p.emailLearning===true;if(category==='security'||category==='repository')return priority==='critical'||priority==='high'?p.emailSecurity!==false:false;if(category==='account')return priority==='critical'||priority==='high'?p.emailAccount!==false:false;if(category==='project')return priority==='critical'||priority==='high'?p.emailProject!==false:false;if(category==='important'||category==='system')return priority==='critical'?p.emailImportant!==false:false;return false;};
const actionHref=(screen?:string,url?:string)=>{if(url&&/^https:\/\//.test(url))return url;const base=(process.env.APP_BASE_URL||'').replace(/\/$/,'');return base&&screen&&validScreens.has(screen)?`${base}/?screen=${encodeURIComponent(screen)}`:base||undefined;};
export const isValidNotificationActionScreen=(screen:string)=>validScreens.has(screen);
export const notificationIdForDedupe=(userId:string,dedupeKey:string)=>`n_${createHash('sha256').update(`${userId}|${dedupeKey}`).digest('hex').slice(0,40)}`;
export function resolveNotificationPolicy(category:NotificationCategory,priority:NotificationPriority,rawPrefs:Record<string,unknown>={},emailPolicy:'auto'|'never'='auto'){
  const prefs={...defaultNotificationPreferences,...rawPrefs};const inAppVisible=categoryInApp(category,prefs,priority);const wantsEmail=emailPolicy==='never'?false:categoryEmail(category,prefs,priority);const digestEligible=wantsEmail&&prefs.emailDigest!=='never'&&['product_update','learning','practice','achievement'].includes(category);return {inAppVisible,wantsEmail,digestEligible,prefs};
}

export async function createDedupedNotification(
  ref: { create(data: DocumentData): Promise<unknown> },
  data: DocumentData,
): Promise<boolean> {
  try {
    await ref.create(data);
    return true;
  } catch (error) {
    const code = (error as { code?: number | string } | null)?.code;
    if (code === 6 || code === 'already-exists') return false;
    throw error;
  }
}

export async function createNotification(input:Input){
  requireAdminFirestore('Notification persistence');
  const db=getFirestore(); const userSnap=await db.doc(`users/${input.userId}`).get(); const policy=resolveNotificationPolicy(input.category,input.priority,userSnap.data()?.preferences||{},input.emailPolicy||'auto');const {inAppVisible,wantsEmail,digestEligible}=policy;
  if(!inAppVisible&&!wantsEmail)return {created:false as const,emailStatus:'not_required' as EmailStatus};
  const emailStatus:EmailStatus=wantsEmail?'pending':'not_required';
  const id=input.dedupeKey?notificationIdForDedupe(input.userId,input.dedupeKey):`n_${randomUUID()}`;
  const ref=db.doc(`notifications/${id}`);
  const actionScreen=input.actionScreen&&validScreens.has(input.actionScreen)?input.actionScreen:undefined; const actionUrl=input.actionUrl&&/^https:\/\//.test(input.actionUrl)?input.actionUrl:undefined;
  const retentionDays = input.priority==='high'||input.priority==='critical'||['important','security','account'].includes(input.category) ? 0 : input.category==='achievement' ? 365 : ['project','repository','system'].includes(input.category) ? 180 : 120;
  const expiresAt=input.expiresAt?Timestamp.fromDate(input.expiresAt):retentionDays?Timestamp.fromDate(new Date(Date.now()+retentionDays*86400000)):null;
  const document = {userId:input.userId,title:clean(input.title,140),message:clean(input.message,700),category:input.category,priority:input.priority,channel:wantsEmail?(inAppVisible?'both':'email'):'in_app',inAppVisible,read:false,actionLabel:input.actionLabel?clean(input.actionLabel,60):null,actionScreen:actionScreen||null,actionUrl:actionUrl||null,sourceId:input.sourceId?clean(input.sourceId,180):null,dedupeKey:input.dedupeKey?clean(input.dedupeKey,240):null,emailSent:false,emailStatus,emailAttempts:0,digestEligible,createdAt:FieldValue.serverTimestamp(),readAt:null,expiresAt};
  if (input.dedupeKey) {
    if (!(await createDedupedNotification(ref, document))) return { created: false as const, id, deduped: true };
  } else {
    await ref.set(document);
  }
  const created = { created: true as const, id, inAppVisible };
  if(!wantsEmail||digestEligible)return {...created,emailStatus};
  if(!emailDeliveryEnabled()){await ref.update({emailStatus:'failed',emailAttempts:0,lastEmailAttemptAt:FieldValue.serverTimestamp()});return {...created,emailStatus:'failed' as EmailStatus,emailUnavailable:true};}
  let recipient='';try{const account=await getAuth().getUser(input.userId);if(account.email&&account.emailVerified)recipient=account.email;}catch(error){console.warn('[Notifications] Could not resolve verified email:',error);}
  if(!recipient){await ref.update({emailStatus:'failed',lastEmailAttemptAt:FieldValue.serverTimestamp()});return {...created,emailStatus:'failed' as EmailStatus};}
  const href=actionHref(actionScreen,actionUrl);const template=brandedEmail({heading:clean(input.title,140),intro:clean(input.message,700),details:input.sourceId?[['Reference',clean(input.sourceId,160)]]:undefined,actionLabel:input.actionLabel,actionUrl:href,optionalMarketing:input.category==='product_update'});
  const result=await sendEmail({to:recipient,subject:`HeyTavo — ${clean(input.title,120)}`,text:template.text,html:template.html});
  await ref.update({emailSent:result.sent,emailStatus:result.sent?'sent':'failed',emailAttempts:result.attempts,lastEmailAttemptAt:FieldValue.serverTimestamp()});
  if(!result.sent)console.warn('[Notifications] Optional email delivery failed:',result.error);
  return {...created,emailStatus:result.sent?'sent':'failed'};
}

export async function broadcastNotification(input:Omit<Input,'userId'>){
  requireAdminFirestore('Notification broadcast');
  const db = getFirestore();
  let last: QueryDocumentSnapshot | undefined;
  let delivered = 0;
  do {
    let query = db.collection('users').orderBy('__name__').limit(200);
    if (last) query = query.startAfter(last);
    const page = await query.get();
    for (const userDoc of page.docs) {
      const result = await createNotification({ ...input, userId: userDoc.id })
        .catch(error => { console.warn('[Notifications] Broadcast item failed:', error); });
      if (result?.created && (result.inAppVisible || result.emailStatus === 'sent')) delivered++;
    }
    last = page.size === 200 ? page.docs.at(-1) : undefined;
  } while (last);
  return delivered;
}

export async function publishProductUpdate(input:{title:string;summary:string;description:string;category:'feature'|'academy'|'practice'|'ai'|'improvement';version?:string;actionScreen?:string;updateId?:string}){
  requireAdminFirestore('Product update publishing');
  const db=getFirestore();const id=input.updateId||`update_${Date.now()}_${randomUUID().slice(0,8)}`;const actionScreen=input.actionScreen&&validScreens.has(input.actionScreen)?input.actionScreen:null;
  await db.doc(`productUpdates/${id}`).set({title:clean(input.title,140),summary:clean(input.summary,350),description:clean(input.description,1200),category:input.category,version:input.version?clean(input.version,40):null,actionScreen,published:true,publishedAt:FieldValue.serverTimestamp()},{merge:true});
  await broadcastNotification({category:input.category==='academy'?'learning':input.category==='practice'?'practice':input.category==='ai'?'ai':'product_update',priority:'normal',title:input.category==='academy'?'New learning content':input.category==='practice'?'New coding practice':'New in HeyTavo',message:clean(input.summary,500),actionLabel:actionScreen?'Explore':undefined,actionScreen:actionScreen||undefined,sourceId:id,dedupeKey:`product-update:${id}`,emailPolicy:'auto'});
  return id;
}
