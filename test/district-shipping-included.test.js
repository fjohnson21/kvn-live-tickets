import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sign,generateKeyPairSync,randomUUID} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {quote,registerDistrict,sessionParams} from '../lib/district-checkout.js';

const address={name:'Sample Buyer',line1:'123 Sample Rd',city:'Atlanta',state:'GA',postal_code:'30303'};
test('included ground keeps exactly the same garment and collection prices',()=>{
 assert.equal(quote({M:1},0).amount,5000);
 assert.equal(quote({'hoodie-M':1},0).amount,8000);
 assert.equal(quote({'hoodie-L':1,S:1},0).amount,12200);
 assert.equal(quote({'hoodie-S':2,M:2,XL:1},0).amount,29400);
 assert.equal(quote({M:1}).amount,5800);
 const s=sessionParams({id:'example',shippingAmount:0,items:quote({M:1},0).items},'cus_example','https://122district.com');
 assert.equal(s.customer,'cus_example');
 assert.equal(s.customer_email,undefined);
 assert.equal(s.shipping_address_collection,undefined);
 assert.equal(s.shipping_options,undefined);
 assert.equal(s.metadata.order_type,'district122');
 assert.equal(s.automatic_tax.enabled,true);
 assert.match(s.success_url,/^https:\/\/122district\.com\//);
});
test('signed included checkout validates destination, retries and payment without altering legacy sessions',async t=>{
 const {publicKey,privateKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
 const dir=mkdtempSync(tmpdir()+'/district-included-');
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 let route,customers=0,sessions=0;
 const app={post(_path,_json,fn){route=fn}};
 const stripeSession={id:'cs_test_122',url:'https://checkout.stripe.com/test',status:'open',payment_status:'unpaid'};
 const stripe={customers:{create:async(params)=>{customers++;assert.equal(params.shipping.address.state,'GA');return {id:'cus_example'}}},checkout:{sessions:{create:async p=>{sessions++;assert.equal(p.customer,'cus_example');Object.assign(stripeSession,{metadata:p.metadata,client_reference_id:p.client_reference_id});return stripeSession;},retrieve:async()=>stripeSession}}};
 const hook=registerDistrict(app,{express:{text:()=>null},stripe,dataDir:dir,signer:publicKey});
 async function request(data){
  const body=JSON.stringify({uid:'test',email:'test@example.org',...data}),stamp=String(Date.now());
  const headers={'x-time':stamp,'x-signature':sign('sha256',Buffer.from(stamp+'.'+body),{key:privateKey,dsaEncoding:'ieee-p1363'}).toString('base64')};
  const response={code:200,set(){},status(code){this.code=code;return this},sendStatus(code){return this.status(code)},json(data){this.data=data;return this}};
  await route({body,get:k=>headers[k]},response);return response;
 }
 const order={action:'create',attempt:randomUUID(),cart:{S:1,L:1},shipping:address,storefront:'https://122district.com'};
 for(const shipping of [{...address,state:'HI',postal_code:'96813'},{...address,state:'AK',postal_code:'99501'},{...address,state:'GA',postal_code:'96813'}]){
  assert.equal((await request({...order,shipping})).code,400);
 }
 assert.equal(sessions,0);
 const first=await request(order);assert.equal(first.code,200);assert.ok(first.data?.id);
 assert.equal(first.data.shippingIncluded,true);
 assert.equal((await request(order)).data.id,first.data.id);
 assert.equal(customers,1);assert.equal(sessions,1);
 const status={action:'status',orderId:first.data.id};
 assert.equal((await request(status)).data.status,'pending');
 Object.assign(stripeSession,{mode:'payment',currency:'usd',payment_status:'paid',status:'complete',amount_subtotal:10000,amount_total:10800,total_details:{amount_shipping:800,amount_tax:0},payment_intent:'pi_test_122',automatic_tax:{status:'complete'}});
 const event={type:'checkout.session.completed',data:{object:stripeSession}};
 assert.throws(()=>hook(event));
 stripeSession.total_details.amount_shipping=0;stripeSession.amount_total=10000;
 assert.equal(hook(event),true);
 assert.equal((await request(status)).data.status,'paid');
});
