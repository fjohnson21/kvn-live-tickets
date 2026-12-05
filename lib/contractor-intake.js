import {csvCell} from './report.js';
import {ZipWriter,Uint8ArrayWriter,TextReader} from '@zip.js/zip.js';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {get, fail, digest, currentMailedReceipt} from './performance-agreements.js';
import {W9_REVISION, validateElectronicW9, renderElectronicW9Pdf} from './electronic-w9.js';

const api='/api/contractor-intake';
const INVITE_TTL=7*86400000, SETUP_TTL=60*60000, CODE_TTL=10*60000;
const PDF_LIMIT=4*1024*1024, PDF_BASE64_LIMIT=4*Math.ceil(PDF_LIMIT/3);
const origin='https://kvn-live-tickets.onrender.com';
const allowed=new Set([origin,'https://kvnlive.com','https://www.kvnlive.com']);
export const authorization='I authorize Kingdom Vibe, Inc. to credit the account provided for payments due under this agreement. I confirm I am authorized to use this account.';
const time=()=>new Date().toISOString();
const keyName='KV_CONTRACTOR_VAULT_KEY_V1';
function key(env){const k=Buffer.from(env[keyName]||'','base64');if(k.length!==32)throw fail('Encrypted intake is unavailable.',503);return k}
export function seal(value,k,id){const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',k,iv);cipher.setAAD(Buffer.from(id));const bytes=Buffer.concat([cipher.update(JSON.stringify(value),'utf8'),cipher.final()]);return {version:1,iv:iv.toString('base64'),tag:cipher.getAuthTag().toString('base64'),data:bytes.toString('base64')}}
export function unseal(v,k,id){const cipher=crypto.createDecipheriv('aes-256-gcm',k,Buffer.from(v.iv,'base64'));cipher.setAAD(Buffer.from(id));cipher.setAuthTag(Buffer.from(v.tag,'base64'));return JSON.parse(Buffer.concat([cipher.update(Buffer.from(v.data,'base64')),cipher.final()]).toString())}
function payees(d){return [...d.agreements,...(d.financeVendors||[])]}
function getPayee(d,id){return d.financeVendors?.find(v=>v.id===id)||get(d,id)}
function basis(a){return a.vendorApproval?.hash||a.acceptance?.hash||currentMailedReceipt(a)?.hash}
function signed(a){if(a.vendorApproval?.actor && !a.revokedAt && a.vendorApproval.email===a.email)return a;
if(a.revokedAt||!a.email||!(a.acceptance?.email?.toLowerCase()===a.email.toLowerCase()||currentMailedReceipt(a)))throw fail('A signed agreement with a matching payee email is required.',409);return a}
function findPayee(d,t){if(typeof t!=='string'||!/^[a-f0-9]{64}$/.test(t))throw fail('Invalid or expired setup link.',403);const a=payees(d).find(a=>a.intake?.tokenHash===digest(t));if(!a||a.intake.expires<=Date.now()||a.intake.hash!==basis(a))throw fail('Invalid or expired setup link.',403);return signed(a)}
function validateDeposit(p){
 const routing=String(p.routing||''),acct=String(p.account||'');
 if(!/^\d{9}$/.test(routing)||/^0+$/.test(routing)||[...routing].reduce((n,v,i)=>n+Number(v)*[3,7,1][i%3],0)%10!==0)throw fail('Check the nine-digit ABA routing number.');
 if(!/^\d{4,17}$/.test(acct)||acct!==p.confirmAccount||!['Checking','Savings'].includes(p.type))throw fail('Check account type and enter matching account numbers.');
 for(const field of ['holder','signature'])if(typeof p[field]!=='string'||!p[field].trim()||p[field].length>150)throw fail('Enter the account holder and your full name.');
 if(p.usPerson!==true||p.consent!==true)throw fail('Confirm the direct deposit authorization.');
 return {routing,account:acct,type:p.type,holder:p.holder.trim(),signature:p.signature.trim(),authorization,submittedAt:time()};
}
export function validate(p){
 const deposit=validateDeposit(p);
 if(p.completedW9!==true)throw fail('Confirm that the uploaded W-9 is complete and signed.');
 if(typeof p.pdf!=='string'||p.pdf.length>PDF_BASE64_LIMIT||!/^[A-Za-z0-9+/]+=*$/.test(p.pdf))throw fail('Upload a completed W-9 PDF up to 4 MiB.');
 const pdf=Buffer.from(p.pdf,'base64');if(pdf.length>PDF_LIMIT||pdf.subarray(0,5).toString()!=='%PDF-'||!pdf.subarray(-1024).includes(Buffer.from('%%EOF')))throw fail('Upload a complete W-9 PDF.');
 return {...deposit,pdf:p.pdf,form:'Payee-supplied signed W-9'};
}
export function registerContractorIntake(app,{auth,owner,store,dir,env=process.env,send}){
 const vault=path.join(dir,'contractor-vault-v1');
 app.get(api+'/ready',(q,s)=>{s.set('Cache-Control','no-store');try{key(env);if(!env.OWNER_EMAIL||!env.RESEND_API_KEY)throw Error();s.json({ready:true})}catch{s.status(503).json({ready:false})}});
 const challenges=new Map();
 const esignOn=()=>env.KV_INTAKE_ESIGN_W9_ENABLED==='1';
 const esignDisclosureVersion='kv-form-w9-march-2024-esign-v1';
 const w9AAD=(a,recordId)=>'kv-intake-w9:'+a.id+':'+basis(a)+':'+recordId;
 function prune(map){for(const [k,v] of map)if(v.expires<=Date.now())map.delete(k)}
 function route(url,admin,fn){app.post((admin?'/api/performance-agreements/finance':api)+url,...(admin?[auth,owner]:[]),async(q,s)=>{s.set({'Cache-Control':'no-store, private','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'});try{
 if(!allowed.has(q.headers.origin)||q.headers['sec-fetch-site']==='cross-site'||!q.is('application/json'))throw fail('Open the portal directly.',403);
 key(env);await fn(q,s);
 }catch(e){s.status(e.statusCode||500).json({error:e.statusCode?e.message:'Operation unavailable. Please try again.'})}})}
 async function mailCode(id,to,subject){prune(challenges);const prior=challenges.get(id);if(prior&&Date.now()-prior.sent<60000)throw fail('Please wait one minute before requesting another code.',429);
 const code=String(crypto.randomInt(10000000,100000000));const c={hash:digest(code),sent:Date.now(),expires:Date.now()+600000,tries:0};challenges.set(id,c);
 const result=await send({to,subject,text:'Your one-time KV Live verification code is '+code+'. It expires in ten minutes.',key:crypto.randomUUID()});if(result.status!=='accepted')throw fail('Verification email could not be confirmed.',503)}
 function verify(id,code){prune(challenges);const c=challenges.get(id);if(!c||++c.tries>5||!crypto.timingSafeEqual(Buffer.from(c.hash),Buffer.from(digest(String(code)))))throw fail('Invalid or expired verification code.',403);challenges.delete(id)}
 const finance=q=>'finance:'+digest(q.sessionToken)+':'+q.body.id;
 const state=a=>a.intake?.submittedAt?'Received for finance review':a.intake?.review?'Tax review requested':a.intake?.expires>Date.now()?'Setup link active':'Awaiting setup';
 const vendorSummary=({id,name,email,eventKey,amount})=>({id,name,email,eventKey,amount});
 route('/report-settings',true,(q,s)=>{
  s.json({enabled:store.read().depositReportsEnabled===true});
 });
 route('/set-report-enabled',true,(q,s)=>{
  const {enabled}=q.body;
  if(typeof enabled!=='boolean')throw fail('Choose a report setting.');
  store.mutate(d=>{d.depositReportsEnabled=enabled});
  s.json({enabled});
 });
 function submittedRows(){
  const d=store.read();
  if(!d.depositReportsEnabled)throw fail('Activate deposit reports first.',409);
  return payees(d).filter(a=>a.intake?.submittedAt).map(a=>({
   ...vendorSummary(a),source:a.vendorApproval?'Vendor':'Agreement',
   submittedAt:a.intake.submittedAt,available:!!a.intake.record&&!a.revokedAt
  })).sort((a,b)=>b.submittedAt.localeCompare(a.submittedAt));
 }
 route('/deposit-report',true,(q,s)=>s.json({rows:submittedRows(),generatedAt:time()}));
 route('/email-deposit-report',true,async(q,s)=>{
  const {eventKey,requestId}=q.body;
  if(typeof eventKey!=='string'||eventKey.length>100||typeof requestId!=='string'||!/^[0-9a-f-]{36}$/i.test(requestId))throw fail('Invalid report request.');
  if(!env.OWNER_EMAIL)throw fail('Owner email is unavailable.',503);
  const rows=submittedRows().filter(row=>!eventKey||row.eventKey===eventKey);
  const columns=['Payee','Email','Event','Payee type','Recorded amount (USD)','Form received (UTC)'];
  const lines=[columns,...rows.map(r=>[r.name,r.email,r.eventKey,r.source,r.amount,r.submittedAt])];
  const csv=lines.map(line=>line.map(csvCell).join(',')).join('\r\n');
  const mail=await send({to:env.OWNER_EMAIL,subject:'KV Live payment deposit report',text:'Attached are '+rows.length+' submitted payment setup forms in CSV format for '+(eventKey||'all events')+'. The report records form receipt.',key:'deposit-report-'+requestId,attachments:[{filename:'kv-live-deposit-submissions.csv',content:Buffer.from(csv).toString('base64')}]});
  if(mail.status!=='accepted')throw fail(mail.error||'Email provider did not confirm acceptance.',502);
  s.json({recipient:env.OWNER_EMAIL,count:rows.length,messageId:mail.messageId});
 });
 function bankReportScope(q){
  const event=q.body.eventKey;
  if(typeof event!=='string'||!event.trim()||event.length>100)throw fail('Choose one event.');
  if(!env.OWNER_EMAIL)throw fail('Owner email is unavailable.',503);
  const data=store.read();
  if(!data.depositReportsEnabled)throw fail('Activate deposit reports first.',409);
  const records=payees(data).filter(a=>a.eventKey===event&&a.intake?.submittedAt)
   .sort((a,b)=>b.intake.submittedAt.localeCompare(a.intake.submittedAt));
  if(!records.length)throw fail('No submitted forms for this event.',404);
  for(const a of records){
   signed(a);
   if(!a.intake.record||a.intake.hash!==basis(a))throw fail('A payment packet requires individual finance review.',409);
  }
  const selection=records.map(a=>[a.id,a.intake.record,basis(a),a.email]);
  const challenge='bank-report:'+digest(JSON.stringify([q.sessionToken,env.OWNER_EMAIL,event,selection]));
  return {event,records,challenge};
 }
 route('/bank-report-code',true,async(q,s)=>{
  const {event,records,challenge}=bankReportScope(q);
  await mailCode(challenge,env.OWNER_EMAIL,'Finance verification for '+event+' bank-detail export ('+records.length+' payees)');
  s.json({count:records.length});
 });
 route('/email-bank-report',true,async(q,s)=>{
  const {event,records,challenge}=bankReportScope(q);
  verify(challenge,q.body.code);
  const lines=[['Payee','Email','Event','Payee type','Recorded amount (USD)','Form received (UTC)','Account holder','Account type','ABA routing number','Account number']];
  for(const a of records){
   const packet=unseal(JSON.parse(fs.readFileSync(path.join(vault,a.intake.record+'.json'),'utf8')),key(env),a.id);
   if(packet.id!==a.id||packet.agreementHash!==basis(a)||packet.email.toLowerCase()!==a.email.toLowerCase()||!packet.holder||!packet.type||!/^\d{9}$/.test(packet.routing)||!/^\d{4,17}$/.test(packet.account))throw fail('A payment packet requires individual finance review.',409);
   lines.push([a.name,a.email,event,a.vendorApproval?'Vendor':'Agreement',a.amount,packet.submittedAt,packet.holder,packet.type,packet.routing,packet.account]);
  }
  const csv=lines.map(row=>row.map(csvCell).join(',')).join('\r\n');
  const password=crypto.randomBytes(20).toString('base64url');
  const zip=new ZipWriter(new Uint8ArrayWriter(),{password,useWebWorkers:false});
  await zip.add('KV-Live-bank-details.csv',new TextReader(csv),{level:0,encryptionStrength:3});
  const content=Buffer.from(await zip.close()).toString('base64');
  if(bankReportScope(q).challenge!==challenge)throw fail('Payment packets changed. Request a new code.',409);
  store.mutate(d=>{for(const a of records){const intake=getPayee(d,a.id).intake;(intake.accessHistory??=[]).push({at:time(),actor:q.user.id,action:'verified-bank-csv-export'})}});
  const mail=await send({to:env.OWNER_EMAIL,subject:'KV Live bank details — '+event,text:'The encrypted archive contains the verified bank-detail CSV for '+records.length+' payees. Use the password displayed in your Command Center. When importing into a spreadsheet, set both bank number columns to Text to preserve all digits.',key:crypto.randomUUID(),attachments:[{filename:'KV-Live-bank-details.zip',content}]});
  if(mail.status!=='accepted')throw fail(mail.error||'Email provider did not confirm acceptance.',502);
  s.json({password,count:records.length,recipient:env.OWNER_EMAIL});
 });
 route('/vendors',true,(q,s)=>s.json((store.read().financeVendors||[]).map(vendorSummary)));
 route('/approve-vendor',true,(q,s)=>{
  const field=(key,max)=>{const v=q.body[key];if(typeof v!=='string'||!v.trim()||v.length>max)throw fail('Invalid vendor '+key);return v.trim()};
  const name=field('name',150),email=field('email',254).toLowerCase(),eventKey=field('eventKey',100),amount=field('amount',12),reason=field('reason',500);
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!/^\d+(?:\.\d{1,2})?$/.test(amount)||Number(amount)<=0)throw fail('Check the vendor email and honorarium.');
  const record=store.mutate(d=>{
   if(payees(d).some(a=>a.email?.toLowerCase()===email&&a.eventKey===eventKey&&!a.revokedAt))throw fail('A payee already exists for this email and event.',409);
   const id=crypto.randomUUID(),at=time(),actor=q.user.id;
   const v={id,name,email,eventKey,amount,vendorApproval:{email,actor,at,reason,hash:digest(JSON.stringify([id,name,email,eventKey,amount,reason,actor,at]))}};
   (d.financeVendors??=[]).push(v);return vendorSummary(v);
  });s.json(record);
 });
 route('/status',true,(q,s)=>{const a=signed(getPayee(store.read(),q.body.id));s.json({status:state(a),received:!!a.intake?.submittedAt,at:a.intake?.submittedAt})});
 route('/invite',true,(q,s)=>{
  if(!env.RESEND_API_KEY||!env.OWNER_EMAIL)throw fail('Finance email verification is not configured.',503);
  const token=crypto.randomBytes(32).toString('hex'),expires=Date.now()+INVITE_TTL;
  store.mutate(d=>{const a=signed(getPayee(d,q.body.id));if(a.intake?.submittedAt)throw fail('Instructions already received.',409);
   const prior=a.intake,now=Date.now(),issue={tokenHash:digest(token),hash:basis(a),expires,issuedBy:q.user.id,issuedAt:time()};
   if(prior?.hash===basis(a)&&prior.expires>now&&prior.setupW9)issue.setupW9=prior.setupW9;
   a.intake=issue});
  s.json({url:origin+'/contractor-payment.html#'+token,expiresAt:new Date(expires).toISOString()});
 });
 const codeHash=(invite,code)=>crypto.createHmac('sha256',key(env)).update('kv-contractor-otp:'+invite+':'+code).digest('hex');
 route('/code',false,async(q,s)=>{
  const code=String(crypto.randomInt(10000000,100000000)),now=Date.now(),attempt=crypto.randomUUID();
  const delivery=store.mutate(d=>{
   const a=findPayee(d,q.body.token), intake=a.intake;
   if(intake.setupCode&&now-intake.setupCode.sent<60000)throw fail('Please wait one minute before requesting another code.',429);
   intake.setupCode={hash:codeHash(intake.tokenHash,code),sent:now,expires:Math.min(now+CODE_TTL,intake.expires),tries:0,attempt};
   return {id:a.id,to:a.email};
  });
  let result;
  try{result=await send({to:delivery.to,subject:'KV Live contractor payment setup code',text:'Your one-time KV Live verification code is '+code+'. It expires in ten minutes.',key:attempt})}catch{}
  if(result?.status==='failed') {
   store.mutate(d=>{const a=getPayee(d,delivery.id);if(a.intake?.setupCode?.attempt===attempt)delete a.intake.setupCode});
   throw fail('The verification email could not be sent. Please try again.',503);
  }
  if(result?.status!=='accepted')throw fail('Email delivery could not be confirmed. If a code arrives, you can still use it. Otherwise wait one minute and request a new code.',503);
  s.json({ok:true});
 });
 route('/verify',false,(q,s)=>{
  const token=crypto.randomBytes(32).toString('hex'),now=Date.now();
  const verified=store.mutate(d=>{
   const a=findPayee(d,q.body.token),i=a.intake,c=i.setupCode;
   if(!c||c.expires<=now||c.tries>=5)return null;
   c.tries++;
   const provided=codeHash(i.tokenHash,String(q.body.code||''));
   if(!crypto.timingSafeEqual(Buffer.from(c.hash),Buffer.from(provided)))return null;
   delete i.setupCode;
   const expires=Math.min(now+SETUP_TTL,i.expires);
   i.setupSession={hash:digest(token),invite:i.tokenHash,expires,verificationId:crypto.randomUUID(),verifiedAt:new Date(now).toISOString()};
   return {name:a.name,event:a.eventKey,expiresAt:new Date(expires).toISOString(),w9EsignEnabled:esignOn(),w9Signed:!!i.setupW9,w9SignedAt:i.setupW9?.signedAt||null};
  });
  if(!verified)throw fail('Invalid or expired verification code.',403);
  s.json({session:token,...verified,authorization});
 });
 function session(q,d,receiptOnly=false){
  const token=q.body.session;
  if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))throw fail('Verify your email again.',403);
  const h=digest(token), now=Date.now();
  const a=payees(d).find(a=>{const x=receiptOnly?a.intake?.receiptSession:a.intake?.setupSession;return x?.hash===h&&x.expires>now});
  if(!a)throw fail('Verify your email again.',403);
  signed(a);const i=a.intake;
  if(i.hash!==basis(a)||(!receiptOnly&&(i.tokenHash!==i.setupSession.invite||i.expires<=now)))throw fail('Request a fresh setup link.',403);
  return a;
 }
 route('/w9',false,(q,s)=>{
  if(!esignOn())throw fail('Electronic W-9 is not active. Use the signed PDF option.',409);
  const received=store.mutate(d=>{
   const a=session(q,d),i=a.intake;
   if(i.setupW9)return {ok:true,w9Signed:true,w9SignedAt:i.setupW9.signedAt};
   if(!i.setupSession.verificationId||!i.setupSession.verifiedAt)throw fail('Verify your email again before electronically signing Form W-9.',403);
   if(q.body.w9?.electronicConsent!==true)throw fail('Confirm your consent to electronic Form W-9 signing.');
   const w9=validateElectronicW9(q.body.w9);
   const signedAt=time(),recordId=crypto.randomUUID();
   const audit={recordId,signedAt,verificationId:i.setupSession.verificationId,verifiedAt:i.setupSession.verifiedAt,
    verificationMethod:'one-time code sent to the payee email',payeeId:a.id,payeeEmail:a.email,agreementHash:basis(a),
    consentVersion:esignDisclosureVersion,formRevision:W9_REVISION,entry:'electronic W-9 certification and signature'};
   const printable=Buffer.from(renderElectronicW9Pdf(w9,{signedAt,recordId}));
   if(printable.subarray(0,5).toString()!=='%PDF-'||printable.length>PDF_LIMIT)throw Error('Unable to render signed W-9');
   const saved={audit,w9,pdf:printable.toString('base64'),documentHash:digest(printable)};
   i.setupW9={recordId,signedAt,record:seal(saved,key(env),w9AAD(a,recordId))};
   return {ok:true,w9Signed:true,w9SignedAt:signedAt};
  });
  s.json(received);
 });
 const receiptResponse=i=>({ok:true,received:true,submittedAt:i.submittedAt,receiptId:i.receiptId,emailStatus:i.receiptEmail?.status==='accepted'?'accepted':'pending'});
 route('/review',false,(q,s)=>{store.mutate(d=>{const a=session(q,d);a.intake.review=time();delete a.intake.tokenHash;delete a.intake.setupSession;delete a.intake.setupCode});s.json({ok:true})});
 route('/submit',false,async(q,s)=>{
  const d=store.read();
  let previous;
  try{previous=session(q,d,true)}catch{}
  if(previous)return s.json(receiptResponse(previous.intake));
  const a=session(q,d),record=crypto.randomUUID(),receiptId=crypto.randomUUID();
  if(q.body.w9Method!=null&&!['upload','electronic'].includes(q.body.w9Method))throw fail('Choose a Form W-9 submission method.');
  let data,w9Id;
  if(q.body.w9Method==='electronic'){
   if(!a.intake.setupW9)throw fail('Complete and sign your Form W-9 before authorizing direct deposit.',409);
   const w=a.intake.setupW9,saved=unseal(w.record,key(env),w9AAD(a,w.recordId));
   if(saved.audit.agreementHash!==basis(a)||saved.audit.payeeId!==a.id||saved.audit.payeeEmail!==a.email||saved.audit.recordId!==w.recordId||
    digest(Buffer.from(saved.pdf,'base64'))!==saved.documentHash)throw fail('The signed Form W-9 could not be verified. Contact finance.',409);
   w9Id=w.recordId;
   data={...validateDeposit(q.body),pdf:saved.pdf,form:'Electronically signed W-9',w9Audit:{...saved.audit,documentHash:saved.documentHash}};
  }else data=validate(q.body);
  const file=path.join(vault,record+'.json');
  fs.mkdirSync(vault,{recursive:true,mode:0o700});
  fs.writeFileSync(file,JSON.stringify(seal({...data,id:a.id,agreementHash:basis(a),email:a.email},key(env),a.id)),{flag:'wx',mode:0o600});
  let received;
  try{received=store.mutate(next=>{
   const payee=session(q,next),i=payee.intake;
   if(w9Id&&i.setupW9?.recordId!==w9Id)throw fail('The signed Form W-9 changed. Verify your email again.',409);
   const receiptSession={hash:i.setupSession.hash,expires:i.setupSession.expires};
   Object.assign(i,{record,submittedAt:data.submittedAt,receiptId,receiptSession,receiptEmail:{status:'pending'}});
   delete i.tokenHash;delete i.setupSession;delete i.setupCode;delete i.setupW9;
   return receiptResponse(i);
  })}catch(e){fs.unlinkSync(file);throw e}
  if(env.KV_INTAKE_RECEIPTS_ENABLED==='1'){
   let mail;
   try{mail=await send({to:a.email,subject:'KV Live payment setup received',text:'We received your signed W-9 and direct deposit authorization. Your submission is pending finance review. This confirms receipt only; it does not mean payment was approved or sent. Receipt reference: '+receiptId+'.\n\nKV Production Team',key:'kv-intake-receipt-'+receiptId})}catch{}
   if(mail?.status==='accepted'){
    received.emailStatus='accepted';
    try{store.mutate(next=>{const i=getPayee(next,a.id).intake;if(i?.receiptId===receiptId)i.receiptEmail={status:'accepted',messageId:mail.messageId||null,at:time()}})}catch{}
   }
  }
  s.json(received);
 });
 route('/finance-code',true,async(q,s)=>{const a=signed(getPayee(store.read(),q.body.id));if(!a.intake?.record)throw fail('No submission available.',404);if(!env.OWNER_EMAIL)throw fail('Finance verification email is not configured.',503);await mailCode(finance(q),env.OWNER_EMAIL,'KV Live finance access code');s.json({ok:true})});
 route('/read',true,(q,s)=>{const a=signed(getPayee(store.read(),q.body.id));verify(finance(q),q.body.code);if(!a.intake?.record)throw fail('No submission available.',404);const value=unseal(JSON.parse(fs.readFileSync(path.join(vault,a.intake.record+'.json'),'utf8')),key(env),a.id);store.mutate(d=>{const x=getPayee(d,a.id);x.intake.accessHistory??=[];x.intake.accessHistory.push({at:time(),actor:q.user.id})});s.json(value)});
}
