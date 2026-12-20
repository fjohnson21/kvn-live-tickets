import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sign,generateKeyPairSync,randomUUID} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import express from 'express';
import {buildShopCheckoutSession} from '../lib/shop-checkout.js';
import {createDistrictSession,quote,registerDistrict,sessionParams} from '../lib/district-checkout.js';

test('District prices are server-owned, with one shipping charge and a discount per pair',()=>{
 for(const [cart,amount] of [[{L:1},5800],[{'hoodie-M':1},8800],[{'hoodie-L':1,S:1},13000],[{'hoodie-S':2,M:2,XL:1},30200]]){
  const q=quote(cart);assert.equal(q.amount,amount);
  const s=sessionParams({...q,id:'test'});
  assert.equal(s.line_items.reduce((n,i)=>n+i.quantity*i.price_data.unit_amount,800),amount);
  assert.equal(s.shipping_options[0].shipping_rate_data.fixed_amount.amount,800);
  assert.equal(s.metadata.order_type,'district122');assert.equal(s.automatic_tax.enabled,true);
  assert.deepEqual(s.shipping_address_collection.allowed_countries,['US']);
 }
 for(const c of [{},{'3XL':1},{L:-1},{L:1.5},{M:1,price:1},{M:100,L:1}])assert.throws(()=>quote(c))
});
test('Signed store requests, duplicate protection, payment verification and isolation',async t=>{
 const {publicKey,privateKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
 const dir=mkdtempSync(tmpdir()+'/district-test-'),app=express();
 const session={id:'cs_test',url:'https://checkout.stripe.com/test',status:'open',payment_status:'unpaid'};
 let calls=0;
 const stripe={checkout:{sessions:{create:async(p,opts)=>{calls++;assert.equal(opts.idempotencyKey,p.client_reference_id);Object.assign(session,{metadata:p.metadata,client_reference_id:p.client_reference_id});return session},retrieve:async()=>session}}};
 const hook=registerDistrict(app,{express,stripe,dataDir:dir,signer:publicKey});
 const srv=app.listen(0,'127.0.0.1');await new Promise(r=>srv.once('listening',r));
 t.after(()=>{srv.close();rmSync(dir,{recursive:true,force:true})});
 const request=(data,stamp=String(Date.now()))=>{
  const body=JSON.stringify({uid:'u',email:'test@example.org',...data});
  return fetch('http://127.0.0.1:'+srv.address().port+'/api/district122',{method:'POST',body,headers:{'content-type':'application/json','x-time':stamp,'x-signature':sign('sha256',Buffer.from(stamp+'.'+body),{key:privateKey,dsaEncoding:'ieee-p1363'}).toString('base64')}})
 };
 const d={action:'create',attempt:randomUUID(),cart:{M:1}};
 assert.equal((await request(d,'0')).status,403);
 const {id}=await (await request(d)).json();assert.ok(id);
 await request(d);assert.equal(calls,1);
 const status={action:'status',orderId:id};
 assert.equal((await request({...status,uid:'other'})).status,404);
 assert.equal((await request({action:'orders'})).status,403);
 assert.equal((await (await request(status)).json()).status,'pending');
 const event={type:'checkout.session.completed',data:{object:session}};
 assert.equal(hook({type:event.type,data:{object:{metadata:{order_type:'apparel'}}}}),false);
 Object.assign(session,{mode:'payment',payment_status:'paid',status:'complete',currency:'usd',amount_subtotal:5000,amount_total:1,total_details:{amount_tax:230,amount_shipping:800},payment_intent:'pi_test',shipping_details:{address:{country:'US',line1:'Test'}},automatic_tax:{status:'complete'}});
 assert.throws(()=>hook(event));
 session.amount_total=6030;hook(event);hook(event);
 assert.equal((await (await request(status)).json()).status,'paid');
 const {orders}=await (await request({action:'orders',email:'frank@kingdomalliancepartners.com'})).json();
 assert.equal(orders.length,1);assert.equal(orders[0].amountTotal,6030);
});

test('District branding stays on the District session only',async()=>{
 const order={...quote({'hoodie-L':1,M:1}),id:'district-test'};
 const kvn=buildShopCheckoutSession(order);
 const stripe={checkout:{sessions:{create:async (params,options)=>({params,options})}}};
 const {params,options}=await createDistrictSession(stripe,order);
 assert.deepEqual(options,{idempotencyKey:order.id,apiVersion:'2026-02-25.clover'});
 assert.equal(params.branding_settings.display_name,'122 District');
 assert.deepEqual(params.branding_settings.icon,{type:'url',url:'https://122district.com/logo.png'});
 assert.equal(params.branding_settings.button_color,'#111111');
 assert.equal(kvn.branding_settings,undefined);
 assert.deepEqual(buildShopCheckoutSession(order),kvn);
});

test('only a rejected branding field permits fallback, using the same order key',async()=>{
 const order={...quote({M:1}),id:'district-fallback'};
 const rejection={type:'StripeInvalidRequestError',statusCode:400,param:'branding_settings[icon][url]'};
 const calls=[];
 const stripe={checkout:{sessions:{create:async (params,options)=>{
  calls.push(structuredClone({params,options}));
  if(calls.length===1)throw rejection;
  return {id:'cs_ok'};
 }}}};
 assert.equal((await createDistrictSession(stripe,order)).id,'cs_ok');
 assert.equal(calls.length,2);
 const {branding_settings,...original}=calls[0].params;
 assert.ok(branding_settings);
 assert.deepEqual(calls[1],{params:original,options:{idempotencyKey:order.id}});
 for(const err of [new Error('timeout'),{...rejection,param:'line_items'},{...rejection,statusCode:500}]){
  let attempts=0;
  stripe.checkout.sessions.create=async()=>{attempts++;throw err};
  await assert.rejects(createDistrictSession(stripe,order),e=>e===err);
  assert.equal(attempts,1);
 }
});
