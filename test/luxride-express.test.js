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
