import assert from 'node:assert/strict';
import test from 'node:test';
import {buildPodCheckout,createPodCheckout} from '../lib/shop-pod-checkout.js';
import {finalizeShopSession,refundShopOrder} from '../lib/shop-finalize.js';
import {buildShopConfirmation} from '../lib/shop-email.js';

const delivery={name:'Test Buyer',line1:'100 Example Street',city:'Atlanta',state:'GA',postal_code:'30303'};
const rid='12345678-1234-4234-8234-123456789abc';
const bundle={productId:'drop001-bundle',teeSize:'M',hoodieSize:'XL',quantity:1};
function fixture(){
 let store={shopOrders:[],discipleCommissions:[],discipleReversals:[]}, opts, config, customer, sessions=0, customers=0;
 const ship={checkout:{sessions:{create:async(c,o)=>{config=c;opts=o;sessions++;return {id:'cs_test_1',status:'open',url:'https://checkout.stripe.com/pay/example'}},retrieve:async()=>({id:'cs_test_1',status:'open',url:'https://checkout.stripe.com/pay/example'})}},customers:{create:async(c)=>{customer=c;customers++;return {id:'cus_one'}}}};
 const run=createPodCheckout({readStore:()=>structuredClone(store),writeStore:d=>{store=structuredClone(d)},id:()=> 'sho_fixed',stripe:ship});
 return {run,get store(){return store},get config(){return config},get opts(){return opts},get customer(){return customer}, counts:()=>[customers,sessions]};
}

test('locks shipping, prices the verified cart once using the existing KVN Stripe account, and leaves orders unpaid',async()=>{
 const f=fixture(),body={email:'buyer@example.com',shipping:delivery,cart:[bundle],checkoutRequestId:rid};
 const result=await f.run(body);
 assert.equal(result.mode,'hosted');assert.equal(f.store.shopOrders[0].status,'pending');
 assert.equal(f.config.line_items.reduce((sum,item)=>sum+item.quantity*item.price_data.unit_amount,0),7000);
 assert.equal(f.config.shipping_address_collection,undefined);
 assert.equal(f.config.customer_update,undefined);
 assert.equal(f.config.automatic_tax.enabled,true);
 assert.equal(f.config.payment_intent_data.shipping.address.postal_code,'30303');
 assert.deepEqual(f.config.payment_intent_data.shipping,f.customer.shipping);
 assert.equal(f.opts.idempotencyKey,'kvn-pod-session:sho_fixed');
 await f.run(body);assert.deepEqual(f.counts(),[1,1]);
 await assert.rejects(f.run({...body,cart:[{...bundle,teeSize:'L'}]}),/changed/i);
 await assert.rejects(f.run({...body,checkoutRequestId:'bad'}),/checkout/i);
 assert.equal(f.store.shopOrders.length,1);
});

test('rejects excluded destinations before Stripe or a local order',async()=>{
 const f=fixture();
 for(const shipping of [{...delivery,state:'AK'},{...delivery,postal_code:'96701'}]){
  await assert.rejects(f.run({email:'buyer@example.com',shipping,cart:[bundle],checkoutRequestId:rid}),/contiguous/i);
 }
 assert.deepEqual(f.counts(),[0,0]);assert.equal(f.store.shopOrders.length,0);
});

test('a paid POD session preserves the shipping address and does not access collector stock',async()=>{
 const f=fixture();await f.run({email:'buyer@example.com',shipping:delivery,cart:[bundle],checkoutRequestId:rid});
 const store=f.store;let confirmations=0;
 const session={id:'cs_test_1',metadata:{order_id:'sho_fixed'},payment_status:'paid',currency:'usd',amount_subtotal:7000,amount_total:7420,total_details:{amount_tax:420},customer_details:{address:{line1:'Do not ship to billing'},email:'buyer@example.com'}};
 const order=await finalizeShopSession(store,session,{queueConfirmation:async()=>{confirmations++}});
 assert.equal(order.shippingAddress.line1,'100 Example Street');
 assert.equal(order.status,'paid');assert.equal(order.amountTotal,7420);
 assert.deepEqual(order.collectorNumbers,[]);assert.equal(confirmations,1);
 assert.match(buildShopConfirmation({order}).text,/within 48 hours/);
 assert.doesNotMatch(buildShopConfirmation({order}).text,/in time for the event/);
 await finalizeShopSession(store,session,{queueConfirmation:async()=>{confirmations++}});assert.equal(confirmations,1);
 refundShopOrder(store,order.id,{refund:{status:'succeeded',amount:7420,id:'re_test',currency:'usd'}});
 assert.equal(order.status,'refunded');assert.equal(store.shopReservations,undefined);
});
