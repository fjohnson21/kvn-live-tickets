import {verify,createHash,randomUUID} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {buildShopCheckoutSession} from './shop-checkout.js';

const key="-----BEGIN PUBLIC KEY-----\nMFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAExVM2MYBhv06FkwAbAdrQigYjmI5Q\nsjLhSxsZ8EqedHfl0+8VBkTky02CQyYuW/EHU4Jw47jAqCsBZ3jp7+IPBw==\n-----END PUBLIC KEY-----\n";
const origin='https://one-twenty-two-district-v2.fjohnson.chatgpt.site';
const kind='district122';
const sizes=['S','M','L','XL','2XL'];
const sha=value=>createHash('sha256').update(value).digest('hex');
const bad=()=>{throw Object.assign(new Error('Invalid bag'),{invalid:true})};

export function quote(cart){
 if(!cart||typeof cart!=='object'||Array.isArray(cart))bad();
 const units={hoodie:[],tee:[]};
 for(const [k,n] of Object.entries(cart)){
  const hoodie=k.startsWith('hoodie-'),size=hoodie?k.slice(7):k;
  if(!sizes.includes(size)||!Number.isSafeInteger(n)||n<0||n>100)bad();
  for(let i=0;i<n;i++)units[hoodie?'hoodie':'tee'].push(size);
 }
 const count=units.hoodie.length+units.tee.length;
 if(!count||count>100)bad();
 const items=[];
 function add(name,size,unitAmount){
  const existing=items.find(i=>i.name===name&&i.size===size);
  if(existing)existing.quantity++;
  else items.push({name,size,quantity:1,unitAmount});
 }
 units.hoodie.sort();units.tee.sort();
 while(units.hoodie.length&&units.tee.length)add('The 122 Collection','Hoodie '+units.hoodie.pop()+' / Tee '+units.tee.pop(),12200);
 for(const size of units.hoodie)add('122 District Hoodie',size,8000);
 for(const size of units.tee)add('122 District Tee',size,5000);
 const amount=items.reduce((s,i)=>s+i.quantity*i.unitAmount,0)+800;
 return {items,amount};
}
export function sessionParams(order){
 const meta={order_type:kind,order_id:order.id};
 const s=buildShopCheckoutSession({...order,shippingAmount:0,fulfillmentMethod:'shipping'},origin);
 for(const item of s.line_items){
  item.price_data.product_data.description='122 District · Built By Us · Founders Edition';
  item.price_data.tax_behavior='exclusive';
 }
 return {...s,branding_settings:{
  display_name:'122 District',
  icon:{type:'url',url:'https://122district.com/logo.png'},
  button_color:'#111111',background_color:'#ffffff',border_style:'rectangular'
 },metadata:meta,payment_intent_data:{metadata:meta},payment_method_types:['card'],client_reference_id:order.id,
 shipping_options:[{shipping_rate_data:{type:'fixed_amount',display_name:'US shipping',tax_behavior:'exclusive',fixed_amount:{currency:'usd',amount:800}}}],
 success_url:origin+'/?district_paid='+order.id+'#drop',cancel_url:origin+'/?district_cancel='+order.id+'#drop'};
}
// Scope the branding API version to new District sessions, never the shared client.
export async function createDistrictSession(stripe,order){
 const params=sessionParams(order);
 const options={idempotencyKey:order.id};
 try{
  return await stripe.checkout.sessions.create(params,{...options,apiVersion:'2026-02-25.clover'});
 }catch(err){
  // Only retry a definitive branding validation failure. Never fork an order on a timeout.
  if(err?.type!=='StripeInvalidRequestError'||err.statusCode!==400||
     !/^branding_settings(?:\[|\.|$)/.test(err.param||''))throw err;
  console.warn('District checkout using default branding',err.param);
  delete params.branding_settings;
  return stripe.checkout.sessions.create(params,options);
 }
}
export function authentic(text,stamp,signature,pub=key){
 try{return Math.abs(Date.now()-Number(stamp))<120000&&verify('sha256',Buffer.from(stamp+'.'+text),{key:pub,dsaEncoding:'ieee-p1363'},Buffer.from(signature,'base64'))}catch{return false}
}
export function registerDistrict(app,{express,stripe,dataDir,signer=key}){
 const dir=path.join(dataDir,'district122-orders');
 function file(id){
  if(!/^d122_[0-9a-f]{64}$/.test(id))bad();
  return path.join(dir,id+'.json');
 }
 function get(id){try{return JSON.parse(fs.readFileSync(file(id),'utf8'))}catch(e){if(e.code==='ENOENT')return null;throw e}}
 function save(order){
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  const dest=file(order.id),tmp=dest+'.'+randomUUID();
  fs.writeFileSync(tmp,JSON.stringify(order),{flag:'wx',mode:0o600});fs.renameSync(tmp,dest);
 }
 function confirm(s){
  const o=get(s.metadata.order_id);
  if(!o||s.metadata.order_type!==kind||o.session!==s.id||s.client_reference_id!==o.id||s.currency!=='usd'||s.mode!=='payment'||s.amount_subtotal!==o.amount-800||s.total_details?.amount_shipping!==800||s.amount_total!==o.amount+s.total_details?.amount_tax||s.payment_status!=='paid'||s.status!=='complete'||!s.payment_intent||s.automatic_tax?.status!=='complete')throw Error('Unverified district payment');
  if(o.status==='paid')return o;
  const shipping=s.collected_information?.shipping_details||s.shipping_details;
  if(!shipping?.address?.line1||shipping.address.country!=='US')throw Error('Missing shipping details');
  Object.assign(o,{status:'paid',paidAt:Date.now(),shipping,customer:s.customer_details,amountTotal:s.amount_total,tax:s.total_details.amount_tax,paymentIntent:s.payment_intent});save(o);return o;
 }
 function view(o){return {id:o.id,status:o.status,items:o.items,amount:o.amount,paidAt:o.paidAt,amountTotal:o.amountTotal,tax:o.tax}}
 app.post('/api/district122',express.text({type:'application/json',limit:'8kb'}),async(req,res)=>{
  res.set('Cache-Control','no-store');
  if(!authentic(req.body,req.get('x-time'),req.get('x-signature'),signer))return res.sendStatus(403);
  try{
   const {action,uid,email,cart,attempt,orderId}=JSON.parse(req.body);
   if(!stripe||!uid||!email)return res.sendStatus(503);
   if(action==='readiness'){
    if(email.toLowerCase()!=='frank@kingdomalliancepartners.com')return res.sendStatus(403);
    const settings=await stripe.tax.settings.retrieve();
    return res.json({tax:settings.status,webhookConfigured:!!process.env.STRIPE_WEBHOOK_SECRET});
   }
   if(action==='orders'){
    if(email.toLowerCase()!=='frank@kingdomalliancepartners.com')return res.sendStatus(403);
    const rows=fs.existsSync(dir)?fs.readdirSync(dir).filter(f=>/^d122_[a-f0-9]{64}\.json$/.test(f)).map(f=>get(f.slice(0,-5))).filter(o=>o.status==='paid'):[];
    return res.json({orders:rows.sort((a,b)=>b.paidAt-a.paidAt).map(o=>({...view(o),shipping:o.shipping,email:o.buyerEmail,payment:o.paymentIntent,review:o.review}))});
   }
   if(action==='status'){
    const o=get(orderId);
    if(!o||o.uid!==uid||!o.session)return res.sendStatus(404);
    if(o.status==='paid')return res.json(view(o));
    const s=await stripe.checkout.sessions.retrieve(o.session);
    if(s.payment_status==='paid')return res.json(view(confirm(s)));
    return res.json({status:s.status==='expired'?'expired':'pending'});
   }
   if(action!=='create'||!/^[a-f0-9-]{36}$/.test(attempt))bad();
   const data=quote(cart),id='d122_'+sha(JSON.stringify([uid,attempt,data.items]));
   let order=get(id);
   if(!order){
    order={...data,id,uid,buyerEmail:email,status:'pending',created:Date.now()};save(order);
   }
   if(order.status==='paid')return res.json({id,paid:true});
   if(order.created<Date.now()-23*3600000)return res.status(409).json({error:'expired'});
   const s=order.session?await stripe.checkout.sessions.retrieve(order.session):await createDistrictSession(stripe,order);
   order=get(id);
   if(!order.session){order.session=s.id;save(order)}
   if(s.payment_status==='paid'){confirm(s);return res.json({id,paid:true})}
   if(s.status!=='open'||!s.url)return res.status(409).json({error:'expired'});
   return res.json({id,url:s.url});
  }catch(e){if(!e.invalid)console.error('District checkout unavailable',e.code||e.type||'internal');return res.status(e.invalid?400:503).json({error:e.invalid?'bag':'unavailable'})}
 });
 return event=>{
  const s=event.data.object;
  if(s.metadata?.order_type!==kind)return false;
  if(['charge.refunded','charge.dispute.created'].includes(event.type)){
   const o=get(s.metadata.order_id);
   if(o&&o.paymentIntent===s.payment_intent){o.review=event.type;save(o)}
  }
  if(['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(event.type)&&s.payment_status==='paid')confirm(s);
  return true;
 };
}
