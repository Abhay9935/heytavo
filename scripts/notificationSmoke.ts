import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { defaultNotificationPreferences, isValidNotificationActionScreen, notificationIdForDedupe, resolveNotificationPolicy } from '../server/notificationService.ts';
import { sendEmail } from '../server/emailService.ts';

const p=(c:any,priority:any,prefs:Record<string,unknown>={},emailPolicy:'auto'|'never'='auto')=>resolveNotificationPolicy(c,priority,prefs,emailPolicy);
assert.equal(p('important','critical').inAppVisible,true,'critical important creates in-app notice');
assert.equal(p('security','critical').wantsEmail,true,'critical security requests email');
assert.equal(p('project','normal').wantsEmail,false,'normal project notice does not email');
assert.equal(p('product_update','normal').wantsEmail,false,'product email defaults off');
assert.equal(p('product_update','normal',{emailProductUpdates:true}).wantsEmail,true,'product email respects opt-in');
assert.equal(p('learning','normal',{emailLearning:true,emailDigest:'weekly'}).digestEligible,true,'learning can enter opted-in digest');
assert.equal(p('achievement','normal').wantsEmail,false,'achievement email defaults off');
assert.equal(defaultNotificationPreferences.emailSecurity,true);assert.equal(defaultNotificationPreferences.emailProductUpdates,false);
assert.equal(notificationIdForDedupe('u1','same'),notificationIdForDedupe('u1','same'),'dedupe id deterministic');
assert.notEqual(notificationIdForDedupe('u1','same'),notificationIdForDedupe('u2','same'),'dedupe id owner-scoped');
assert.equal(isValidNotificationActionScreen('repository_health'),true);assert.equal(isValidNotificationActionScreen('javascript:alert(1)'),false);
process.env.EMAIL_DELIVERY_ENABLED='false';const email=await sendEmail({to:'nobody@example.com',subject:'test',text:'test',html:'<p>test</p>'},1);assert.equal(email.sent,false,'disabled email never fakes success');

const rules=readFileSync('firestore.rules','utf8');
assert.match(rules,/match \/notifications\/\{notificationId\}/);assert.match(rules,/resource\.data\.userId == request\.auth\.uid/);assert.match(rules,/allow create: if false/);assert.match(rules,/hasOnly\(\['read', 'readAt'\]\)/);assert.match(rules,/request\.resource\.data\.read == true/);assert.match(rules,/match \/productUpdates\/\{updateId\}/);assert.match(rules,/allow write: if false/);
const client=readFileSync('src/firebase/notificationService.ts','utf8');assert.match(client,/read:true,readAt:serverTimestamp\(\)/);assert.match(client,/where\('read','==',false\)/);assert.match(client,/where\('inAppVisible','==',true\)/);

function files(dir:string):string[]{return readdirSync(dir).flatMap(name=>{const full=join(dir,name);return statSync(full).isDirectory()?files(full):[full];});}
const frontendSecrets=files('src').filter(f=>/\.(ts|tsx|js|jsx)$/.test(f)).map(f=>readFileSync(f,'utf8')).join('\n');
assert.doesNotMatch(frontendSecrets,/RESEND_API_KEY|EMAIL_PROVIDER_API_KEY|NOTIFICATION_ADMIN_SECRET|NOTIFICATION_CRON_SECRET/,'email/admin credentials must not reach frontend source');
console.log('Notification policy/security smoke tests passed.');
