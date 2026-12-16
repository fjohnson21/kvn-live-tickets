import assert from 'node:assert/strict';
import {expressNotification,expressCopy} from '../lib/luxride-express.js';
import {createLuxrideNotifications} from '../lib/luxride-notifications.js';
import {smsEncoding} from '../lib/sms-model.js';
const r={id:'f44ce1e8-347c-4f86-8a21-2440641d50b9',event:'pending',direction:'to',terminal:'south',expires:Date.now()+600000,name:'Test',email:'test@example.com',phone:'9195551234',address:'Test address',passengers:1,luggage:'0',smsConsent:false};
for(const event of ['pending','accepted','declined','canceled'])for(const owner of [false,true]){const c=expressCopy(expressNotification({...r,event}),owner);assert.ok(!c.text.includes('Booking confirmed'));assert.equal(smsEncoding(c.sms).segments,1);assert.equal(smsEncoding(c.sms).encoding,'GSM-7');}
assert.throws(()=>expressNotification({...r,event:'paid'}));assert.throws(()=>expressNotification({...r,smsConsent:true}));
let state={},emails=[],texts=[];
const env={RESEND_API_KEY:'test',LUXRIDE_OWNER_EMAIL:'owner@example.com',LUXRIDE_OWNER_PHONE:'7045551234',SMS_PROVIDER:'txt180',TXT180_API_KEY:'test',TXT180_ACCOUNT_ID:'123',TXT180_SHORT_CODE:'7045559876',TXT180_KEYWORD:'test',TXT180_SMS_SENDING_ENABLED:'true'};
const service=createLuxrideNotifications({readStore:()=>state,writeStore:s=>state=s,env,txtClient:{listContacts:async()=>[],optouts:async()=>[],addContact:async()=>{},sendMessage:async b=>{texts.push(b);return {sid:'test'}}},fetchImpl:async(u,o)=>{emails.push(JSON.parse(o.body));return Response.json({id:'test'})}});
assert.equal((await service.inspect()).expressSupported,true);
const p=expressNotification(r);await service.send(p);await service.send(p);assert.equal(emails.length,2);assert.equal(texts.length,1);assert.ok(texts[0].body.includes('New Express request'));
await service.send(expressNotification({...r,event:'accepted'}));assert.equal(emails.length,4);assert.equal(texts.length,2);assert.ok(emails[2].text.includes('pay before'));
console.log('PASS Express event validation, single-segment texts, owner alerts without rider consent, acceptance copy, event deduplication.');

// Isolated regression fixtures: no live credentials, network, or persistent store.
import {test} from 'node:test';
import {createHmac} from 'node:crypto';
import {registerLuxrideBridge} from '../lib/luxride-bridge.js';
import {recordSmsConsent,smsPermission} from '../lib/sms-audiences.js';
const riderPhone='+19195550101',ownerPhone='+17045550102';
const consentAt='2026-12-10T12:00:00.000Z';
const optedIn={...r,phone:riderPhone,smsConsent:true,smsConsentedAt:consentAt,smsDisclosureVersion:'luxride-transactional-1'};
function fixture(){
 let store={};
 const calls={sms:[],email:[],contacts:[],stops:[],stripe:0};
 const control={stops:[],failure:null,lookupFailure:false};
 const config={...env,LUXRIDE_OWNER_PHONE:ownerPhone,LUXRIDE_OWNER_SMS_CONSENT_AT:consentAt};
 const options={readStore:()=>store,writeStore:s=>{store=s;},env:config,
  txtClient:{listContacts:async()=>calls.contacts,optouts:async()=>{calls.stops.push(true);if(control.lookupFailure)throw Error('lookup failed');return control.stops;},addContact:async c=>{calls.contacts.push(c);},sendMessage:async b=>{calls.sms.push(b);if(b.to===riderPhone&&control.failure)throw control.failure;return {sid:'synthetic-'+calls.sms.length};}},
  fetchImpl:async(url,o)=>{assert.equal(url,'https://api.resend.com/emails');calls.email.push(JSON.parse(o.body));return Response.json({id:'synthetic-'+calls.email.length});}};
 return {calls,control,config,store:()=>store,service:createLuxrideNotifications(options),restart:()=>createLuxrideNotifications(options)};
}
const eventPayload=event=>expressNotification({...optedIn,event});
const riderCalls=f=>f.calls.sms.filter(m=>m.to===riderPhone);

test('Express opted-in rider: provider acceptance, consent evidence and duplicate protection',async()=>{
 const f=fixture(),p=eventPayload('pending');
 const [a,b]=await Promise.all([f.service.send(p),f.service.send(p)]);
 assert.deepEqual(a,b);
 assert.equal(a.riderSms.status,'accepted');assert.ok(a.riderSms.messageId);assert.equal(a.riderSms.deliveryVerified,false);
 assert.equal(riderCalls(f).length,1);assert.equal(f.calls.sms.length,2);assert.equal(f.calls.email.length,2);
 assert.deepEqual(riderCalls(f)[0],{to:riderPhone,body:expressCopy(p).sms,attemptId:'luxride-'+p.id});
 assert.match(riderCalls(f)[0].body,/Reply STOP/);
 assert.deepEqual(f.store().luxrideNotifications[p.id+':sms:rider'].consent,{purpose:'booking_updates',phone:riderPhone,version:'luxride-transactional-1',at:consentAt});
 assert.equal(smsPermission(f.store(),riderPhone).eligible,false);
 assert.equal((f.store().sms?.consentEvents||[]).length,0);
 await f.restart().send(p);assert.equal(riderCalls(f).length,1);assert.equal(f.calls.email.length,2);
 await assert.rejects(f.service.send({...p,name:'Changed'}),/content changed/);
 const accepted=await f.service.send(eventPayload('accepted'));
 assert.equal(accepted.riderSms.status,'accepted');assert.equal(riderCalls(f).length,2);
 assert.match(riderCalls(f)[1].body,/Payment still required/);
 assert.match(f.calls.email[2].text,/No reservation is confirmed until payment is verified/);
});

test('Express consent evidence is required and no opt-in means no rider SMS',async()=>{
 for(const change of [{smsConsentedAt:undefined},{smsConsentedAt:'invalid'},{smsDisclosureVersion:undefined},{smsDisclosureVersion:'wrong'}])assert.throws(()=>expressNotification({...optedIn,...change}),/SMS consent required/);
 const f=fixture();const result=await f.service.send(expressNotification({...optedIn,smsConsent:false}));
 assert.equal(result.riderSms.status,'not_requested');assert.equal(riderCalls(f).length,0);assert.equal(f.calls.contacts.some(c=>c.phone===riderPhone),false);assert.equal(result.ownerSms.status,'accepted');
});

for(const source of ['local','provider'])test('Express subsequent '+source+' opt-out suppresses later rider events',async()=>{
 const f=fixture();await f.service.send(eventPayload('pending'));assert.equal(riderCalls(f).length,1);
 if(source==='local')recordSmsConsent(f.store(),{id:'synthetic-stop',scopeId:'kvn',purpose:'marketing',phone:riderPhone,action:'withdraw',source:'synthetic',evidence:'STOP',disclosureVersion:'test-1',occurredAt:'2026-12-10T12:01:00.000Z'});
 else f.control.stops=[{phone:'9195550101'}];
 for(const event of ['accepted','canceled']){
  const p=eventPayload(event),result=await f.service.send(p);
  assert.equal(result.riderSms.status,'opted_out');assert.equal(result.ownerSms.status,'accepted');assert.equal(result.riderEmail.status,'accepted');
  assert.equal(f.store().luxrideNotifications[p.id+':sms:rider'].status,'opted_out');
  await f.restart().send(p);
 }
 assert.equal(riderCalls(f).length,1);
});

test('Express provider failures fail closed and ambiguous submissions never auto-resend',async()=>{
 const f=fixture(),p=eventPayload('pending');f.control.lookupFailure=true;
 let result=await f.service.send(p);assert.equal(result.riderSms.status,'failed');assert.equal(f.calls.sms.length,0);assert.equal(f.calls.contacts.length,0);
 f.control.lookupFailure=false;f.control.failure=Object.assign(Error('rejected'),{outcome:'rejected',providerCode:400});
 result=await f.service.send(p);assert.equal(result.riderSms.status,'failed');assert.equal(result.riderSms.providerCode,400);assert.equal(riderCalls(f).length,1);
 f.control.failure=Error('unknown outcome');result=await f.service.send(p);assert.equal(result.riderSms.status,'needs_review');assert.equal(riderCalls(f).length,2);
 f.control.failure=null;result=await f.restart().send(p);assert.equal(result.riderSms.status,'needs_review');assert.equal(riderCalls(f).length,2);assert.equal(f.calls.email.length,2);
});

test('Express signed bridge authenticates requests and preserves payment gate',async()=>{
 const f=fixture(),secret='synthetic-bridge-secret-not-for-production';let handler;
 const booking={...optedIn,sessionId:'cs_test_synthetic',amount:6500,pilot:false,journey:{airport:'ATL',legs:[{date:'2026-12-15',time:'08:00',direction:'to',address:'Synthetic pickup'}]}};
 const session={metadata:{product:'luxride',luxride_order:booking.id},payment_status:'unpaid',currency:'usd',amount_total:booking.amount,customer_email:booking.email};
 // Capture the actual route handler; no HTTP listener, Stripe client or timer.
 registerLuxrideBridge({get(){},post(path,raw,fn){assert.equal(path,'/api/luxride/payments');handler=fn;}},{express:{raw:()=>()=>{}},stripe:{checkout:{sessions:{retrieve:async()=>{f.calls.stripe++;return session;}}}},notifications:f.service,env:{LUXRIDE_BRIDGE_SECRET:secret}});
 const body=JSON.stringify({action:'notify_express',request:optedIn});
 const ts=String(Math.floor(Date.now()/1000));
 const sign=(value,time=ts)=>createHmac('sha256',secret).update(time+'.'+value).digest('hex');
 async function invoke(value,signature,timestamp=ts){let status=200,data;const res={status(n){status=n;return this;},json(v){data=v;return this;},set(){return this;}};await handler({body:Buffer.from(value),headers:{'x-luxride-timestamp':timestamp,'x-luxride-signature':signature}},res);return {status,data};}
 assert.equal((await invoke(body,undefined)).status,401);
 assert.equal((await invoke(body,'0'.repeat(64))).status,401);
 assert.equal((await invoke(body+' ',sign(body))).status,401);
 const stale=String(Number(ts)-301);assert.equal((await invoke(body,sign(body,stale),stale)).status,401);
 assert.equal(f.calls.sms.length,0);assert.equal(f.calls.email.length,0);assert.deepEqual(f.store(),{});
 const invalid=JSON.stringify({action:'notify_express',request:{...optedIn,smsConsentedAt:null}});
 assert.equal((await invoke(invalid,sign(invalid))).status,400);
 const paid=JSON.stringify({action:'notify',booking});
 assert.equal((await invoke(paid,sign(paid))).status,400);assert.equal(f.calls.stripe,1);assert.equal(f.calls.email.length,0);assert.equal(f.calls.sms.length,0);
 const good=await invoke(body,sign(body));assert.equal(good.status,200);assert.equal(good.data.notifications.riderSms.status,'accepted');assert.equal(f.calls.stripe,1);
 assert.equal((await invoke(body,sign(body))).status,200);assert.equal(riderCalls(f).length,1);
 session.payment_status='paid';
 const confirmed=await invoke(paid,sign(paid));assert.equal(confirmed.status,200);assert.equal(confirmed.data.notifications.riderSms.status,'accepted');
 assert.match(f.calls.email[2].text,/Booking confirmed/);assert.equal(f.calls.stripe,2);
});
