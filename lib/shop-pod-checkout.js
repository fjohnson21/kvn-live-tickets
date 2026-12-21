import {createHash} from 'node:crypto';
import {normalizePrintOnDemand,POD_PROGRAM} from './shop-pod.js';
import {normalizeDropShippingAddress} from './shop-pod-address.js';

const error=(message,statusCode=400)=>Object.assign(Error(message),{statusCode});
const dateNow=()=>new Date();
const uuid4=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const tokenSafe = v => typeof v==='string' && /^cs_(test|live)_[A-Za-z0-9_]+$/.test(v);

export function buildPodCheckout(order,customer){
 const metadata={order_type:'apparel',order_id:order.id,program:POD_PROGRAM};
 const shipping={name:order.buyerName,address:order.shippingAddress};
 return {
  mode:'payment',
  payment_method_types:['card'],
  customer,
  automatic_tax:{enabled:true},
  billing_address_collection:'required',
  customer_update:{address:'never',shipping:'never'},
  line_items:order.items.map(({name,size,quantity,unitAmount})=>({
   quantity,
   price_data:{currency:'usd',unit_amount:unitAmount,product_data:{name:name+' / '+size,description:'USPS Ground Advantage shipping included. Ships within 48 hours.'}}
  })),
  success_url:'https://kvnlive.com/shop/success?order_id='+encodeURIComponent(order.id)+'&session_id={CHECKOUT_SESSION_ID}',
  cancel_url:'https://kvnlive.com/shop?checkout=cancelled#drop-offers',
  metadata,payment_intent_data:{metadata,shipping},
 };
}

export function createPodCheckout({readStore,writeStore,id,stripe,clock=dateNow}){
 return async(input,discipleCode='')=>{
  const email=typeof input?.email==='string'?input.email.trim().toLowerCase():'';
  if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw error('Enter a valid email address.');
  const requestId=input?.checkoutRequestId;
  if(typeof requestId!=='string'||!uuid4.test(requestId))throw error('Start a new checkout from the shop.');
  const shipping=normalizeDropShippingAddress(input.shipping);
  const {lines,totals}=normalizePrintOnDemand(input.cart);
  if(!stripe)throw error('Apparel checkout is temporarily unavailable.',503);
  const fingerprint=createHash('sha256').update(JSON.stringify({email,shipping,lines,discipleCode})).digest('hex');
  const store=readStore();
  store.shopOrders??=[];
  let order=store.shopOrders.find(x=>x.program===POD_PROGRAM&&x.checkoutRequestId===requestId);
  if(order&&order.checkoutFingerprint!==fingerprint)throw error('Your order changed. Start a new checkout.',409);
  if(order&&order.status!=='pending')throw error('This checkout is closed. Check your email before starting another order.',409);
  if(!order){
   const disciple=store.disciples?.find(x=>x.code===discipleCode&&x.status==='active');
   order={id:id('sho'),program:POD_PROGRAM,orderType:'apparel',status:'pending',
    buyerEmail:email,buyerName:shipping.name,shippingAddress:shipping.address,items:lines,
    fulfillmentMethod:'shipping',shippingService:'USPS Ground Advantage',shipWithinHours:48,
    amountSubtotal:totals.merchandiseSubtotal,merchandiseSubtotal:totals.merchandiseSubtotal,shippingAmount:0,
    checkoutRequestId:requestId,checkoutFingerprint:fingerprint,discipleId:disciple?.id||'',discipleCode:disciple?.code||'',
    stripeSessionId:'',createdAt:clock().toISOString()};
   store.shopOrders.push(order);writeStore(store);
  }
  let session;
  if(order.stripeSessionId)session=await stripe.checkout.sessions.retrieve(order.stripeSessionId);
  else{
   // Persist the order first and use per-order Stripe idempotency keys across retries.
   const customer=await stripe.customers.create({email,name:shipping.name,shipping},{idempotencyKey:'kvn-pod-customer:'+order.id});
   session=await stripe.checkout.sessions.create(buildPodCheckout(order,customer.id),{idempotencyKey:'kvn-pod-session:'+order.id});
   if(!tokenSafe(session.id))throw error('Apparel checkout is temporarily unavailable.',503);
   const latest=readStore(),pending=latest.shopOrders.find(x=>x.id===order.id);
   if(pending?.status==='pending'&&!pending.stripeSessionId){
    pending.stripeSessionId=session.id;pending.checkoutExpiresAt=session.expires_at?new Date(session.expires_at*1000).toISOString():null;writeStore(latest);
   }
  }
  if(session.status!=='open'||!session.url)throw error('This checkout is closed. Check your email before starting another order.',409);
  const url=new URL(session.url);
  if(url.protocol!=='https:'||url.hostname!=='checkout.stripe.com'||url.username||url.password||url.port)throw error('Apparel checkout is temporarily unavailable.',503);
  return {mode:'hosted',url:url.toString(),orderId:order.id};
 };
}
