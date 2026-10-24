export interface EmailMessage { to:string; subject:string; text:string; html:string; }
export interface EmailProvider { send(message:EmailMessage):Promise<void>; }

class DisabledEmailProvider implements EmailProvider { async send():Promise<void>{ throw Object.assign(new Error('Email delivery is not configured.'),{code:'EMAIL_DISABLED'}); } }
class ResendEmailProvider implements EmailProvider {
  constructor(private apiKey:string,private from:string){}
  async send(message:EmailMessage){const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${this.apiKey}`,'Content-Type':'application/json'},body:JSON.stringify({from:this.from,to:[message.to],subject:message.subject,text:message.text,html:message.html}),signal:AbortSignal.timeout(10000)});if(!response.ok)throw new Error(`Email provider request failed (${response.status}).`);}
}

export const emailDeliveryEnabled=()=>process.env.EMAIL_DELIVERY_ENABLED==='true';
function provider():EmailProvider{if(!emailDeliveryEnabled())return new DisabledEmailProvider();const name=(process.env.EMAIL_PROVIDER||'').toLowerCase();if(name==='resend'){const key=process.env.EMAIL_PROVIDER_API_KEY||process.env.RESEND_API_KEY||'';const from=process.env.EMAIL_FROM||'';if(key&&from)return new ResendEmailProvider(key,from);}return new DisabledEmailProvider();}
const esc=(v:string)=>v.replace(/[&<>"']/g,(c)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]||c));
export function brandedEmail(input:{heading:string;intro:string;details?:Array<[string,string]>;actionLabel?:string;actionUrl?:string;optionalMarketing?:boolean}){
  const details=input.details?.map(([k,v])=>`<tr><td style="padding:5px 12px 5px 0;color:#64748b;font-size:12px">${esc(k)}</td><td style="padding:5px 0;color:#e2e8f0;font-size:12px">${esc(v)}</td></tr>`).join('')||'';
  const action=input.actionLabel&&input.actionUrl?`<p style="margin:28px 0"><a href="${esc(input.actionUrl)}" style="display:inline-block;padding:12px 18px;border-radius:10px;background:#6d28d9;color:#fff;text-decoration:none;font-weight:700">${esc(input.actionLabel)}</a></p>`:'';
  const settingsUrl=process.env.APP_BASE_URL?`${process.env.APP_BASE_URL.replace(/\/$/,'')}/?screen=settings`:'';
  const preference=input.optionalMarketing?`<p style="margin-top:24px;color:#64748b;font-size:11px">Optional email. ${settingsUrl?`<a href="${esc(settingsUrl)}" style="color:#67e8f9">Manage notification and email preferences</a>`:'Manage notification and email preferences in DevMentor Settings.'}</p>`:'';
  const html=`<!doctype html><html><body style="margin:0;background:#030409;color:#e2e8f0;font-family:Arial,sans-serif"><div style="max-width:620px;margin:auto;padding:36px 20px"><div style="font-size:19px;font-weight:800;color:#fff">DevMentor AI</div><div style="font-size:10px;letter-spacing:2px;color:#22d3ee;margin-top:4px">AI DEVELOPER OPERATING SYSTEM</div><div style="margin-top:28px;padding:28px;border:1px solid #1e293b;border-radius:18px;background:#080b14"><h1 style="font-size:22px;line-height:1.3;margin:0;color:#fff">${esc(input.heading)}</h1><p style="font-size:14px;line-height:1.7;color:#94a3b8">${esc(input.intro)}</p>${details?`<table role="presentation" style="border-collapse:collapse;margin-top:16px">${details}</table>`:''}${action}${preference}</div><p style="margin-top:22px;color:#475569;font-size:11px">— DevMentor AI</p></div></body></html>`;
  const text=[input.heading,input.intro,...(input.details||[]).map(([k,v])=>`${k}: ${v}`),input.actionLabel&&input.actionUrl?`${input.actionLabel}: ${input.actionUrl}`:'',input.optionalMarketing?`Optional email. Manage notification and email preferences${settingsUrl?`: ${settingsUrl}`:' in DevMentor Settings.'}`:'','— DevMentor AI'].filter(Boolean).join('\n\n');
  return {html,text};
}
export async function sendEmail(message:EmailMessage,maxAttempts=2):Promise<{sent:boolean;attempts:number;error?:string}>{let last='';for(let attempt=1;attempt<=maxAttempts;attempt++){try{await provider().send(message);return{sent:true,attempts:attempt};}catch(error:any){last=error?.code==='EMAIL_DISABLED'?'Email delivery unavailable.':String(error?.message||'Email delivery failed.').slice(0,200);if(error?.code==='EMAIL_DISABLED')break;if(attempt<maxAttempts)await new Promise(r=>setTimeout(r,250*attempt));}}return{sent:false,attempts:maxAttempts,error:last};}
