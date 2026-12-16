import test from 'node:test';
import assert from 'node:assert/strict';
import {createPayPalPartnership} from '../lib/paypal-partnership.js';
const input={amount:50000,level:'kingdom',name:'Partner',email:'partner@example.com',checkoutRequestId:'550e8400-e29b-41d4-a716-446655440000'};
function setup(){let store={donations:[]},captures=0,receipts=0;const client={create:async d=>({id:'ORDER1',url:'https://www.paypal.com/checkoutnow?token=ORDER1'}),get:async()=>({id:'ORDER1',status:'APPROVED'}),capture:async()=>{captures++;return {id:'ORDER1',status:'COMPLETED',purchase_units:[{custom_id:store.donations[0].id,amount:{value:'500.00',currency_code:'USD'},payments:{captures:[{id:'CAP1',status:'COMPLETED',amount:{value:'500.00',currency_code:'USD'}}]}}]};}};const service=createPayPalPartnership({readStore:()=>structuredClone(store),writeStore:s=>{store=s;},client,sendReceipt:async()=>{receipts++;return {status:'sent'};}});return {service,client,store:()=>store,counts:()=>({captures,receipts})};}
test('creates one pending package and reuses checkout for duplicate request',async()=>{const x=setup();const a=await x.service.checkout(input);const b=await x.service.checkout(input);assert.equal(a.url,b.url);assert.equal(x.store().donations.length,1);assert.equal(x.store().donations[0].status,'pending');assert.equal(x.store().donations[0].paymentProvider,'paypal');await assert.rejects(x.service.checkout({...input,amount:75000}),/changed/);});
test('enforces package minimum and exact fixed amounts',async()=>{const x=setup();for(const body of [{...input,amount:49999},{...input,level:'community',amount:25000},{...input,amount:NaN}])await assert.rejects(x.service.checkout(body));assert.equal(x.store().donations.length,0);});
test('capture requires matching private return key and records payment once',async()=>{const x=setup();await x.service.checkout(input);const d=x.store().donations[0];await assert.rejects(x.service.complete('ORDER1','wrong'),/Invalid/);await x.service.complete('ORDER1',d.paypalReturnKey);await x.service.complete('ORDER1',d.paypalReturnKey);assert.equal(x.store().donations[0].status,'paid');assert.deepEqual(x.counts(),{captures:1,receipts:1});});
test('pending or mismatched capture never becomes paid',async()=>{for(const status of ['PENDING','COMPLETED']){const x=setup();await x.service.checkout(input);const d=x.store().donations[0];x.client.capture=async()=>({id:'ORDER1',status:'COMPLETED',purchase_units:[{custom_id:d.id,payments:{captures:[{id:'CAP1',status,amount:{value:'1.00',currency_code:'USD'}}]}}]});await assert.rejects(x.service.complete('ORDER1',d.paypalReturnKey));assert.equal(x.store().donations[0].status,'pending');assert.equal(x.counts().receipts,0);}});
test('uncertain capture is recovered from authoritative order without a second capture',async()=>{const x=setup();await x.service.checkout(input);const d=x.store().donations[0],original=x.client.capture;x.client.get=()=>original();await x.service.complete('ORDER1',d.paypalReturnKey);assert.equal(x.counts().captures,1);assert.equal(x.store().donations[0].paypalCaptureId,'CAP1');});
import {createPayPalClient,registerPayPalPartnership} from '../lib/paypal-partnership.js';
import express from 'express';
test('client uses live endpoint, fixed amount and stable create/capture keys',async()=>{const calls=[];const client=createPayPalClient({env:{PAYPAL_ENVIRONMENT:'live',PAYPAL_CLIENT_ID:'public-test',PAYPAL_CLIENT_SECRET:'test-only'},fetchImpl:async(url,init)=>{calls.push({url,init});return Response.json(url.endsWith('/token')?{access_token:'fake',expires_in:300}:url.endsWith('/capture')?{status:'COMPLETED'}:{id:'ORDER1',links:[{rel:'payer-action',href:'https://www.paypal.com/checkoutnow?token=ORDER1'}]});}});await client.create({id:'don-test',program:'kingdom-outreach',amount:75000,paypalReturnKey:'key'});await client.capture('ORDER1','don-test');assert.equal(calls.length,3);assert.ok(calls.every(c=>c.url.startsWith('https://api-m.paypal.com/')));const order=JSON.parse(calls[1].init.body);assert.equal(order.purchase_units[0].amount.value,'750.00');assert.equal(order.payment_source.paypal.experience_context.landing_page,'GUEST_CHECKOUT');assert.equal(calls[1].init.headers['PayPal-Request-Id'],'don-test');assert.equal(calls[2].init.headers['PayPal-Request-Id'],'cap-don-test');});
test('disabled integration falls through; enabled incomplete integration fails closed; forged webhook rejected',async t=>{const app=express();app.use(express.json());const env={};registerPayPalPartnership(app,{env,readStore:()=>({donations:[]}),writeStore:()=>{},client:{verifyWebhook:async()=>false}});app.post('/api/donations/checkout',(req,res)=>res.json({provider:'stripe'}));const server=app.listen(0);t.after(()=>server.close());const url='http://127.0.0.1:'+server.address().port;const post=path=>fetch(url+path,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});assert.equal((await (await post('/api/donations/checkout')).json()).provider,'stripe');env.PARTNERSHIP_PAYMENT_PROVIDER='paypal';assert.equal((await post('/api/donations/checkout')).status,503);assert.equal((await post('/api/donations/paypal/webhook')).status,400);});
test('verified refund links match the original capture and prevent re-fulfillment',async t=>{let store={donations:[{id:'don-refund',paymentProvider:'paypal',paypalOrderId:'ORDER1',paypalCaptureId:'CAP1',status:'paid',paypalReturnKey:'key'}]};const app=express();app.use(express.json());registerPayPalPartnership(app,{env:{},readStore:()=>structuredClone(store),writeStore:s=>{store=s;},client:{verifyWebhook:async()=>true}});const server=app.listen(0);t.after(()=>server.close());const r=await fetch('http://127.0.0.1:'+server.address().port+'/api/donations/paypal/webhook',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:'WH1',event_type:'PAYMENT.CAPTURE.REFUNDED',resource:{id:'REFUND1',links:[{rel:'up',href:'https://api.paypal.com/v2/payments/captures/CAP1'}]}})});assert.equal(r.status,200);assert.equal(store.donations[0].status,'payment_review');});
test('webhook setup reuses the exact KVN endpoint and repairs event subscriptions',async()=>{const calls=[];const client=createPayPalClient({env:{PAYPAL_ENVIRONMENT:'live',PAYPAL_CLIENT_ID:'public',PAYPAL_CLIENT_SECRET:'test-only'},fetchImpl:async(url,init)=>{calls.push({url,init});if(url.endsWith('/token'))return Response.json({access_token:'fake',expires_in:300});if(init.method==='PATCH')return new Response(null,{status:204});return Response.json({webhooks:[{id:'WH-KVN',url:'https://kvn-live-tickets.onrender.com/api/donations/paypal/webhook',event_types:[{name:'PAYMENT.CAPTURE.COMPLETED'}]},{id:'OTHER',url:'https://other.example/webhook'}]});}});assert.equal(await client.ensureWebhook(),'WH-KVN');assert.equal(calls.filter(c=>c.init.method==='POST').length,1);assert.ok(calls.some(c=>c.init.method==='PATCH'&&c.url.endsWith('/WH-KVN')));});
test('webhook setup creates a notification endpoint when none matches',async()=>{let created;const client=createPayPalClient({env:{PAYPAL_ENVIRONMENT:'live',PAYPAL_CLIENT_ID:'public',PAYPAL_CLIENT_SECRET:'test-only'},fetchImpl:async(url,init)=>{if(url.endsWith('/token'))return Response.json({access_token:'fake',expires_in:300});if(init.method==='GET')return Response.json({webhooks:[]});created=JSON.parse(init.body);return Response.json({id:'NEW-WH'});}});assert.equal(await client.ensureWebhook(),'NEW-WH');assert.equal(created.url,'https://kvn-live-tickets.onrender.com/api/donations/paypal/webhook');assert.ok(created.event_types.some(t=>t.name==='CHECKOUT.ORDER.APPROVED'));});
import {normalizePartnership,publicFoundingMembers} from '../lib/paypal-partnership.js';
test('founder requires minimum and size, saves fulfillment and recognition',async()=>{
 assert.throws(()=>normalizePartnership({...input,level:'founding',amount:99999,shirtSize:'L'}),/minimum/);
 assert.throws(()=>normalizePartnership({...input,level:'founding',amount:100000}),/size/);
 assert.throws(()=>normalizePartnership({...input,level:'custom',amount:100000,shirtSize:'bad'}),/size/);
 const x=setup();await x.service.checkout({...input,level:'founding',amount:125000,shirtSize:'2XL',websiteRecognition:true,websiteUrl:'https://example.com',logoUrl:'javascript:bad'});
 const d=x.store().donations[0];assert.equal(d.partnershipLevel,'founding');assert.equal(d.shirtSize,'2XL');assert.equal(d.shirtFulfillment,'on-site-pickup');assert.equal(d.logoUrl,'');
 assert.deepEqual(publicFoundingMembers(x.store()),[]);
 const paid={...d,status:'paid'};const list=publicFoundingMembers({donations:[paid,{...paid,anonymous:true},{...paid,paymentAttention:{}},{...paid,websiteRecognition:false}]});
 assert.deepEqual(list,[{name:'Partner',logoUrl:'',websiteUrl:'https://example.com/'}]);assert.ok(!JSON.stringify(list).includes('partner@example.com'));
 assert.equal(normalizePartnership({...input,amount:100000,shirtSize:'M',anonymous:true,websiteRecognition:true}).websiteRecognition,false);
});

const guest={amount:50000,level:'custom',checkoutMode:'paypal-guest',checkoutRequestId:input.checkoutRequestId};
test('custom guest gift gets contact only from verified payment and stays private',async()=>{
 const x=setup(), capture=x.client.capture;
 x.client.capture=async()=>({...await capture(),payment_source:{paypal:{email_address:'Donor@example.org',name:{given_name:'Test',surname:'Donor'}}}});
 await x.service.checkout({...guest,email:'forged@example.org',websiteRecognition:true});
 const pending=x.store().donations[0];
 assert.equal(pending.email,'');
 await x.service.complete('ORDER1',pending.paypalReturnKey);
 await x.service.complete('ORDER1',pending.paypalReturnKey);
 const gift=x.store().donations[0];
 assert.equal(gift.name,'Test Donor');
 assert.equal(gift.email,'donor@example.org');
 assert.equal(gift.anonymous,true);
 assert.deepEqual(x.counts(),{captures:1,receipts:1});
});
test('missing payer email never sends a receipt to a placeholder',async()=>{
 const x=setup();
 await x.service.checkout(guest);
 await x.service.complete('ORDER1',x.store().donations[0].paypalReturnKey);
 assert.equal(x.store().donations[0].status,'paid');
 assert.equal(x.counts().receipts,0);
});
test('guest mode retains limits and requires a request ID, no public founder recognition',()=>{
 for(const amount of [199,200.5,1000001])assert.throws(()=>normalizePartnership({...guest,amount}));
 assert.throws(()=>normalizePartnership({...guest,checkoutRequestId:''}));
 assert.throws(()=>normalizePartnership({...guest,level:'kingdom'}));
 assert.equal(normalizePartnership({...guest,amount:100000,websiteRecognition:true}).websiteRecognition,false);
});
