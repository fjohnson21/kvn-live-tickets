import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createTxt180Client} from './sms-txt180.js';
import {smsConnectionStatus} from './sms-model.js';
import {normalizeSmsPhone,smsPermission} from './sms-audiences.js';

const origin='https://one-twenty-two-district-v2.fjohnson.chatgpt.site/';
const hash=s=>createHash('sha256').update(s).digest('hex');
const states=['pending','changes','approved','published','declined'];

function copy(p){
 const business=p.kind==='directory';
 const name=business?'Business listing':'Event organizer';
 const line={
  pending:p.revision?'We received your updates for review.':'We received your application for review.',
  changes:'Please update your application and resubmit.',
  declined:'Your application was declined.',
  approved:'You are approved as an event organizer.',
  published:'Your business listing is now live.'
 }[p.status];
 const subject='122 District | '+name+' '+({pending:'received',changes:'changes requested',declined:'decision',approved:'approved',published:'published'})[p.status];
 const link=p.status==='changes'?'#revise='+p.token:p.status==='published'?'#directory':'#registrations';
 const details=p.status==='pending'?'We aim to respond within 24–48 hours.':p.status==='approved'?'Ticket sales are coming soon.':p.status==='published'?'Your 12 complimentary months start today.':p.feedback;
 const instruction=p.status==='changes'?'Use this private link once to edit your application.':p.status==='published'?'Explore the directory.':'View your submission in the browser you used to apply.';
 return {subject,text:[line,details,instruction,origin+link,'122 District'].join('\n\n'),
 sms:'122 District - '+name+': '+line+(p.status==='pending'?' Allow 24-48 hours.':p.status==='changes'||p.status==='declined'?' See My submissions.':'')+' Reply STOP to opt out.'};
}

export function registerDistrictAlerts(app,{express,verify,dataDir,readStore,env=process.env,fetchImpl=fetch}){
 const settings={...env,TXT180_KEYWORD:'122'};
 const client=createTxt180Client({env:settings,fetchImpl});
 // TXT180 can return code 1000 for a keyword with no contacts.
 // Always check the separate opt-out list before accessing contacts.
 async function contacts(){
  try{return await client.listContacts();}
  catch(e){if(e.providerCode===1000)return [];throw e;}
 }
 const enabled=()=>settings.SMS_PROVIDER==='txt180'&&smsConnectionStatus(settings).sendingEnabled;
 const dir=path.join(dataDir,'district122-alerts');
 // Atomic per-channel reservations survive restarts. Never repeat an uncertain send.
 async function once(key,send){
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  const file=path.join(dir,hash(key));
  try{fs.writeFileSync(file,'unknown',{flag:'wx',mode:0o600});}
  catch(e){if(e.code==='EEXIST')return fs.readFileSync(file,'utf8')||'unknown';throw e;}
  let status='unknown';
  try{status=await send();}catch(e){if(e.outcome==='rejected')status='rejected';}
  fs.writeFileSync(file,status);
  return status;
 }
 async function email(p,key,msg){
  if(!p.mail)return 'off';
  if(!env.RESEND_API_KEY)return 'unconfigured';
  return once(key+'-email',async()=>{
   const res=await fetchImpl('https://api.resend.com/emails',{method:'POST',redirect:'error',signal:AbortSignal.timeout(9000),
    headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':key+'-email'},
    body:JSON.stringify({from:'122 District <122@tickets.kvnlive.com>',to:[p.email],subject:msg.subject,text:msg.text,tags:[{name:'initiative',value:'district122'}]})});
   if(!res.ok)return res.status>=500?'unknown':'rejected';
   return (await res.json()).id?'accepted':'unknown';
  });
 }
 async function sms(p,key,msg){
  if(!p.sms)return 'off';
  if(!enabled())return 'unconfigured';
  const phone=normalizeSmsPhone(p.phone);
  const blocked=()=>smsPermission(readStore(),phone).reason==='opted_out';
  return once(key+'-sms',async()=>{
   if(blocked())return 'opted_out';
   try{
    if((await client.optouts()).some(c=>normalizeSmsPhone(c.phone)===phone))return 'opted_out';
    if(!(await contacts()).some(c=>normalizeSmsPhone(c.phone)===phone))await client.addContact({phone,name:'122 District'});
   }catch{return 'blocked';}
   if(blocked())return 'opted_out';
   const result=await client.sendMessage({to:phone,body:msg.sms});
   return result.status==='accepted'?'accepted':'unknown';
  });
 }
 let last,checking;
 async function inspect(){
  if(last&&Date.now()-last.at<300000)return last;
  if(!checking)checking=(async()=>{
   let sms='unconfigured';
   if(enabled()){
    let step='optouts';
    try{await client.optouts();step='contacts';await contacts();sms='connected';}
    catch(e){sms=step+'_'+(Number.isInteger(e.providerCode)?e.providerCode:'unavailable');}
   }
   return last={at:Date.now(),keyword:'122',sms,email:env.RESEND_API_KEY?'configured':'unconfigured'};
  })().finally(()=>{checking=null;});
  return checking;
 }
 app.post('/api/district122/alerts',express.text({type:'application/json',limit:'8kb'}),async(req,res)=>{
  res.set('Cache-Control','no-store');
  try{
   if(typeof req.body!=='string'||!verify(req.body,req.get('x-time'),req.get('x-signature')))return res.sendStatus(403);
   const p=JSON.parse(req.body);
   if(p.action==='district-alert-health')return res.json(await inspect());
   if(p.action!=='district-alert'||p.keyword!=='122'||!['directory','tix'].includes(p.kind)||!states.includes(p.status)||
    !Number.isSafeInteger(p.id)||p.id<1||!Number.isSafeInteger(p.revision)||p.revision<0||
    (p.kind==='tix'&&p.status==='published')||(p.kind==='directory'&&p.status==='approved')||
    typeof p.mail!=='boolean'||typeof p.sms!=='boolean'||!Number.isSafeInteger(p.consentAt)||p.consentAt<=0||
    (p.mail&&(!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(p.email)||typeof p.email!=='string'))||
    (p.sms&&!normalizeSmsPhone(p.phone))||(p.status==='changes'&&!/^[a-f0-9-]{36}$/.test(p.token)))return res.sendStatus(400);
   const key='d122-'+p.id+'-'+p.revision+'-'+p.status;
   const msg=copy(p);
   const [mail,text]=await Promise.all([email(p,key,msg),sms(p,key,msg)]);
   return res.json({mail,sms:text});
  }catch{return res.sendStatus(503);}
 });
 return inspect;
}
