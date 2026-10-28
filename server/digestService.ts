import { logServerFailure } from "./securityLog";
import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { brandedEmail, emailDeliveryEnabled, sendEmail } from './emailService.ts';
import { requireAdminFirestore } from './firebaseAdminRuntime.ts';

type Frequency='daily'|'weekly';

export async function cleanupExpiredNotifications(){
  requireAdminFirestore('Notification retention cleanup');
  const db=getFirestore();let deleted=0;
  while(deleted<2000){const snap=await db.collection('notifications').where('expiresAt','<=',Timestamp.now()).limit(250).get();if(snap.empty)break;const batch=db.batch();snap.docs.forEach(item=>batch.delete(item.ref));await batch.commit();deleted+=snap.size;if(snap.size<250)break;}
  return deleted;
}

export async function processNotificationDigests(frequency:Frequency){
  if(!emailDeliveryEnabled())return {processedUsers:0,sent:0,failed:0,unavailable:true};
  requireAdminFirestore('Notification digest processing');
  const db=getFirestore(); const users=await db.collection('users').where('preferences.emailDigest','==',frequency).limit(500).get();
  const cutoff=new Date(Date.now()-(frequency==='daily'?26:8*24)*60*60*1000); let sent=0,failed=0;
  for(const userDoc of users.docs){
    const notices=await db.collection('notifications').where('userId','==',userDoc.id).where('emailStatus','==','pending').where('digestEligible','==',true).where('createdAt','>=',Timestamp.fromDate(cutoff)).orderBy('createdAt','asc').limit(50).get();
    if(notices.empty)continue;
    let email='';try{const account=await getAuth().getUser(userDoc.id);if(account.email&&account.emailVerified)email=account.email;}catch(error){logServerFailure('[Digest] account lookup failed:', error);}
    if(!email){failed++;continue;}
    const rows=notices.docs.map(d=>{const x=d.data();return [String(x.title||'DevMentor update'),String(x.message||'')] as [string,string];});
    const template=brandedEmail({heading:frequency==='daily'?'Your DevMentor daily digest':'Your DevMentor weekly digest',intro:`${rows.length} opted-in DevMentor update${rows.length===1?' is':'s are'} ready.`,details:rows.slice(0,16),actionLabel:"Open DevMentor",actionUrl:process.env.APP_BASE_URL,optionalMarketing:true});
    const result=await sendEmail({to:email,subject:`DevMentor AI — ${frequency==='daily'?'Daily':'Weekly'} digest`,text:template.text,html:template.html});
    const batch=db.batch();notices.docs.forEach(docSnap=>batch.update(docSnap.ref,{emailSent:result.sent,emailStatus:result.sent?'sent':'failed',emailAttempts:FieldValue.increment(result.attempts),lastEmailAttemptAt:FieldValue.serverTimestamp()}));await batch.commit();
    if(result.sent)sent++;else failed++;
  }
  return {processedUsers:users.size,sent,failed,unavailable:false};
}
