import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,sign,generateKeyPairSync,randomUUID} from 'node:crypto';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:http';
import Stripe from 'stripe';
import {quote,registerDistrict,sessionParams} from '../lib/district-checkout.js';
import {buildShopCheckoutSession} from '../lib/shop-checkout.js';

const address={name:'Sample Buyer',line1:'123 Sample Rd',city:'Atlanta',state:'GA',postal_code:'30303'};
const normalized={name:'Sample Buyer',address:{line1:'123 Sample Rd',city:'Atlanta',state:'GA',postal_code:'30303',country:'US'}};
const legacyBrand={display_name:'122 District',icon:{type:'url',url:'https://122district.com/logo.png'},button_color:'#111111',background_color:'#ffffff',border_style:'rectangular'};
const brand={...legacyBrand,logo:{type:'url',url:'https://122district.com/logo.png'}};
const version='2026-02-25.clover';
const storefront='https://122district.com';
const email='buyer@example.test';
const bundle={'hoodie-M':1,L:1};
const rejection={type:'StripeInvalidRequestError',statusCode:400,param:'branding_settings[icon][url]'};

function fixture(t,provider={}){
 const {publicKey,privateKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
 const dir=mkdtempSync(join(tmpdir(),'district-branding-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 let route;
 const customers=[],creates=[],retrieves=[],sessions=new Map();
 const stripe={accounts:{retrieve:async()=>({id:'acct_synthetic'})},tax:{settings:{retrieve:async()=>({status:'pending',livemode:false,status_details:{pending:{missing_fields:['head_office']}}})}},customers:{create:async(params,options)=>{
  customers.push(structuredClone({params,options}));return {id:'cus_synthetic'};
 }},checkout:{sessions:{
  create:async(params,options)=>{
   const call=structuredClone({params,options});creates.push(call);
   if(provider.create)await provider.create(call,creates.length);
   const s={id:'cs_'+params.client_reference_id,url:'https://checkout.stripe.com/test',status:'open',payment_status:'unpaid',metadata:params.metadata,client_reference_id:params.client_reference_id};
   sessions.set(s.id,s);return s;
  },
  retrieve:async id=>{retrieves.push(id);assert.ok(sessions.has(id));return sessions.get(id)}
 }}};
 const hook=registerDistrict({post(_path,_text,fn){route=fn}},{express:{text:()=>null},stripe:provider.stripe||stripe,dataDir:dir,signer:publicKey});
 async function request(data,stamp=String(Date.now())){
  const body=JSON.stringify({uid:'buyer',email,...data});
  const headers={'x-time':stamp,'x-signature':sign('sha256',Buffer.from(stamp+'.'+body),{key:privateKey,dsaEncoding:'ieee-p1363'}).toString('base64')};
  const res={code:200,set(){},status(code){this.code=code;return this},sendStatus(code){return this.status(code)},json(data){this.data=data;return this}};
  await route({body,get:k=>headers[k]},res);return res;
 }
 const create=(cart=bundle,extra={})=>({action:'create',attempt:randomUUID(),cart,shipping:address,storefront,...extra});
 const file=id=>join(dir,'district122-orders',id+'.json');
 const stored=id=>JSON.parse(readFileSync(file(id),'utf8'));
 function seedV1(input){
  const included=input.shipping!==undefined;
  const data=quote(input.cart,included?0:800);
  const identity=included?['buyer',input.attempt,data.items,'ground-included',normalized,storefront,email]:['buyer',input.attempt,data.items];
  const id='d122_'+createHash('sha256').update(JSON.stringify(identity)).digest('hex');
  const order={...data,id,uid:'buyer',buyerEmail:email,status:'pending',created:Date.now(),checkoutBranding:'district-v1',...(included?{shipping:normalized,shippingAmount:0,storefront}:{})};
  mkdirSync(join(dir,'district122-orders'),{recursive:true});
  writeFileSync(file(id),JSON.stringify(order));
  return id;
 }
 return {request,create,customers,creates,retrieves,sessions,hook,stored,file,dir,seedV1};
}
function total(params){
 return params.line_items.reduce((sum,item)=>sum+item.quantity*item.price_data.unit_amount,0)
  +(params.shipping_options?.[0].shipping_rate_data.fixed_amount.amount||0);
}

test('new shipping-inclusive branded District checkouts keep server-owned totals and customer/tax configuration',async t=>{
 const f=fixture(t);
 for(const [cart,expected] of [[{M:1},5000],[{'hoodie-L':1},8000],[bundle,12200],[{'hoodie-S':2,M:2,XL:1},29400]]){
  const input=f.create(cart);
  const first=await f.request(input);
  assert.equal(first.code,200);assert.equal(first.data.shippingIncluded,true);
  const {id}=first.data;
  const {params,options}=f.creates.at(-1);
  assert.deepEqual(params.branding_settings,brand);
  assert.equal(f.stored(id).checkoutBranding,'district-v2');
  assert.deepEqual(options,{idempotencyKey:id,apiVersion:version});
  const {branding_settings,...unbranded}=params;
  assert.deepEqual(unbranded,sessionParams(f.stored(id),'cus_synthetic',storefront));
  assert.equal(total(params),expected);
  assert.equal(params.customer,'cus_synthetic');
  assert.equal(params.customer_email,undefined);
  assert.equal(params.shipping_address_collection,undefined);
  assert.equal(params.shipping_options,undefined);
  assert.deepEqual(params.automatic_tax,{enabled:true});
  assert.ok(params.line_items.every(item=>item.price_data.tax_behavior==='exclusive'));
  assert.equal(params.billing_address_collection,'required');
  assert.equal(params.success_url,storefront+'/?district_paid='+id+'#drop');
  assert.equal(params.cancel_url,storefront+'/?district_cancel='+id+'#drop');
  assert.deepEqual(params.payment_intent_data.metadata,{order_type:'district122',order_id:id});
  assert.deepEqual(f.customers.at(-1),{params:{email,name:normalized.name,shipping:normalized},options:{idempotencyKey:'district-customer:'+id}});
  assert.deepEqual(f.stored(id).shipping,normalized);
  const before=[f.customers.length,f.creates.length];
  assert.deepEqual((await f.request(input)).data,first.data);
  assert.deepEqual([f.customers.length,f.creates.length],before);
 }
});

test('invalid destination or signature cannot reach customer or branded session creation',async t=>{
 const f=fixture(t);
 for(const shipping of [null,{...address,state:'AK',postal_code:'99501'},{...address,state:'HI',postal_code:'96813'},{...address,country:'CA'},{...address,postal_code:'96813'},{...address,line1:''}]){
  assert.equal((await f.request(f.create(bundle,{shipping}))).code,400);
 }
 assert.equal((await f.request(f.create(),'0')).code,403);
 assert.equal((await f.request(f.create({...bundle,price:1}))).code,400);
 assert.equal(f.customers.length,0);assert.equal(f.creates.length,0);
});

test('branded included payment still requires matching order, amounts, completed tax and paid status',async t=>{
 const f=fixture(t);
 const {data:{id}}=await f.request(f.create());
 const session=f.sessions.values().next().value;
 const valid={...session,mode:'payment',currency:'usd',payment_status:'paid',status:'complete',amount_subtotal:12200,amount_total:13054,total_details:{amount_shipping:0,amount_tax:854},payment_intent:'pi_synthetic',automatic_tax:{status:'complete'}};
 const event=object=>({type:'checkout.session.completed',data:{object}});
 for(const invalid of [
  {...valid,amount_subtotal:13000},
  {...valid,amount_total:13854,total_details:{amount_shipping:800,amount_tax:854}},
  {...valid,amount_total:12200},
  {...valid,currency:'eur'},
  {...valid,id:'cs_other'},
  {...valid,client_reference_id:'wrong'},
  {...valid,payment_intent:null},
  {...valid,status:'open'},
  {...valid,automatic_tax:{status:'requires_location_inputs'}}
 ]){
  assert.throws(()=>f.hook(event(invalid)),/Unverified district payment/);
  assert.equal(f.stored(id).status,'pending');
 }
 assert.equal(f.hook(event({...valid,payment_status:'unpaid'})),true);
 assert.equal(f.stored(id).status,'pending');
 assert.equal(f.hook(event({...valid,metadata:{order_type:'apparel'}})),false);
 assert.equal(f.hook(event(valid)),true);
 const paid=f.stored(id);
 assert.equal(paid.status,'paid');assert.equal(paid.amountTotal,13054);assert.equal(paid.tax,854);
 assert.deepEqual(paid.shipping,normalized);
 assert.equal(f.hook(event(valid)),true);
 assert.deepEqual(f.stored(id),paid);
 assert.equal((await f.request({action:'status',orderId:id,uid:'other'})).code,404);
});

test('previous v1 orders preserve the original same-key fallback across an interrupted response',async t=>{
 const f=fixture(t,{create:async(_call,n)=>{if(n===1)throw rejection;if(n===2)throw Error('synthetic timeout')}});
 const input=f.create();
 f.seedV1(input);
 assert.equal((await f.request(input)).code,503);
 assert.equal(f.creates.length,2);
 const [first,fallback]=f.creates;
 const id=first.options.idempotencyKey;
 const {branding_settings,...original}=first.params;
 assert.deepEqual(branding_settings,legacyBrand);
 assert.deepEqual(fallback,{params:original,options:{idempotencyKey:id}});
 assert.equal(f.stored(id).checkoutBranding,'default');
 const again=await f.request(input);
 assert.equal(again.code,200);assert.equal(again.data.id,id);
 assert.deepEqual(f.creates[2],fallback);
 assert.deepEqual(f.customers[0],f.customers[1]);
 assert.equal(total(f.creates[2].params),12200);
 assert.equal(f.creates[2].params.customer,'cus_synthetic');
 assert.deepEqual(f.creates[2].params.automatic_tax,{enabled:true});
 await f.request(input);assert.equal(f.creates.length,3);
});

test('new v2 orders never switch to shared branding on a definitive logo or icon rejection',async t=>{
 for(const param of ['branding_settings[logo][url]','branding_settings[icon][url]','branding_settings.display_name']){
  const f=fixture(t,{create:async(_call,n)=>{if(n===1)throw {...rejection,param}}});
  const input=f.create();
  const rejected=await f.request(input);
  assert.equal(rejected.code,503);
  assert.deepEqual(rejected.data,{error:'unavailable'});
  assert.equal(f.creates.length,1);
  const first=f.creates[0];
  const id=first.options.idempotencyKey;
  assert.deepEqual(first.params.branding_settings,brand);
  assert.equal(f.stored(id).checkoutBranding,'district-v2');
  assert.equal(f.stored(id).session,undefined);
  assert.equal(f.stored(id).status,'pending');
  const retry=await f.request(input);
  assert.equal(retry.code,200);
  assert.equal(retry.data.id,id);
  assert.equal(f.creates.length,2);
  assert.deepEqual(f.creates[1],first);
  assert.deepEqual(f.customers[0],f.customers[1]);
  assert.equal(total(first.params),12200);
  assert.deepEqual(first.params.automatic_tax,{enabled:true});
  assert.equal((await f.request(input)).code,200);
  assert.equal(f.creates.length,2);
 }
});

test('new compatibility checkout without an address retains $8 shipping and v2 branding',async t=>{
 const f=fixture(t);
 const result=await f.request(f.create(bundle,{shipping:undefined}));
 assert.equal(result.code,200);
 assert.equal(result.data.shippingIncluded,undefined);
 const {params,options}=f.creates[0];
 assert.deepEqual(params.branding_settings,brand);
 assert.equal(options.apiVersion,version);
 assert.equal(f.stored(result.data.id).checkoutBranding,'district-v2');
 assert.equal(total(params),13000);
 assert.equal(params.shipping_options[0].shipping_rate_data.fixed_amount.amount,800);
 assert.equal(f.customers.length,0);
});

test('signed owner-only readiness reports merchant identity, mode and tax missing fields without creating records',async t=>{
 const f=fixture(t);
 assert.equal((await f.request({action:'readiness'})).code,403);
 const result=await f.request({action:'readiness',email:'frank@kingdomalliancepartners.com'});
 assert.equal(result.code,200);
 assert.equal(result.data.tax,'pending');
 assert.equal(result.data.stripeAccountId,'acct_synthetic');
 assert.equal(result.data.livemode,false);
 assert.deepEqual(result.data.taxMissingFields,['head_office']);
 assert.equal(result.data.brandingRevision,'district-v2');
 assert.equal(f.customers.length,0);
 assert.equal(f.creates.length,0);
 assert.equal((await f.request({action:'readiness',email:'frank@kingdomalliancepartners.com'},'0')).code,403);
});

test('ambiguous, unrelated and idempotency failures never downgrade branding or change the request',async t=>{
 for(const error of [Error('timeout'),{...rejection,statusCode:500},{...rejection,param:'customer'},{...rejection,param:'branding_settings_unrelated'},{...rejection,type:'StripeIdempotencyError'}]){
  const f=fixture(t,{create:async()=>{throw error}});
  const input=f.create();
  assert.equal((await f.request(input)).code,503);assert.equal(f.creates.length,1);
  assert.equal((await f.request(input)).code,503);assert.equal(f.creates.length,2);
  assert.deepEqual(f.creates[0],f.creates[1]);
  assert.equal(f.stored(f.creates[0].options.idempotencyKey).checkoutBranding,'district-v2');
 }
});

test('historical $8 orders reuse existing sessions or the original create request without repricing or branding changes',async t=>{
 const f=fixture(t);
 const input=f.create(bundle,{shipping:undefined});
 const data=quote(bundle);
 const id='d122_'+createHash('sha256').update(JSON.stringify(['buyer',input.attempt,data.items])).digest('hex');
 const order={...data,id,uid:'buyer',buyerEmail:email,status:'pending',created:Date.now()};
 mkdirSync(join(f.dir,'district122-orders'));
 writeFileSync(f.file(id),JSON.stringify(order));
 // A historical order with an interrupted create uses the exact pre-release request.
 const first=await f.request(input);
 assert.equal(first.code,200);assert.equal(first.data.id,id);
 assert.deepEqual(f.creates,[{params:sessionParams(order),options:{idempotencyKey:id}}]);
 assert.equal(total(f.creates[0].params),13000);
 assert.deepEqual(f.creates[0].params.shipping_address_collection,{allowed_countries:['US']});
 assert.equal(f.creates[0].params.shipping_options[0].shipping_rate_data.fixed_amount.amount,800);
 assert.equal(f.customers.length,0);
 // Existing sessions are retrieved without a replacement; old records retain the $8 payment rules.
 const before=readFileSync(f.file(id),'utf8');
 assert.deepEqual((await f.request(input)).data,first.data);
 assert.equal(f.creates.length,1);assert.equal(f.retrieves.length,1);
 assert.equal(readFileSync(f.file(id),'utf8'),before);
 const s={...f.sessions.values().next().value,mode:'payment',currency:'usd',payment_status:'paid',status:'complete',amount_subtotal:12200,amount_total:13000,total_details:{amount_shipping:800,amount_tax:0},payment_intent:'pi_legacy',automatic_tax:{status:'complete'},shipping_details:normalized};
 assert.throws(()=>f.hook({type:'checkout.session.completed',data:{object:{...s,amount_total:12200,total_details:{amount_shipping:0,amount_tax:0}}}}),/Unverified district payment/);
 assert.equal(f.hook({type:'checkout.session.completed',data:{object:s}}),true);
 assert.equal(f.stored(id).amountTotal,13000);
 const paid=readFileSync(f.file(id),'utf8');
 assert.equal((await f.request(input)).data.paid,true);
 assert.equal(readFileSync(f.file(id),'utf8'),paid);
});

test('previous v1 compatibility checkout without a validated address retains $8 shipping, even on branding fallback',async t=>{
 const f=fixture(t,{create:async(_call,n)=>{if(n===1)throw rejection}});
 const input=f.create(bundle,{shipping:undefined});
 f.seedV1(input);
 const result=await f.request(input);
 assert.equal(result.code,200);assert.equal(result.data.shippingIncluded,undefined);
 const [branded,fallback]=f.creates;
 assert.deepEqual(branded.params.branding_settings,legacyBrand);
 assert.equal(branded.options.apiVersion,version);
 const {branding_settings,...original}=branded.params;
 assert.deepEqual(fallback,{params:original,options:{idempotencyKey:result.data.id}});
 assert.equal(total(original),13000);
 assert.deepEqual(original.shipping_address_collection,{allowed_countries:['US']});
 assert.equal(original.shipping_options[0].shipping_rate_data.fixed_amount.amount,800);
 assert.deepEqual(original.automatic_tax,{enabled:true});
 assert.equal(f.customers.length,0);
});

test('pre-release included orders without a stored session retain the same customer and session parameters',async t=>{
 const f=fixture(t);
 const input=f.create();
 const data=quote(bundle,0);
 const id='d122_'+createHash('sha256').update(JSON.stringify(['buyer',input.attempt,data.items,'ground-included',normalized,storefront,email])).digest('hex');
 const order={...data,id,uid:'buyer',buyerEmail:email,status:'pending',created:Date.now(),shipping:normalized,shippingAmount:0,storefront};
 mkdirSync(join(f.dir,'district122-orders'));
 writeFileSync(f.file(id),JSON.stringify(order));
 assert.equal((await f.request(input)).code,200);
 assert.deepEqual(f.creates,[{params:sessionParams(order,'cus_synthetic',storefront),options:{idempotencyKey:id}}]);
 assert.equal(total(f.creates[0].params),12200);
});

test('Stripe SDK wire capture: District branding version and shipping do not leak into KVN',async t=>{
 const received=[];
 const server=createServer(async(req,res)=>{
  let body='';for await(const chunk of req)body+=chunk;
  received.push({path:req.url,version:req.headers['stripe-version'],key:req.headers['idempotency-key'],params:Object.fromEntries(new URLSearchParams(body))});
  res.setHeader('content-type','application/json');
  res.end(JSON.stringify(req.url==='/v1/customers'?{id:'cus_wire'}:{id:'cs_wire',url:'https://checkout.stripe.com/test',status:'open',payment_status:'unpaid'}));
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>new Promise(resolve=>server.close(resolve)));
 const stripe=new Stripe('sk_test_synthetic_only',{host:'127.0.0.1',port:server.address().port,protocol:'http',maxNetworkRetries:0,apiVersion:'2024-12-18.acacia'});
 const kvn=buildShopCheckoutSession({id:'kvn_test',buyerEmail:email,items:[{name:'KVN shirt',size:'M',quantity:1,unitAmount:2999}],shippingAmount:500});
 await stripe.checkout.sessions.create(kvn,{idempotencyKey:'kvn-before'});
 const f=fixture(t,{stripe});
 const {code,data}=await f.request(f.create());
 assert.equal(code,200);
 await stripe.checkout.sessions.create(kvn,{idempotencyKey:'kvn-after'});
 const [before,customer,district,after]=received;
 assert.equal(received.length,4);
 assert.equal(customer.path,'/v1/customers');
 assert.equal(customer.version,before.version);assert.equal(customer.key,'district-customer:'+data.id);
 assert.equal(customer.params['shipping[address][state]'],'GA');
 assert.equal(district.version,version);assert.equal(district.key,data.id);
 assert.equal(district.params['branding_settings[display_name]'],'122 District');
 assert.equal(district.params['branding_settings[icon][url]'],brand.icon.url);
 assert.equal(district.params['branding_settings[logo][url]'],brand.logo.url);
 assert.equal(district.params['branding_settings[logo][type]'],'url');
 assert.equal(district.params['branding_settings[button_color]'],brand.button_color);
 assert.equal(district.params['branding_settings[background_color]'],brand.background_color);
 assert.equal(district.params['branding_settings[border_style]'],brand.border_style);
 assert.equal(district.params['line_items[0][price_data][unit_amount]'],'12200');
 assert.equal(district.params['automatic_tax[enabled]'],'true');
 assert.equal(district.params.customer,'cus_wire');
 assert.ok(!Object.keys(district.params).some(k=>k.startsWith('shipping_options')||k.startsWith('shipping_address_collection')));
 assert.deepEqual(after.params,before.params);
 assert.equal(after.version,before.version);
 assert.equal(before.params['metadata[order_type]'],'apparel');
 assert.ok(!Object.keys(before.params).some(k=>k.startsWith('branding_settings')));
});

