import {createHmac,timingSafeEqual} from 'node:crypto';
const merchantId='acct_1TDC2f2MckzjcvLd';
const site='https://luxre-living.fjohnson.chatgpt.site';
const webhookUrl=site+'/api/webhooks/payments';
const webhookEvents=['checkout.session.completed','checkout.session.async_payment_succeeded','checkout.session.async_payment_failed','checkout.session.expired','charge.refunded','charge.dispute.created','charge.dispute.closed','charge.dispute.funds_withdrawn','charge.dispute.funds_reinstated'];
export const luxreBranding={display_name:'LuxRe Living',background_color:'#f8f6f1',button_color:'#24231f',font_family:'lora',border_style:'rectangular',logo:{type:'url',url:site+'/luxre-checkout-logo.png'}};
const apiVersion='2025-09-30.clover';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const sessionId=/^cs_live_[A-Za-z0-9]+$/;
const intentId=/^pi_[A-Za-z0-9]+$/;
const chargeId=/^ch_[A-Za-z0-9]+$/;
class BridgeError extends Error {constructor(status,message){super(message);this.status=status;}}
function invalid(message='Invalid LuxRE payment request'){throw new BridgeError(400,message);}
function unrelated(){throw new BridgeError(404,'Not a LuxRE payment');}
export function authenticateLuxre(raw,timestamp,signature,secret,now=Date.now()){
 if(typeof secret!=='string'||secret.length<32||!/^\d+$/.test(timestamp||'')||Math.abs(now-Number(timestamp)*1000)>300000||!/^[a-f0-9]{64}$/.test(signature||''))return false;
 return timingSafeEqual(createHmac('sha256',secret).update(timestamp+'.'+raw).digest(),Buffer.from(signature,'hex'));
}
export function isLuxreObject(o){return o?.metadata?.product==='luxre'&&uuid.test(o.metadata.luxre_payment_id||'');}
function scoped(o){if(!isLuxreObject(o)||o.livemode!==true)unrelated();return o;}
const metadata=o=>({product:'luxre',luxre_payment_id:o.metadata.luxre_payment_id,luxre_kind:o.metadata.luxre_kind});
function sessionSummary(s){scoped(s);return {id:s.id,livemode:s.livemode,mode:s.mode,client_reference_id:s.client_reference_id,metadata:metadata(s),currency:s.currency,amount_total:s.amount_total,status:s.status,payment_status:s.payment_status,payment_intent:s.payment_intent,url:s.url};}
function chargeSummary(ch){scoped(ch);return {id:ch.id,livemode:ch.livemode,payment_intent:ch.payment_intent,currency:ch.currency,amount:ch.amount,paid:ch.paid,amount_refunded:ch.amount_refunded,disputed:ch.disputed};}
function intentSummary(i){scoped(i);return {id:i.id,livemode:i.livemode,metadata:metadata(i),currency:i.currency,amount:i.amount,amount_received:i.amount_received,status:i.status,latest_charge:i.latest_charge&&typeof i.latest_charge==='object'?chargeSummary(i.latest_charge):i.latest_charge};}
export function validateLuxreCreate(b){
 const p=b.params;
 if(!p||typeof p!=='object'||Array.isArray(p))invalid();
 const id=p.client_reference_id,kind=p['metadata[luxre_kind]'],amount=Number(p['line_items[0][price_data][unit_amount]']);
 if(!uuid.test(id||'')||p['metadata[luxre_payment_id]']!==id||p['payment_intent_data[metadata][luxre_payment_id]']!==id||p['metadata[product]']!=='luxre'||p['payment_intent_data[metadata][product]']!=='luxre'||p['payment_intent_data[metadata][luxre_kind]']!==kind||p.mode!=='payment'||p['line_items[0][price_data][currency]']!=='usd'||p['line_items[0][quantity]']!=='1'||p['payment_method_types[0]']!=='card')invalid();
 if(!['application','setup','rent'].includes(kind)||!Number.isSafeInteger(amount)||amount<=0||amount>5000000||kind==='application'&&amount!==5500||kind==='setup'&&amount!==25000)invalid('Invalid LuxRE charge amount');
 const base=site+'/payments/'+id;
 if(p.success_url!==base+'?checkout=returned'||p.cancel_url!==base+'?checkout=cancelled')invalid('Invalid return URL');
 if(typeof b.idempotencyKey!=='string'||!new RegExp('^luxre-'+id+'-[0-9]{13}$').test(b.idempotencyKey))invalid('Invalid idempotency key');
 const email=p.customer_email;
 if(email&&(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>200||p['payment_intent_data[receipt_email]']!==email))invalid('Invalid receipt email');
 const period=p['metadata[luxre_period]']||'';
 if(kind==='rent'&&!/^\d{4}-(0[1-9]|1[0-2])$/.test(period))invalid('Invalid rent period');
 const name=kind==='application'?'Application and screening fee':kind==='setup'?'Resident setup fee':'Base room rent — '+period;
 const m={product:'luxre',luxre_payment_id:id,luxre_kind:kind};
 return {mode:'payment',client_reference_id:id,branding_settings:luxreBranding,success_url:p.success_url,cancel_url:p.cancel_url,metadata:m,payment_intent_data:{metadata:m,description:'LuxRe '+name,...(email?{receipt_email:email}:{})},...(email?{customer_email:email}:{}),line_items:[{quantity:1,price_data:{currency:'usd',unit_amount:amount,product_data:{name:'LuxRe · '+name}}}]};
}
async function findLuxreWebhook(stripe){
 let starting_after;
 do{
  const result=await stripe.webhookEndpoints.list({limit:100,...(starting_after?{starting_after}:{})});
  const found=result.data.find(e=>e.url===webhookUrl&&e.livemode===true);
  if(found)return found;
  if(!result.has_more||!result.data.length)return null;
  starting_after=result.data.at(-1).id;
 }while(starting_after);
 return null;
}
function webhookReady(e){return !!e&&e.status==='enabled'&&(e.enabled_events.includes('*')||webhookEvents.every(t=>e.enabled_events.includes(t)));}
export async function executeLuxreBridge(stripe,b,{setupUntil=0}={}){

 if(!b||typeof b.path!=='string'||!['GET','POST'].includes(b.method))invalid();
 const path=b.path;
 const allowed=(b.method==='GET'&&(path==='account'||path==='webhook/status'||/^checkout\/sessions\/cs_live_[A-Za-z0-9]+$/.test(path)||/^payment_intents\/pi_[A-Za-z0-9]+(?:\?expand\[\]=latest_charge)?$/.test(path)||/^charges\/ch_[A-Za-z0-9]+$/.test(path)))||(b.method==='POST'&&['checkout/sessions','refunds','webhook/setup','checkout/smoke'].includes(path));
 if(!allowed)invalid('Unsupported LuxRE Stripe method');
 const account=await stripe.accounts.retrieve(),balance=await stripe.balance.retrieve();
 if(path==='account')return {id:account.id,charges_enabled:account.charges_enabled===true,livemode:balance.livemode??null,matchesExpected:account.id===merchantId};
 if(account.id!==merchantId||account.charges_enabled!==true||balance.livemode!==true)throw new BridgeError(503,'KVN live Stripe unavailable');
 if(path==='webhook/status'){const e=await findLuxreWebhook(stripe);return {configured:webhookReady(e),id:e?.id??null};}
 if(path==='webhook/setup'){
  if(!(Date.now()<Number(setupUntil)))throw new BridgeError(403,'Setup window closed');
  const existing=await findLuxreWebhook(stripe);
  if(existing)throw new BridgeError(409,'LuxRE webhook already exists; no duplicate created');
  const e=await stripe.webhookEndpoints.create({url:webhookUrl,enabled_events:webhookEvents,description:'LuxRe Living payments — KVN merchant'}, {idempotencyKey:'luxre-kvn-webhook-v1'});
  if(!webhookReady(e)||typeof e.secret!=='string'||!e.secret.startsWith('whsec_'))throw new BridgeError(503,'Webhook setup incomplete');
  return {id:e.id,configured:true,secret:e.secret};
 }
 if(path==='checkout/smoke'){
  if(!(Date.now()<Number(setupUntil)))throw new BridgeError(403,'Setup window closed');
  const p=validateLuxreCreate(b);
  if(p.customer_email||p.metadata.luxre_kind!=='application')invalid('Smoke requires anonymous application fixture');
  const s=await stripe.checkout.sessions.create(p,{idempotencyKey:b.idempotencyKey,apiVersion});
  const expired=await stripe.checkout.sessions.expire(s.id,{}, {apiVersion});
  return {status:expired.status,payment_status:expired.payment_status,amount_total:s.amount_total,livemode:s.livemode,branding_settings:s.branding_settings};
 }
 if(b.method==='POST'&&path==='checkout/sessions'){
  const p=validateLuxreCreate(b),s=await stripe.checkout.sessions.create(p,{idempotencyKey:b.idempotencyKey,apiVersion});
  if(s.branding_settings?.display_name!==luxreBranding.display_name||s.branding_settings?.background_color!==luxreBranding.background_color||s.branding_settings?.button_color!==luxreBranding.button_color||s.branding_settings?.logo?.type!=='url'){
   if(s.status==='open'&&s.payment_status==='unpaid')await stripe.checkout.sessions.expire(s.id,{}, {apiVersion});
   throw new BridgeError(503,'LuxRE Checkout branding could not be verified');
  }
  return sessionSummary(s);
 }
 if(b.method==='GET'&&path.startsWith('checkout/sessions/')){const id=path.split('/')[2];if(!sessionId.test(id))invalid();return sessionSummary(await stripe.checkout.sessions.retrieve(id));}
 if(b.method==='GET'&&path.startsWith('payment_intents/')){const id=path.split('/')[1].split('?')[0];if(!intentId.test(id))invalid();return intentSummary(await stripe.paymentIntents.retrieve(id,path.includes('?')?{expand:['latest_charge']}:{}));}
 if(b.method==='GET'&&path.startsWith('charges/')){const id=path.split('/')[1];if(!chargeId.test(id))invalid();return chargeSummary(await stripe.charges.retrieve(id));}
 if(b.method==='POST'&&path==='refunds'){
  const id=b.params?.payment_intent;if(!intentId.test(id||'')||Object.keys(b.params||{}).length!==1)invalid();
  const i=scoped(await stripe.paymentIntents.retrieve(id,{expand:['latest_charge']}));
  if(i.status!=='succeeded'||i.latest_charge?.disputed||i.latest_charge?.amount_refunded>0||b.idempotencyKey!=='luxre-refund-'+i.metadata.luxre_payment_id)invalid('Refund requires a fully paid unreversed LuxRE charge');
  const r=await stripe.refunds.create({payment_intent:id},{idempotencyKey:b.idempotencyKey});return {id:r.id,payment_intent:r.payment_intent,amount:r.amount,status:r.status};
 }
 invalid();
}
export function registerLuxreBridge(app,{express,stripe,env=process.env}){
 app.post('/api/luxre/stripe',express.raw({type:'application/json',limit:'20kb'}),async(req,res)=>{
  res.set('Cache-Control','no-store');
  if(!stripe||env.LUXRE_STRIPE_BRIDGE_ENABLED!=='true')return res.status(503).json({error:'LuxRE payment bridge unavailable'});
  const raw=Buffer.isBuffer(req.body)?req.body.toString('utf8'):'';
  if(!authenticateLuxre(raw,req.headers['x-luxre-timestamp'],req.headers['x-luxre-signature'],env.LUXRE_BRIDGE_SECRET))return res.status(401).json({error:'Unauthorized'});
  try{return res.json(await executeLuxreBridge(stripe,JSON.parse(raw),{setupUntil:env.LUXRE_SETUP_UNTIL}));}catch(e){return res.status(e instanceof BridgeError?e.status:503).json({error:e instanceof BridgeError?e.message:'LuxRE Stripe operation could not be completed'});}
 });
}
