import {registerDistrict,authentic as verifyDistrict} from './lib/district-checkout.js';
import {registerDistrictAlerts} from './lib/district-alerts.js';
import {registerRackPayments} from './lib/rack-payments.js';
import {registerCafe} from './lib/cafe.js';
import {givingLedger} from './lib/giving.js';
import {queueCommunityFollowup,createCommunityRecipientPreparation,readCommunityPass} from './lib/community-followup.js';
import {registerPayPalSetup} from './lib/paypal-setup.js';
import {createReservedUpgrades,registerReservedRoutes} from './lib/reserved-upgrades.js';
import {createPayPalClient,registerPayPalPartnership} from './lib/paypal-partnership.js';
import {registerCommunityPass,upgradePaidSeating,COMMUNITY_PRODUCT} from './lib/community-rsvp.js';
import {registerAccountsOverview} from './lib/accounts-overview.js';
import {registerEventManagement} from './lib/event-management.js';
import {reconcileCrmContacts} from './lib/crm-records.js';
import {kapLogin,kapUser} from './lib/kap-staff.mjs';
import {createLuxrideNotifications} from './lib/luxride-notifications.js';
import {registerLuxrideBridge,forwardLuxrideEvent} from './lib/luxride-bridge.js';
import {registerLuxreBridge,isLuxreObject} from './lib/luxre-stripe-bridge.js';
import {shirtFulfillmentMethod} from './lib/shirt-fulfillment.js';
import { enrollMinistryAmbassador } from './lib/ministry-ambassador.js';
import {closePublicCompOffer,ticketCapacity} from './lib/admission-transition.js';
import {routeSurveyLeads} from './lib/survey-leads.js';
import {createTxt180Client} from './lib/sms-txt180.js';
import {createSmsContactsService} from './lib/sms-contacts.js';
import {registerSmsOptIn} from './lib/sms-opt-in.js';
import {createSmsCampaignService} from './lib/sms-campaigns.js';
import {registerSmsRoutes} from './lib/sms-routes.js';
import {createSmsDispatcher} from './lib/sms-dispatcher.js';
import {createTwilioClient} from './lib/sms-twilio.js';
import {registerSmsWebhooks} from './lib/sms-webhooks.js';
import {registerBusinessAssistantRoutes} from './lib/business-assistant-routes.js';
import {createBusinessActionService} from './lib/business-actions.js';
import {registerBusinessActionRoutes} from './lib/business-actions-routes.js';
import {registerBusinessFinanceRoutes} from './lib/business-finance-routes.js';
import {registerShopFulfillmentRoutes} from './lib/shop-fulfillment-routes.js';
import {registerBusinessRoutes} from './lib/business-routes.js';
import {csvCell} from './lib/report.js';
import {memberDashboard} from './lib/member-dashboard.js';
import {legacyPageDestination} from './lib/public-urls.js';
import {registerActivityRoutes} from './lib/activity-routes.js';
import {commerceClientIdentity} from './lib/commerce-client-identity.js';
import {registerMemberRoutes} from './lib/member-routes.js';
import {reservesTicketInventory} from './lib/checkout.js';
import {createCustomerCheckout} from './lib/customer-checkout-routes.js';
import {checkoutResponse} from './lib/embedded-checkout.js';
import {PROMO_VIP_OFFER,promoVipProduct,validatePromoVipRequest} from './lib/promo-vip.js';
import {recoverSponsoredCheckout} from './lib/sponsored-checkout.js';
import {registerSponsoredRoutes} from './lib/sponsored-routes.js';
import {validateUpgrade,completeUpgrade} from './lib/sponsored-passes.js';
import {createAgreementStore} from './lib/performance-agreements.js';
import {registerPerformanceAgreementRoutes} from './lib/performance-agreement-routes.js';
import { ensureMarketing, syncContacts } from './lib/marketing.js';
import { registerMarketingRoutes } from './lib/marketing-routes.js';
import { registerControllerRoutes } from './lib/controller-routes.js';
import { registerControllerMcp } from './lib/controller-mcp.js';
import { createEngagementStore, registerEngagementWebhook } from './lib/marketing-engagement.js';
import { prepareCrmStorage } from './lib/crm-backup.js';
import { registerCrmRoutes } from './lib/crm-routes.js';
import { syncCrmSources } from './lib/crm-sync.js';
import { buildDashboardMetrics } from './lib/dashboard-metrics.js';
import { bundleFulfillment, markBundleShipped, deliverFulfillmentMessage } from './lib/bundle-fulfillment.js';
import 'dotenv/config';
import express from 'express';
import Stripe from 'stripe';
import QRCode from 'qrcode';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { readStore, writeStore, id, slugify, ticketCode } from './store.js';
import { applyApparelConfig } from './lib/apparel.js';
import { normalizeCustomer, validateCustomer } from './lib/customer.js';
import { applyEarlyReleasePricing, checkoutExpiration, normalizeTicketCartItem, orderItemSubtotal, pendingEarlyReleaseUnits } from './lib/checkout.js';
import { finalizeOrderItems } from './lib/finalize.js';
import { eventReportCsv } from './lib/report.js';
import { synchronizeKvnLive2026Event } from './lib/kvn-live-2026.js';
import { createTicketConfirmationDispatcher, sendDiscipleApplicationNotice, sendDiscipleWelcome, sendOwnerPasswordReset, sendDonationReceipt } from './lib/email.js';
import { createOwnerPasswordStore, createPasswordResetManager } from './lib/owner-auth.js';
import { upsertDiscipleFromApplication, allocateDiscipleHandle, affiliatePublicUrl, changeDiscipleHandle } from './lib/disciple-sync.js';
import { receiveDiscipleApplication } from './lib/disciple-intake.js';
import { approveDiscipleApplication, resendDiscipleWelcome, reviewDiscipleApplication, setDiscipleActiveStatus } from './lib/disciple-operations.js';
import { buildSystemHealth } from './lib/system-health.js';
import { creditDiscipleSale, markDiscipleCommissionPaid, reverseDiscipleCommission } from './lib/disciple-financial-operations.js';
import { discipleApplicationsCsv, disciplesCsv, discipleCommissionsCsv, disciplePayoutsCsv } from './lib/disciple-exports.js';
import { flagOrderCommissionsForReversal } from './lib/disciple-reversals.js';
import { setLeaderStatus,assignTeamMember,endTeamAssignment } from './lib/disciple-teams.js';
import { createCommunityBonus,reverseCommunityBonusForCommission } from './lib/disciple-community-bonus.js';
import { awardLeaderBundle,inviteMemberBundle } from './lib/disciple-bundles.js';
import { publicShopCatalog } from './lib/shop-catalog.js';
import { createPodCheckout } from './lib/shop-pod-checkout.js';
import { POD_PROGRAM, POD_SIZES } from './lib/shop-pod.js';
import { reserveShopInventory } from './lib/shop-inventory.js';
import { assertShopSalesOpen, buildShopCheckoutSession, normalizeShopCart, normalizeSponsoredShirtCart, ShopCheckoutError } from './lib/shop-checkout.js';
import { expireShopSession, finalizeShopSession, refundShopOrder } from './lib/shop-finalize.js';
import { deliverShopConfirmation } from './lib/shop-email.js';
import { shopMetrics, shopOrdersCsv } from './lib/shop-report.js';

const startupStore = readStore();
const contactsLinked=reconcileCrmContacts(startupStore);
const eventUpdated=synchronizeKvnLive2026Event(startupStore);
const seatingUpdated=upgradePaidSeating(startupStore);
const compOfferClosed=closePublicCompOffer(startupStore);
const surveyRouting=routeSurveyLeads(startupStore);
if(seatingUpdated||contactsLinked||eventUpdated||compOfferClosed||surveyRouting.created||surveyRouting.updated)writeStore(startupStore);
console.log('Survey lead routing verified: '+JSON.stringify(surveyRouting));

const app = express();
app.set('trust proxy', true);
const port = process.env.PORT || 3000;
const baseUrl = 'https://kvnlive.com'; // Public destinations never inherit the engine host.
const affiliateBaseUrl = 'https://kvnlive.com/affiliate';
const stripe = process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null;
const sessions = new Map();
const loginAttempts = new Map();
const resetAttempts = new Map();
const sessionCookieName = '__Host-kvn_session';
const sessionTtlMs = 12 * 60 * 60 * 1000;
const loginWindowMs = 15 * 60 * 1000;
const loginAttemptLimit = 5;
const resetWindowMs = 60 * 60 * 1000;
const resetAttemptLimit = 3;
const runtimeDataDir = process.env.DATA_DIR || path.resolve('data');
const ownerPasswords = createOwnerPasswordStore({ dataDir: runtimeDataDir });
const passwordResets = createPasswordResetManager();
const dispatchTicketConfirmation = createTicketConfirmationDispatcher();
const requireDir=p=>fs.mkdirSync(p,{recursive:true}); const pathJoin=path.join; const fsWrite=fs.writeFileSync;

function recordStripeReversal(event){
  const object=event.data?.object||{},paymentIntentId=typeof object.payment_intent==='string'?object.payment_intent:object.payment_intent?.id;
  const d=readStore(),orderId=String(object.metadata?.order_id||'');
  const order=[...(d.orders||[]),...(d.shopOrders||[])].find(item=>item.id===orderId||(paymentIntentId&&item.stripePaymentIntentId===paymentIntentId));
  if(!order)return [];
  const reason=event.type==='charge.dispute.created'?'Stripe dispute opened.':'Stripe refund recorded.';
  const affected=flagOrderCommissionsForReversal(d,{orderId:order.id,reason,sourceEventId:event.id},{id});
  order.paymentAttention={type:event.type,eventId:event.id,recordedAt:new Date().toISOString()};
  writeStore(d);
  return affected;
}

const smsTwilioClient=createTwilioClient({env:process.env});
const smsTxt180Client=createTxt180Client({env:process.env});
const smsContacts=process.env.SMS_PROVIDER==='txt180'?createSmsContactsService({readStore,writeStore,client:smsTxt180Client,env:process.env}):null;
const smsDispatcher=createSmsDispatcher({readStore,writeStore,client:smsContacts?smsTxt180Client:smsTwilioClient,env:process.env,beforeDispatch:smsContacts?()=>smsContacts.syncOptouts():null,prepareRecipient:createCommunityRecipientPreparation({readStore,writeStore,client:smsTxt180Client})});
smsDispatcher.start();
if(smsContacts)smsContacts.verifyConnection().then(()=>console.log('TXT180 customer API connection verified.')).catch(()=>console.error('TXT180 customer API connection check failed.'));
registerSmsOptIn(app,{env:process.env});
registerSmsWebhooks(app,{readStore,writeStore,client:smsTwilioClient,env:process.env});

const marketingEngagement = createEngagementStore({dataDir:runtimeDataDir});
registerEngagementWebhook(app,{store:marketingEngagement});

// Stripe webhook must receive the raw request body before JSON parsing.
const luxrideNotifications=createLuxrideNotifications({readStore,writeStore,txtClient:smsTxt180Client,twilioClient:smsTwilioClient});
registerLuxrideBridge(app,{express,stripe,notifications:luxrideNotifications});
registerLuxreBridge(app,{express,stripe});
const districtWebhook=registerDistrict(app,{express,stripe,dataDir:runtimeDataDir});
registerDistrictAlerts(app,{express,verify:verifyDistrict,dataDir:runtimeDataDir,readStore});
app.post('/api/webhook', express.raw({type:'application/json'}), async (req,res)=>{
  try {
    if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) return res.status(503).send('Webhook not configured');
    const sig=req.headers['stripe-signature'];
    const event=stripe.webhooks.constructEvent(req.body,sig,process.env.STRIPE_WEBHOOK_SECRET);
    // LuxRE has its own verified webhook on its Site; never finalize its checkout as KVN.
    if(isLuxreObject(event.data?.object))return res.json({received:true});
    if(districtWebhook(event))return res.json({received:true});
    if(await reservedUpgrades.stripeWebhook(event))return res.json({received:true});
    if(await forwardLuxrideEvent(event))return res.json({received:true});
    if(event.type==='checkout.session.completed' && event.data.object.payment_status==='paid'){
      if(event.data.object.metadata?.order_type==='donation'){
        await finalizeDonationSession(event.data.object);
      } else if(event.data.object.metadata?.order_type==='apparel'){
        const d=readStore();await finalizeShopSession(d,event.data.object,{id,queueConfirmation:async order=>{writeStore(d);await deliverShopConfirmation({order,apiKey:process.env.RESEND_API_KEY,from:process.env.SHOP_EMAIL_FROM||'Kingdom Vibe Shop <shop@tickets.kvnlive.com>'});persistShopEmail(order);}});
      } else await finalizeSession(event.data.object);
    }
    if(event.type==='checkout.session.expired'){
      if(event.data.object.metadata?.order_type==='apparel'){const d=readStore();expireShopSession(d,event.data.object);writeStore(d);}
      else expireSession(event.data.object);
    }
    if(event.type==='charge.refunded'||event.type==='charge.dispute.created')recordStripeReversal(event);
    res.json({received:true});
  } catch(err) { console.error('Webhook error',err.message); res.status(400).send(`Webhook Error: ${err.message}`); }
});

app.use(['/api/marketing/import','/api/marketing/clean-csv'],auth,owner,express.json({limit:'24mb'}));
function intakeJson(limit){
 const parse=express.json({limit});
 return (req,res,next)=>parse(req,res,error=>{
  if(!error)return next();
  const status=error.status===413?413:400;
  res.set('Cache-Control','no-store').status(status).json({error:status===413?'The secure form exceeded the size limit.':'The secure form could not be read. Please try again.'});
 });
}
app.use('/api/contractor-intake/submit',intakeJson('6mb'));
app.use('/api/contractor-intake/w9',intakeJson('16kb'));
app.use(express.json({limit:'2mb'}));
registerRackPayments(app);
const memberAuth=registerMemberRoutes(app,{dataDir:runtimeDataDir,readStore,baseUrl,stripe});
const customerCheckout=createCustomerCheckout({readStore,writeStore,stripe,finalizers:{ticket:finalizeSession,donation:finalizeDonationSession,apparel:async session=>{const d=readStore();await finalizeShopSession(d,session,{id,queueConfirmation:async order=>{writeStore(d);await deliverShopConfirmation({order,apiKey:process.env.RESEND_API_KEY,from:process.env.SHOP_EMAIL_FROM||'Kingdom Vibe Shop <shop@tickets.kvnlive.com>'});persistShopEmail(order);}});}}});
customerCheckout.register(app);
app.use('/performance-agreement.html',(req,res,next)=>{res.set({'Cache-Control':'no-store, private','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"});next()});
app.use(['/sponsored.html','/sponsored-admin.html'],(req,res,next)=>{res.set({'Cache-Control':'no-store, private','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' https://kvnlive.com; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"});next();});
app.use((req,res,next)=>{if(req.method==='GET'&&String(req.hostname).endsWith('.onrender.com')&&!commerceClientIdentity(req).startsWith('bridge:')){const url=new URL(req.originalUrl,'https://kvnlive.com'),destination=legacyPageDestination(url.pathname,url.search);if(destination)return res.redirect(302,destination);}next();});
app.use(['/paypal-setup.html','/paypal-setup.js'],(req,res,next)=>{res.set({'Cache-Control':'no-store, private','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"});next();});
app.use(express.static('public'));
const uploadDir = process.env.UPLOAD_DIR || path.resolve('public/uploads');
requireDir(uploadDir);
app.use('/uploads', express.static(uploadDir));
app.get('/engine-preview',(req,res)=>res.sendFile(path.resolve('public/engine-preview.html')));
app.get('/links-preview',(req,res)=>res.sendFile(path.resolve('public/links-preview.html')));

app.get('/api/shop/catalog',(req,res)=>{
  res.set('Cache-Control','public, max-age=60').json(publicShopCatalog(readStore()));
});

async function finalizeDonationSession(session){
  const d=readStore();
  const donation=d.donations.find(item=>item.id===String(session.metadata?.donation_id||'')||item.stripeSessionId===session.id);
  if(!donation)return null;
  if(session.payment_status==='paid'&&donation.status!=='paid'){
    donation.status='paid';
    donation.paidAt=new Date().toISOString();
    donation.stripePaymentIntentId=typeof session.payment_intent==='string'?session.payment_intent:session.payment_intent?.id||'';
    donation.amountTotal=Number(session.amount_total||donation.amount||0);
    donation.updatedAt=donation.paidAt;
    writeStore(d);
  }
  if(session.payment_status==='paid'&&donation.email&&donation.receiptEmail?.status!=='sent'){
    const receipt=await sendDonationReceipt({donation,apiKey:process.env.RESEND_API_KEY,from:process.env.DONATION_EMAIL_FROM||'Acts 2:44 Foundation <info@tickets.kvnlive.com>'});
    const latest=readStore(),current=latest.donations.find(item=>item.id===donation.id);
    if(current){current.receiptEmail=receipt;current.updatedAt=new Date().toISOString();writeStore(latest);return current;}
  }
  return donation;
}

registerPayPalSetup(app,{auth,owner,dataDir:runtimeDataDir,readiness:()=>({testPaymentVerified:readStore().donations.some(d=>d.paypalSetupTest&&d.status==='paid'&&!d.paymentAttention)}),createTest:async req=>{
 const result=await paypalPartnership.checkout({amount:200,level:'custom',name:req.user.name||'KV Live owner',email:req.user.email,anonymous:true,checkoutRequestId:req.body.checkoutRequestId});
 const store=readStore(),donation=store.donations.find(d=>d.id===result.donationId);if(donation){donation.paypalSetupTest=true;writeStore(store);}return result;
}});
const reservedUpgrades=createReservedUpgrades({readStore,writeStore,paypal:createPayPalClient(),stripe,sendConfirmation});
registerReservedRoutes(app,{service:reservedUpgrades,readStore,writeStore,auth,owner,stripe});
const cafeWebhook=registerCafe(app,{readStore,writeStore,auth,owner});
const paypalPartnership=registerPayPalPartnership(app,{readStore,writeStore,onVerifiedWebhook:async event=>(await cafeWebhook(event))||reservedUpgrades.paypalWebhook(event),sendReceipt:donation=>sendDonationReceipt({donation,apiKey:process.env.RESEND_API_KEY,from:process.env.DONATION_EMAIL_FROM||'Kingdom Vibe Outreach Ministry <info@tickets.kvnlive.com>'})});

// Credentials may load asynchronously from the owner vault after startup.
const givingTimer = setInterval(() => {
  if (process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET &&
      ['live','sandbox'].includes(process.env.PAYPAL_ENVIRONMENT)) {
    paypalPartnership.reconcileBatch().catch(() => console.error('Giving reconciliation could not finish.'));
  }
}, 60000);
givingTimer.unref();

app.post('/api/donations/checkout',customerCheckout.middleware('donation'),async(req,res)=>{
  try{
    const amount=Number(req.body.amount);
    const email=String(req.body.email||'').trim().toLowerCase();
    const name=String(req.body.name||'').trim();
    if(!Number.isInteger(amount)||amount<200||amount>1000000)return res.status(400).json({error:'Enter a contribution amount between $2 and $10,000.'});
    if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return res.status(400).json({error:'Enter a valid email address.'});
    if(!stripe)return res.status(503).json({error:'Acts 2:44 contributions are temporarily unavailable.'});
    const campaign='kingdom-outreach';
    if(req.body.level==='kingdom'&&amount<50000)return res.status(400).json({error:'Kingdom Partner has a $500 minimum.'});
    if(req.body.level==='community'&&amount!==10000||req.body.level==='outreach'&&amount!==25000)return res.status(400).json({error:'Please select the correct partnership amount.'});
    const partnershipLevel=amount>=50000?'kingdom':amount>=25000?'outreach':amount>=10000?'community':'custom';
    const designation='Kingdom Vibe Outreach Ministry: free community gatherings and the Acts 2:44 initiative providing groceries for families this holiday season';
    const d=readStore(),donation={id:id('don'),program:'kingdom-outreach',campaign,designation,partnershipLevel,recognitionName:String(req.body.recognitionName||name).slice(0,160),anonymous:req.body.anonymous===true,logoUrl:String(req.body.logoUrl||'').slice(0,500),supporterType:['individual','ministry','business'].includes(req.body.supporterType)?req.body.supporterType:'individual',amount,status:'pending',name,email,stripeSessionId:'',createdAt:new Date().toISOString()};
    d.donations.push(donation);writeStore(d);
    const config={
      mode:'payment',
      line_items:[{quantity:1,price_data:{currency:'usd',unit_amount:amount,product_data:{name:'Kingdom Vibe Outreach Ministry Partnership',description:designation}}}],
      success_url:`${baseUrl}/donation-success.html?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url:`${baseUrl}/donate.html?cancelled=1&campaign=${campaign}`,
      metadata:{order_type:'donation',donation_id:donation.id,program:'acts-2-44',campaign},
      payment_intent_data:{metadata:{order_type:'donation',donation_id:donation.id,program:'acts-2-44',campaign}},
      ...(email?{customer_email:email}:{})
    };
    const session=await customerCheckout.createSession(req,donation,config,'donation');
    const latest=readStore(),current=latest.donations.find(item=>item.id===donation.id);
    if(current){current.stripeSessionId=session.id;current.updatedAt=new Date().toISOString();writeStore(latest);}
    res.status(201).json({...checkoutResponse(session),donationId:donation.id});
  }catch(error){
    console.error('Donation checkout error',error);
    res.status(500).json({error:'Unable to start Acts 2:44 contribution checkout.'});
  }
});

app.get('/api/donations/session',async(req,res)=>{
  try{
    if(!stripe)return res.status(503).json({error:'Payment verification is unavailable.'});
    const sessionId=String(req.query.session_id||'').trim();
    if(!sessionId)return res.status(400).json({error:'Missing checkout session.'});
    const session=await stripe.checkout.sessions.retrieve(sessionId);
    const donation=await finalizeDonationSession(session);
    if(!donation)return res.status(404).json({error:'Contribution record not found.'});
    res.set('Cache-Control','no-store').json({paymentStatus:session.payment_status,donation:{id:donation.id,program:donation.program,amount:donation.amountTotal||donation.amount,status:donation.status}});
  }catch(error){res.status(400).json({error:'Unable to verify contribution.'});}
});

// Drop 001 print-on-demand is separate from the legacy numbered tee and event inventory.
const startPodCheckout=createPodCheckout({readStore,writeStore,id,stripe});
const podCheckoutLimits=new Map();
app.post('/api/shop/drop001-checkout',async(req,res)=>{
  res.set('Cache-Control','no-store');
  const client=commerceClientIdentity(req);
  if(req.get('origin')!=='https://kvnlive.com'||!client.startsWith('bridge:'))return res.status(403).json({error:'Please use the KV Apparel shop.'});
  const now=Date.now();
  for(const [key,entry] of podCheckoutLimits)if(entry.until<=now)podCheckoutLimits.delete(key);
  const entry=podCheckoutLimits.get(client)||{count:0,until:now+60_000};
  if(entry.count>=12)return res.status(429).json({error:'Please wait a minute before trying checkout again.'});
  entry.count++;podCheckoutLimits.set(client,entry);
  try{
    const result=await startPodCheckout(req.body,String(req.body?.discipleCode||'').trim().toUpperCase());
    return res.status(201).json(result);
  }catch(error){
    if(Number.isInteger(error?.statusCode)&&[400,409,503].includes(error.statusCode)&&!error.type)return res.status(error.statusCode).json({error:error.message});
    // Do not expose addresses or Stripe diagnostics in the buyer response or logs.
    const details=error?.type==='StripeInvalidRequestError'?String(error.message||'').replace(/[\r\n]/g,' '):'';
    const safeDetails=[req.body?.email,...Object.values(req.body?.shipping||{})].filter(value=>typeof value==='string'&&value.length>2).reduce((line,value)=>line.replaceAll(value,'[redacted]'),details).slice(0,400);
    console.error('Drop 001 Stripe checkout failed',safeDetails,String(error?.code||error?.type||'checkout'),/^[a-zA-Z0-9_\[\].-]{1,100}$/.test(error?.param||'')?error.param:'',/^req_[A-Za-z0-9]+$/.test(error?.requestId||'')?error.requestId:'');
    return res.status(503).json({error:error?.code==='customer_tax_location_invalid'?'Please check your shipping address and ZIP code.':'Unable to open Stripe checkout. Please try again.'});
  }
});

app.use('/api/shop/checkout',(req,res,next)=>{if(req.headers.origin==='https://kvnlive.com'){res.set({'Access-Control-Allow-Origin':'https://kvnlive.com','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin'});if(req.method==='OPTIONS')return res.sendStatus(204);}next();});
app.post('/api/shop/checkout',customerCheckout.middleware('apparel'),async(req,res)=>{
  try{
    const email=String(req.body.email||'').trim().toLowerCase();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({error:'Enter a valid email address.'});
    const d=readStore(),normalized=req.body.sponsoredClaimToken?normalizeSponsoredShirtCart(d,req.body):normalizeShopCart(d,req.body.cart);
    assertShopSalesOpen(normalized.lines);
    if(!stripe) return res.status(503).json({error:'Apparel checkout is not configured.'});
    const discipleCode=normalized.claim?'':String(req.body.discipleCode||'').trim().toUpperCase();
    const disciple=d.disciples.find(item=>item.code===discipleCode&&item.status==='active');
    const orderId=id('sho');
    const reservation=reserveShopInventory(d,{orderId,lines:normalized.lines});
    const order={id:orderId,orderType:'apparel',sponsoredClaimId:normalized.claim?.id||'',sponsoredDistributorId:normalized.claim?.discipleId||'',offer:normalized.claim?'kap-shirt-2999':'',status:'pending',buyerEmail:email,items:normalized.lines,
      fulfillmentMethod:shirtFulfillmentMethod(),merchandiseSubtotal:normalized.totals.merchandiseSubtotal,shippingAmount:normalized.totals.shippingAmount,
      amountSubtotal:normalized.totals.merchandiseSubtotal,reservationId:reservation.id,checkoutExpiresAt:reservation.expiresAt,
      discipleId:disciple?.id||'',discipleCode:disciple?.code||'',stripeSessionId:'',createdAt:new Date().toISOString()};
    d.shopOrders.push(order);writeStore(d);
    try{
      const config=buildShopCheckoutSession(order,process.env.SHOP_ORIGIN||'https://www.kvnlive.com');
      config.expires_at=Math.floor(new Date(reservation.expiresAt).getTime()/1000);
      const session=await customerCheckout.createSession(req,order,config,'apparel');
      const latest=readStore(),pending=latest.shopOrders.find(item=>item.id===orderId);
      if(pending){pending.stripeSessionId=session.id;pending.checkoutExpiresAt=session.expires_at?new Date(session.expires_at*1000).toISOString():pending.checkoutExpiresAt;writeStore(latest);}
      res.status(201).json({...checkoutResponse(session),orderId});
    }catch(error){
      const latest=readStore(),pending=latest.shopOrders.find(item=>item.id===orderId),held=latest.shopReservations.find(item=>item.id===reservation.id);
      if(pending){pending.status='checkout_failed';pending.checkoutError=String(error.message||error);pending.updatedAt=new Date().toISOString();}
      if(req.body.checkoutMode!=='embedded'&&held&&held.status==='pending'){held.status='released';held.releasedAt=new Date().toISOString();}
      writeStore(latest);
      if(/tax/i.test(String(error.message||''))) return res.status(503).json({error:'Apparel checkout tax configuration requires attention.'});
      throw error;
    }
  }catch(error){
    if(error instanceof ShopCheckoutError||error?.statusCode) return res.status(error.statusCode||400).json({error:error.message});
    console.error('Shop checkout error',error);res.status(500).json({error:'Unable to start apparel checkout.'});
  }
});

app.get('/api/shop/orders/:id/receipt',(req,res)=>{
  const order=readStore().shopOrders.find(item=>item.id===req.params.id&&item.stripeSessionId===String(req.query.session_id||''));
  if(!order||order.status!=='paid')return res.status(404).json({error:'Paid shop order not found.'});
  res.set('Cache-Control','no-store').json({order:{id:order.id,status:order.status,fulfillmentStatus:order.fulfillmentStatus,items:order.items,collectorNumbers:order.collectorNumbers,merchandiseSubtotal:order.merchandiseSubtotal,shippingAmount:order.shippingAmount,taxAmount:order.taxAmount,amountTotal:order.amountTotal,fulfillmentMethod:order.fulfillmentMethod||'shipping',...(order.program===POD_PROGRAM?{shippingService:order.shippingService,shipWithinHours:48}:{})}});
});

const safeUser = u => u ? ({id:u.id,name:u.name,email:u.email,role:u.role,organizationId:u.organizationId,permissions:u.permissions||[]}) : null;
function cookieValue(req,name){ const prefix=`${name}=`; return String(req.headers.cookie||'').split(';').map(value=>value.trim()).find(value=>value.startsWith(prefix))?.slice(prefix.length)||''; }
function sameSecret(left,right){ const a=crypto.createHash('sha256').update(String(left)).digest(),b=crypto.createHash('sha256').update(String(right)).digest(); return crypto.timingSafeEqual(a,b); }
function clientAddress(req){ const signed=commerceClientIdentity(req); return signed.startsWith('bridge:')?signed:String(req.headers['x-forwarded-for']||'').split(',')[0].trim()||req.socket.remoteAddress||''; }
function sessionCookie(token,maxAge=Math.floor(sessionTtlMs/1000)){ return `${sessionCookieName}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`; }
function pruneSessions(){ const now=Date.now(); for(const [token,session] of sessions)if(session.expiresAt<=now)sessions.delete(token); while(sessions.size>1000)sessions.delete(sessions.keys().next().value); }
async function auth(req,res,next){ res.set('Cache-Control','no-store'); const token=cookieValue(req,sessionCookieName),session=sessions.get(token); if(!session||session.expiresAt<=Date.now()){if(token)sessions.delete(token);return res.status(401).json({error:'Sign in required.'});} if(session.kapToken&&!await kapUser(session.kapToken)){sessions.delete(token);return res.status(401).json({error:'KAP session expired. Sign in again.'});} const user=readStore().users.find(u=>u.id===session.userId); if(!user) return res.status(401).json({error:'Sign in required.'}); req.user=user; req.sessionToken=token; next(); }
function owner(req,res,next){ if(req.user?.role!=='owner') return res.status(403).json({error:'Owner access required.'}); next(); }
// Owner-only, read-only access to the same scoped model used by member sessions.
app.get('/api/disciples/member-preview',auth,owner,(req,res)=>{
 res.json({disciples:readStore().disciples.filter(d=>d.status==='active').map(d=>({id:d.id,name:d.name,handle:d.handle}))});
});
app.get(['/api/disciples/:id/member-preview','/api/disciples/:id/member-preview/earnings.csv'],auth,owner,(req,res)=>{
 try{
  const store=readStore(),data=memberDashboard(store,req.params.id),disciple=store.disciples.find(d=>d.id===req.params.id);
  if(req.path.endsWith('/earnings.csv')){
   const keys=['id','orderId','category','sourceLabel','eligibleBase','ratePercent','amount','status','earnedAt','payoutDate','paidAt'];
   return res.type('text/csv').set('Content-Disposition','attachment; filename="kvn-disciple-preview-earnings.csv"').send([keys,...data.earnings.map(row=>keys.map(key=>row[key]))].map(row=>row.map(csvCell).join(',')).join('\n'));
  }
  res.json({...data,preview:true,account:{username:'Hidden in owner preview',email:disciple.email,lastLoginAt:null}});
 }catch(error){res.status(error.statusCode||503).json({error:error.statusCode?error.message:'Disciple preview is temporarily unavailable.'});}
});
registerBusinessRoutes(app,{auth,owner,readStore});
registerBusinessFinanceRoutes(app,{auth,owner,readStore,writeStore});
registerShopFulfillmentRoutes(app,{auth,owner,readStore,writeStore});
const crmConfigured=Boolean(process.env.CRM_SOURCE_URL&&process.env.CRM_SYNC_SECRET);
let crmStorageReady=false;
const runCrmSync=async()=>{
 if(!crmConfigured)return {configured:false};
 if(!crmStorageReady){prepareCrmStorage({dataDir:process.env.DATA_DIR,requiredMount:process.env.RENDER==='true'?'/opt/render/project/src/storage':process.env.DATA_DIR});crmStorageReady=true;console.log('CRM storage verified; pre-integration backup ready.');}
 return syncCrmSources({sourceUrl:process.env.CRM_SOURCE_URL,secret:process.env.CRM_SYNC_SECRET,readStore,writeStore,onSourceComplete:result=>console.log('CRM source reconciled '+JSON.stringify(result))});
};
const initialMarketingStore=ensureMarketing(readStore());
syncContacts(initialMarketingStore);writeStore(initialMarketingStore);
// The branded promo page uses public token-based APIs; no cookie credentials cross origins.
app.use(['/api/community-rsvp','/api/sponsored/info','/api/sponsored/request','/api/sponsored/confirm','/api/sponsored/pass','/api/sponsored/retry-upgrade','/api/create-checkout-session'],(req,res,next)=>{
  if(req.headers.origin==='https://kvnlive.com'){
    res.set({'Access-Control-Allow-Origin':'https://kvnlive.com','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin'});
    if(req.method==='OPTIONS')return res.sendStatus(204);
  }
  next();
});
registerSponsoredRoutes(app,{auth,owner,readStore,writeStore,baseUrl,claimPageUrl:'https://kvnlive.com/promo',launchPolicy:{launchAt:'2026-10-12T18:10:00Z',testTokenHash:'e4a968a617e4075593410bc93871c0c0fca8ca3472d1451f1418a45500b639bc'},retryUpgrade:accessToken=>recoverSponsoredCheckout({readStore,writeStore,stripe,finalizeSession},accessToken)});
registerPerformanceAgreementRoutes(app,{store:createAgreementStore(runtimeDataDir),auth,owner,baseUrl});
const smsCampaignService=createSmsCampaignService({readStore,writeStore,env:process.env});
registerSmsRoutes(app,{auth,owner,readStore,writeStore,campaignService:smsCampaignService,dispatcher:smsDispatcher,contactsService:smsContacts,env:process.env});
const marketingRoutes = registerMarketingRoutes(app,{auth,owner,readStore,writeStore,baseUrl,engagement:marketingEngagement});
const businessActions=createBusinessActionService({readStore,writeStore,campaignTransport:marketingRoutes.broadcasts});
registerBusinessActionRoutes(app,{auth,owner,service:businessActions});
registerBusinessAssistantRoutes(app,{auth,owner});
registerControllerRoutes(app,{auth,owner,readStore,writeStore,baseUrl,engagement:marketingEngagement});
registerControllerMcp(app,{readStore,writeStore,baseUrl,engagement:marketingEngagement,runner:marketingRoutes.runner,broadcasts:marketingRoutes.broadcasts,businessActions});
registerActivityRoutes(app,{auth,owner,readStore,sync:runCrmSync,configured:crmConfigured});
registerCrmRoutes(app,{auth,owner,readStore,writeStore,id,sync:runCrmSync,configured:crmConfigured,baseUrl:process.env.BASE_URL||baseUrl});
if(crmConfigured){
 const crmTimer=setInterval(()=>runCrmSync().catch(()=>console.error('CRM sync failed')),5*60*1000);crmTimer.unref();
 setImmediate(()=>runCrmSync().catch(()=>console.error('CRM initial sync failed')));
 process.once('exit',()=>clearInterval(crmTimer));
}
function canManage(user,event){ return user.role==='owner' || ((user.role==='organizer'||user.role==='staff') && event.organizationId===user.organizationId); }
function canonicalPass(e,p){
 if(e.slug!=='kingdom-vibe-live-2026')return p;
 return p;
}
function publicEvent(e,orders=[]){ return {...e, products:e.products.filter(p=>!p.retired).map(source=>{const p=canonicalPass(e,source);const reserved=pendingEarlyReleaseUnits(orders,e.id,p.id);const remaining=p.earlyRelease?.enabled?Math.max(0,Number(p.earlyRelease.unitLimit||0)-Number(p.sold||0)-reserved):0;return {...canonicalPass(e,p),available:p.salesClosed?0:p.salesEnd&&Date.now()>=Date.parse(p.salesEnd)?0:ticketCapacity(e,p,orders),earlyRelease:p.earlyRelease?.enabled?{...p.earlyRelease,remaining}:p.earlyRelease};})}; }
function discipleRate(disciple,eventId){
  const override=(disciple.eventRates||[]).find(x=>x.eventId===eventId);
  return Math.max(0,Math.min(100,Number(override?.percent ?? disciple.defaultCommissionPercent ?? readStore().settings.defaultDiscipleCommissionPercent ?? 0)));
}
function eligibleCommissionBase(order){ return Math.max(0,(order.amountSubtotal||0)-(order.discountAmount||0)); }
function clamp(n,min,max){ return Math.max(min,Math.min(max,Number(n)||0)); }
function ticketUnits(items=[]){ return items.filter(i=>i.type==='ticket').reduce((n,i)=>n+i.quantity,0); }
function groupDiscountFor(product,qty){
  const g=product.group||{}; if(!g.enabled) return 0;
  const tiers=(g.tiers||[]).filter(t=>qty>=Number(t.minQty||0)).sort((a,b)=>Number(b.minQty)-Number(a.minQty));
  const rule=tiers[0]||((qty>=Number(g.minQty||1)&&qty<=Number(g.maxQty||9999))?g:null); if(!rule) return 0;
  const value=Number(rule.discountValue||0); return rule.discountType==='fixed'?Math.min(product.price,value):Math.round(product.price*clamp(value,0,100)/100);
}
function feeBreakdown(event,items,discountAmount,taxAmount){
  const f=event.feeSettings||{}; const strategy=['buyer','organizer','custom'].includes(f.strategy)?f.strategy:'buyer';
  const ticketSubtotal=items.filter(i=>i.type==='ticket').reduce((n,i)=>n+orderItemSubtotal(i),0);
  const ticketCount=ticketUnits(items); const kvn=Math.round(ticketSubtotal*Number(f.kvnPercent??2.95)/100)+ticketCount*Number(f.kvnFixedPerTicket??195);
  const base=Math.max(0,items.reduce((n,i)=>n+orderItemSubtotal(i),0)-discountAmount+taxAmount);
  let buyerKvn=strategy==='buyer'?kvn:strategy==='custom'&&f.buyerPaysKvn?kvn:0;
  let merchant=0, buyerMerchant=0; const mp=Number(f.merchantPercent??2.9)/100, mf=Number(f.merchantFixed??30);
  if(strategy==='buyer'||(strategy==='custom'&&f.buyerPaysMerchant)){
    const target=base+buyerKvn; merchant=f.merchantGrossUp!==false?Math.max(0,Math.ceil((target+mf)/(1-mp)-target)):Math.round(target*mp)+mf; buyerMerchant=merchant;
  } else merchant=Math.round((base+buyerKvn)*mp)+mf;
  return {strategy,kvnFee:kvn,merchantFee:merchant,buyerKvnFee:buyerKvn,buyerMerchantFee:buyerMerchant,organizerKvnFee:kvn-buyerKvn,organizerMerchantFee:merchant-buyerMerchant};
}
async function processDiscipleCommission(d,order,event,session){
  if(!order.discipleId || order.discipleCommissionId) return;
  const disciple=d.disciples.find(x=>x.id===order.discipleId && x.status==='active'); if(!disciple) return;
  const rate=discipleRate(disciple,event.id), base=eligibleCommissionBase(order), amount=Math.round(base*rate/100);
  if(amount<=0) return;
  const now=new Date();
  const commission={id:id('com'),discipleId:disciple.id,eventId:event.id,orderId:order.id,ratePercent:rate,eligibleBase:base,amount,status:'pending',sourceType:'event_order',earnedAt:now.toISOString(),payoutDate:nextMonthlyPayoutDate(now),paidAt:'',paymentReference:'',createdAt:now.toISOString()};
  d.discipleCommissions.push(commission); order.discipleCommissionId=commission.id; order.discipleCommissionAmount=amount;
  createCommunityBonus(d,{commission,order},{id});
}
function nextMonthlyPayoutDate(date=new Date()){
  const y=date.getUTCFullYear(),m=date.getUTCMonth();
  return new Date(Date.UTC(m===11?y+1:y,m===11?0:m+1,15)).toISOString().slice(0,10);
}

app.get('/api/early-pricing', (req,res)=>{
 const d=readStore(),e=d.events.find(x=>x.slug==='kingdom-vibe-live-2026'&&x.status==='published');
 res.set('Access-Control-Allow-Origin','*').set('Cache-Control','no-store');
 if(!e)return res.status(404).json({error:'Event unavailable.'});
 res.json({tiers:publicEvent(e,d.orders).products.filter(p=>p.type==='ticket').map(p=>({id:p.id,name:p.name,remaining:p.earlyRelease?.enabled?Math.min(p.available,Math.max(0,Number(p.earlyRelease.remaining)||0)):0}))});
});
app.get('/api/platform', (req,res)=>{ const d=readStore(); res.json({settings:d.settings, organizations:d.organizations.filter(o=>o.status==='approved').map(o=>({id:o.id,name:o.name,slug:o.slug})), events:d.events.filter(e=>e.status==='published').map(e=>publicEvent(e,d.orders))}); });
app.get('/api/events/:slug', (req,res)=>{ const d=readStore(); const e=d.events.find(x=>x.slug===req.params.slug && x.status==='published'); if(!e) return res.status(404).json({error:'Event not found.'}); const org=d.organizations.find(o=>o.id===e.organizationId); const view=publicEvent(e,d.orders);if(req.query.promotion===PROMO_VIP_OFFER&&e.slug==='kingdom-vibe-live-2026'){view.products=view.products.filter(p=>p.id==='kv-all-access-2026').map(promoVipProduct);view.promoOffer=PROMO_VIP_OFFER;}res.json({event:view,organization:org&&{id:org.id,name:org.name,slug:org.slug}}); });

app.post('/api/auth/owner', async (req,res)=>{
  res.set('Cache-Control','no-store');
  const configuredEmail=String(process.env.OWNER_EMAIL||'').trim().toLowerCase();

  const email=String(req.body.email||'').trim().toLowerCase(),password=String(req.body.password||'');
  const attemptKey=`${clientAddress(req)}:${email}`,now=Date.now(); let attempts=loginAttempts.get(attemptKey);
  if(attempts&&attempts.resetAt<=now){loginAttempts.delete(attemptKey);attempts=null;}
  if(attempts?.count>=loginAttemptLimit){res.set('Retry-After',String(Math.ceil((attempts.resetAt-now)/1000)));return res.status(429).json({error:'Too many sign-in attempts. Try again later.'});}
  if(email.length>254||password.length>128)return res.status(400).json({error:'Invalid credentials.'});
  let shared;try{shared=await kapLogin(email,password);}catch{shared={status:503};}
  const legacyValid=configuredEmail&&ownerPasswords.isConfigured()&&sameSecret(email,configuredEmail)&&ownerPasswords.verify(password);
  if(!shared.token&&!legacyValid){const next=attempts||{count:0,resetAt:now+loginWindowMs};next.count+=1;loginAttempts.set(attemptKey,next);return res.status(401).json({error:'Email or password is incorrect.'});}
  loginAttempts.delete(attemptKey);
  const user=readStore().users.find(candidate=>candidate.role==='owner');
  if(!user) return res.status(503).json({error:'Owner account is not configured.'});
  pruneSessions();
  const token=crypto.randomBytes(32).toString('hex');
  sessions.set(token,{userId:user.id,expiresAt:Date.now()+(shared.token?8*60*60*1000:sessionTtlMs),...(shared.token?{kapToken:shared.token}:{})});
  res.setHeader('Set-Cookie',sessionCookie(token));
  res.json({user:safeUser(user)});
});
app.post('/api/auth/password-reset/request', async (req,res)=>{
  res.set('Cache-Control','no-store');
  const message='If that email matches the owner account, a secure reset link has been sent.';
  if(!process.env.RESEND_API_KEY) return res.status(503).json({error:'Password reset email is temporarily unavailable.'});
  const key=clientAddress(req),now=Date.now();let attempts=resetAttempts.get(key);
  if(attempts&&attempts.resetAt<=now){resetAttempts.delete(key);attempts=null;}
  if(attempts?.count>=resetAttemptLimit){res.set('Retry-After',String(Math.ceil((attempts.resetAt-now)/1000)));return res.status(429).json({message:'Please wait before requesting another reset link.'});}
  const next=attempts||{count:0,resetAt:now+resetWindowMs};next.count+=1;resetAttempts.set(key,next);
  const email=String(req.body.email||'').trim().toLowerCase(),configuredEmail=String(process.env.OWNER_EMAIL||'').trim().toLowerCase();
  res.status(202).json({message});
  if(configuredEmail&&sameSecret(email,configuredEmail)){
    setImmediate(async()=>{
      const token=passwordResets.issue(configuredEmail),resetUrl=`${baseUrl.replace(/\/$/,'')}/reset-password.html?token=${encodeURIComponent(token)}`;
      const result=await sendOwnerPasswordReset({email:configuredEmail,resetUrl,apiKey:process.env.RESEND_API_KEY,from:process.env.PASSWORD_RESET_EMAIL_FROM||process.env.EMAIL_FROM||'KVN Control Center <info@tickets.kvnlive.com>',endpoint:process.env.RESEND_API_URL||'https://api.resend.com/emails'});
      if(result.status!=='sent') console.error('Password reset email error',result.error);
    });
  }
});
app.post('/api/auth/password-reset/complete', (req,res)=>{
  res.set('Cache-Control','no-store');
  const token=String(req.body.token||''),newPassword=String(req.body.newPassword||'');
  if(newPassword.length<12||newPassword.length>128) return res.status(400).json({error:'Use a password between 12 and 128 characters.'});
  const reset=passwordResets.consume(token);
  if(!reset) return res.status(400).json({error:'This reset link is invalid or has expired.'});
  ownerPasswords.set(newPassword);
  sessions.clear();
  loginAttempts.clear();
  resetAttempts.clear();
  res.json({ok:true,message:'Your password has been updated. Sign in with your new password.'});
});
app.post('/api/auth/logout', (req,res)=>{ const token=cookieValue(req,sessionCookieName); if(token)sessions.delete(token); res.setHeader('Set-Cookie',sessionCookie('',0)); res.json({ok:true}); });
app.get('/api/me', auth, (req,res)=>res.json({user:safeUser(req.user)}));

app.post('/api/organizations/apply', (req,res)=>{ const d=readStore(); const name=String(req.body.name||'').trim(), email=String(req.body.email||'').trim(); if(!name||!email) return res.status(400).json({error:'Organization name and email are required.'}); const org={id:id('org'),name,slug:slugify(name),status:'pending',stripeAccountId:'',profile:{contactName:String(req.body.contactName||''),businessEmail:email,phone:String(req.body.phone||''),website:String(req.body.website||''),social:req.body.social||{},address:req.body.address||{},organizationType:String(req.body.organizationType||''),description:String(req.body.description||''),publicContact:Boolean(req.body.publicContact)},createdAt:new Date().toISOString()}; const user={id:id('usr'),name:req.body.contactName||name,email,role:'organizer',organizationId:org.id}; d.organizations.push(org); d.users.push(user); writeStore(d); res.status(201).json({organization:org,message:'Application submitted for KVN review.'}); });
app.put('/api/organizations/:id/profile', auth, (req,res)=>{ const d=readStore(),org=d.organizations.find(x=>x.id===req.params.id); if(!org||!(req.user.role==='owner'||req.user.organizationId===org.id)) return res.status(403).json({error:'No access.'}); const b=req.body||{}; if(b.name) {org.name=String(b.name);org.slug=org.slug||slugify(org.name);} org.profile={...(org.profile||{}),contactName:String(b.contactName??org.profile?.contactName??''),businessEmail:String(b.businessEmail??org.profile?.businessEmail??''),phone:String(b.phone??org.profile?.phone??''),website:String(b.website??org.profile?.website??''),organizationType:String(b.organizationType??org.profile?.organizationType??''),description:String(b.description??org.profile?.description??''),publicContact:Boolean(b.publicContact),social:{...(org.profile?.social||{}),...(b.social||{})},address:{...(org.profile?.address||{}),...(b.address||{})}}; org.onboarding={...(org.onboarding||{}),profile:true}; writeStore(d);res.json({organization:org}); });

app.get('/api/dashboard', auth, (req,res)=>{ const d=readStore(); const events=req.user.role==='owner'?d.events:d.events.filter(e=>e.organizationId===req.user.organizationId); const orders=req.user.role==='owner'?d.orders:d.orders.filter(o=>events.some(e=>e.id===o.eventId)); const organizations=req.user.role==='owner'?d.organizations:d.organizations.filter(o=>o.id===req.user.organizationId); const revenueMetrics=buildDashboardMetrics(orders); const gross=revenueMetrics.paidRevenue; res.json({user:safeUser(req.user),...(req.user.role==='owner'?{giving:givingLedger(d.donations)}:{}),events,orders:orders.map(o=>({...o,bundleFulfillment:bundleFulfillment(o)})),organizations,discounts:d.discounts.filter(x=>req.user.role==='owner'||events.some(e=>e.id===x.eventId)),settings:d.settings,staff:d.users.filter(u=>u.role==='staff'&&(req.user.role==='owner'||u.organizationId===req.user.organizationId)),payouts:d.payouts.filter(p=>req.user.role==='owner'||organizations.some(o=>o.id===p.organizationId)),disciples:d.disciples.filter(x=>req.user.role==='owner'||x.organizationId===req.user.organizationId),discipleCommissions:d.discipleCommissions.filter(c=>req.user.role==='owner'||events.some(e=>e.id===c.eventId)),disciplePayouts:d.disciplePayouts.filter(p=>req.user.role==='owner'||d.disciples.some(x=>x.id===p.discipleId&&x.organizationId===req.user.organizationId)),discipleApplications:req.user.role==='owner'?d.discipleApplications:[],discipleTeams:req.user.role==='owner'?d.discipleTeams:[],discipleCommunityBonuses:req.user.role==='owner'?d.discipleCommunityBonuses:[],discipleBundleActions:req.user.role==='owner'?d.discipleBundleActions:[],communityBonusLegalApproved:process.env.COMMUNITY_BONUS_LEGAL_APPROVED==='true',affiliateBaseUrl,metrics:{gross,...revenueMetrics,orders:orders.length,tickets:revenueMetrics.activeTickets,events:events.length}}); });
app.get('/api/system-health',auth,owner,(req,res)=>{
  let storageProbe={ok:true,ownerAuthReady:false,persistentConfigured:Boolean(process.env.DATA_DIR)};
  const probeFile=path.join(runtimeDataDir,`.kvn-write-probe-${process.pid}-${crypto.randomBytes(6).toString('hex')}`);
  try{fs.writeFileSync(probeFile,'kvn');if(fs.readFileSync(probeFile,'utf8')!=='kvn')throw new Error('storage probe mismatch');storageProbe.ownerAuthReady=ownerPasswords.isConfigured();}
  catch{storageProbe={ok:false,ownerAuthReady:false};}
  finally{try{if(fs.existsSync(probeFile))fs.unlinkSync(probeFile);}catch{}}
  res.json(buildSystemHealth(process.env,storageProbe,readStore()));
});

app.get('/api/shop/orders',auth,owner,(req,res)=>{const d=readStore();const status=String(req.query.status||'');const orders=status?d.shopOrders.filter(item=>item.status===status||item.fulfillmentStatus===status):d.shopOrders;res.json({orders,products:d.shopProducts,metrics:shopMetrics(d)});});
app.get('/api/shop/orders.csv',auth,owner,(req,res)=>{const d=readStore();res.type('text/csv').set('Content-Disposition','attachment; filename="kvn-shop-orders.csv"').send(shopOrdersCsv(d.shopOrders));});
app.post('/api/shop/orders/:id/resend',auth,owner,async(req,res)=>{const d=readStore(),order=d.shopOrders.find(item=>item.id===req.params.id);if(!order)return res.status(404).json({error:'Shop order not found.'});const confirmationEmail=await deliverShopConfirmation({order,apiKey:process.env.RESEND_API_KEY,from:process.env.SHOP_EMAIL_FROM||'Kingdom Vibe Shop <shop@tickets.kvnlive.com>',force:true});const latest=readStore();latest.shopAudit.push({id:id('sha'),orderId:order.id,action:'confirmation_resend',userId:req.user.id,createdAt:new Date().toISOString()});writeStore(latest);persistShopEmail(order);res.status(confirmationEmail.status==='sent'?200:502).json({confirmationEmail});});
app.post('/api/shop/orders/:id/ship',auth,owner,(req,res)=>{const d=readStore(),order=d.shopOrders.find(item=>item.id===req.params.id);if(!order)return res.status(404).json({error:'Shop order not found.'});const carrier=String(req.body.carrier||'').trim(),trackingNumber=String(req.body.trackingNumber||'').trim();if(!carrier||!trackingNumber)return res.status(400).json({error:'Carrier and tracking number are required.'});if(order.status!=='paid'||order.items.some(i=>['shipped','picked_up','cancelled','issue'].includes(i.fulfillment?.state)))return res.status(409).json({error:'Resolve item fulfillment in Shop before shipping this order.'});for(const item of order.items)item.fulfillment={...item.fulfillment,state:'shipped',revision:(item.fulfillment?.revision||0)+1,carrier,trackingNumber,updatedAt:new Date().toISOString()};order.fulfillmentStatus='shipped';order.carrier=carrier;order.trackingNumber=trackingNumber;order.shippedAt=new Date().toISOString();d.shopAudit.push({id:id('sha'),orderId:order.id,action:'shipped',userId:req.user.id,meta:{carrier,trackingNumber},createdAt:order.shippedAt});writeStore(d);res.json({order});});
app.patch('/api/shop/orders/:id/size',auth,owner,(req,res)=>{const d=readStore(),order=d.shopOrders.find(item=>item.id===req.params.id);if(!order)return res.status(404).json({error:'Shop order not found.'});if(order.fulfillmentStatus!=='awaiting_fulfillment')return res.status(409).json({error:'Only unfulfilled orders can change size.'});const index=Number(req.body.itemIndex),size=String(req.body.size||''),line=order.items[index],product=d.shopProducts.find(item=>item.id===line?.productId);if(line?.fulfillment&& !['ready','needs_size','legacy_not_tracked'].includes(line.fulfillment.state))return res.status(409).json({error:'Only unfulfilled items can change size.'});const pod=order.program===POD_PROGRAM;if(!line||!(pod?POD_SIZES:product?.sizes)?.includes(size))return res.status(400).json({error:'Choose a valid order item and size.'});if(!pod&&line.size!==size){if(Number(product.sizeInventory[size]||0)<line.quantity)return res.status(409).json({error:`Only ${Number(product.sizeInventory[size]||0)} ${size} remaining.`});product.sizeInventory[size]-=line.quantity;product.sizeInventory[line.size]+=line.quantity;}const prior=line.size;line.size=size;d.shopAudit.push({id:id('sha'),orderId:order.id,action:'size_changed',userId:req.user.id,meta:{prior,size,index},createdAt:new Date().toISOString()});writeStore(d);res.json({order});});
app.post('/api/shop/orders/:id/refund',auth,owner,async(req,res)=>{const snapshot=readStore(),order=snapshot.shopOrders.find(item=>item.id===req.params.id);if(!order)return res.status(404).json({error:'Shop order not found.'});if(order.status==='refunded')return res.json({order});if(!stripe)return res.status(503).json({error:'Stripe is not configured.'});const session=await stripe.checkout.sessions.retrieve(order.stripeSessionId);if(!session.payment_intent)return res.status(409).json({error:'No payment intent available.'});const refund=await stripe.refunds.create({payment_intent:session.payment_intent},{idempotencyKey:`shop-refund:${order.id}`});const latest=readStore(),current=latest.shopOrders.find(item=>item.id===order.id);if(!current)return res.status(409).json({error:'Shop order changed while refunding. Stripe refund was submitted; review the order before retrying.'});const wasRefunded=current.status==='refunded';if(refund.status!=='succeeded')return res.status(409).json({error:'Refund is not confirmed. Review Stripe before retrying.'});refundShopOrder(latest,current.id,{refund});if(!wasRefunded)latest.shopAudit.push({id:id('sha'),orderId:current.id,action:'refunded',userId:req.user.id,createdAt:new Date().toISOString()});writeStore(latest);res.json({order:current});});

registerAccountsOverview(app,{auth,owner,readStore,writeStore,memberAuth,baseUrl,id});
registerEventManagement(app,{auth,owner,readStore,writeStore,canManage,can,baseUrl,id});

app.post('/api/events', auth, (req,res)=>{ const d=readStore(); const title=String(req.body.title||'Untitled Event').trim(); const orgId=req.user.role==='owner'?(req.body.organizationId||req.user.organizationId):req.user.organizationId; const event={id:id('evt'),organizationId:orgId,slug:`${slugify(title)}-${Math.random().toString(36).slice(2,6)}`,title,subtitle:req.body.subtitle||'',description:req.body.description||'',date:req.body.date||'',venue:req.body.venue||'',location:req.body.location||'',status:req.user.role==='owner'?'draft':'pending',featured:false,feeSettings:{strategy:'buyer',kvnPercent:2.95,kvnFixedPerTicket:195,merchantPercent:2.9,merchantFixed:30,merchantGrossUp:true,refundKvnFees:false,refundMerchantFees:false},theme:{accent:'#e2252b',surface:'#111111',logoText:title.toUpperCase().slice(0,20)},products:[],layout:[{id:id('b'),type:'hero',title,body:req.body.subtitle||'Event experience'},{id:id('b'),type:'tickets',title:'Tickets',body:'Choose your experience.'}],createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()}; d.events.push(event); writeStore(d); res.status(201).json({event}); });

app.put('/api/events/:id', auth, (req,res)=>{ const d=readStore(); const e=d.events.find(x=>x.id===req.params.id); if(!e) return res.status(404).json({error:'Event not found.'}); if(!canManage(req.user,e)) return res.status(403).json({error:'No access.'}); const allowed=['title','subtitle','description','date','venue','location','theme','products','layout','feeSettings','media']; for(const k of allowed) if(req.body[k]!==undefined) e[k]=req.body[k]; e.managedOverrides=[...new Set([...(e.managedOverrides||[]),...allowed.filter(k=>req.body[k]!==undefined)])]; e.updatedAt=new Date().toISOString(); if(req.user.role!=='owner' && req.body.submitForReview) e.status='pending'; writeStore(d); res.json({event:e}); });

app.post('/api/events/:id/status', auth, owner, (req,res)=>{ const d=readStore(); const e=d.events.find(x=>x.id===req.params.id); if(!e) return res.status(404).json({error:'Event not found.'}); const status=req.body.status; if(!['draft','pending','published','rejected','paused'].includes(status)) return res.status(400).json({error:'Invalid status.'}); e.status=status; e.lifecycleManaged=true; e.updatedAt=new Date().toISOString(); writeStore(d); res.json({event:e}); });

app.post('/api/events/:id/products', auth, (req,res)=>{ const d=readStore(); const e=d.events.find(x=>x.id===req.params.id); if(!e||!canManage(req.user,e)) return res.status(404).json({error:'Event not found.'}); const type=req.body.type==='apparel'?'apparel':'ticket'; const sizes=Array.isArray(req.body.options?.size)?req.body.options.size:[]; const p={id:id('prd'),type,name:req.body.name||'New Ticket',description:req.body.description||'',price:Math.max(0,Number(req.body.price)||0),inventory:Math.max(0,Number(req.body.inventory)||0),sold:0,badge:req.body.badge||'',options:type==='apparel'?{size:sizes}:undefined,minPerOrder:Math.max(1,Number(req.body.minPerOrder)||1),maxPerOrder:Math.max(1,Number(req.body.maxPerOrder)||20),quantityStep:Math.max(1,Number(req.body.quantityStep)||1),group:{enabled:Boolean(req.body.group?.enabled),minQty:Math.max(1,Number(req.body.group?.minQty)||1),maxQty:Math.max(1,Number(req.body.group?.maxQty)||999),discountType:req.body.group?.discountType==='fixed'?'fixed':'percent',discountValue:Math.max(0,Number(req.body.group?.discountValue)||0),tiers:Array.isArray(req.body.group?.tiers)?req.body.group.tiers:[]}}; try{if(type==='ticket')applyApparelConfig(p,req.body.includedApparel);}catch(err){return res.status(400).json({error:err.message});} e.managedOverrides=[...new Set([...(e.managedOverrides||[]),'products'])]; e.products.push(p); e.updatedAt=new Date().toISOString(); writeStore(d); res.status(201).json({product:p,event:e}); });
app.put('/api/events/:id/products/:productId', auth, (req,res)=>{ const d=readStore(),e=d.events.find(x=>x.id===req.params.id); if(!e||!canManage(req.user,e)) return res.status(403).json({error:'No access.'}); const p=e.products.find(x=>x.id===req.params.productId); if(!p)return res.status(404).json({error:'Product not found.'}); for(const k of ['name','description','price','inventory','badge','minPerOrder','maxPerOrder','quantityStep']) if(req.body[k]!==undefined)p[k]=req.body[k]; if(req.body.options)p.options=req.body.options;if(req.body.group)p.group={...(p.group||{}),...req.body.group};try{if(p.type==='ticket'&&req.body.includedApparel)applyApparelConfig(p,req.body.includedApparel);}catch(err){return res.status(400).json({error:err.message});}e.managedOverrides=[...new Set([...(e.managedOverrides||[]),'products'])];writeStore(d);res.json({product:p,event:e}); });


function validSyncSecret(req){
  const expected=String(process.env.DISCIPLE_SYNC_SECRET||'');
  const supplied=String(req.get('x-kvn-disciple-sync-secret')||'');
  if(!expected||!supplied)return false;
  const a=Buffer.from(expected),b=Buffer.from(supplied);
  return a.length===b.length&&crypto.timingSafeEqual(a,b);
}

function validDiscipleIntakeSecret(req){
  const expected=String(process.env.DISCIPLE_INTAKE_SECRET||'');
  const supplied=String(req.get('x-kvn-disciple-intake-secret')||'');
  return Boolean(expected&&supplied&&sameSecret(expected,supplied));
}

app.post('/api/integrations/disciples/ministry-invitation',async(req,res)=>{
  if(!validDiscipleIntakeSecret(req))return res.status(401).json({error:'Invalid integration secret.'});
  try{
    const result=await enrollMinistryAmbassador(readStore(),req.body,{ip:req.ip,userAgent:req.get('user-agent')||''},{
      id,persist:writeStore,reload:readStore,affiliateBaseUrl,
      sendWelcome:({disciple,link,idempotencyKey})=>sendDiscipleWelcome({disciple,link,idempotencyKey,apiKey:process.env.RESEND_API_KEY,from:process.env.DISCIPLE_FROM_EMAIL||'Kingdom Vibe Network <info@tickets.kvnlive.com>'})
    });
    res.json(result);
  }catch(error){res.status(error.statusCode||400).json({error:error.message||'Unable to enroll ministry.'});}
});

app.post('/api/integrations/disciples/applications',(req,res)=>{
  if(!validDiscipleIntakeSecret(req))return res.status(401).json({error:'Invalid integration secret.'});
  const idempotencyKey=String(req.get('idempotency-key')||'').trim();
  if(idempotencyKey.length<8||idempotencyKey.length>120)return res.status(400).json({error:'A valid idempotency key is required.'});
  try{
    const d=readStore();
    const legacyTransfer=req.get('x-kvn-legacy-transfer')==='1';
    if(legacyTransfer&&idempotencyKey!==`legacy:${String(req.body?.legacyApplicationReference||'').trim()}`)return res.status(400).json({error:'Legacy transfer reference does not match its idempotency key.'});
    const result=receiveDiscipleApplication(d,req.body,{idempotencyKey,sourceSystem:legacyTransfer?'kvnlive-site-legacy':'kvnlive-site',ip:legacyTransfer?String(req.body?.sourceSubmissionIp||req.ip):req.ip,userAgent:legacyTransfer?String(req.body?.sourceUserAgent||''):req.get('user-agent')||'',acceptedAt:legacyTransfer?String(req.body?.agreementAcceptedAt||''):undefined},{id,allowLegacyAgreement:legacyTransfer});
    writeStore(d);
    res.status(result.created?201:200).json({ok:true,applicationReference:result.application.applicationReference,created:result.created});
  }catch(error){res.status(/too large/i.test(error.message)?413:400).json({error:error.message});}
});

app.post('/api/disciples/apply', (req,res)=>{
  res.status(410).json({error:'Applications have moved to the verified Kingdom Vibe Live agreement flow.',applicationUrl:'https://kvnlive.com/disciples'});
});
app.get('/api/disciple-applications',auth,owner,(req,res)=>{const d=readStore();res.json({applications:d.discipleApplications});});
app.post('/api/disciple-applications/:id/status',auth,owner,async(req,res)=>{
  const d=readStore(),a=d.discipleApplications.find(x=>x.id===req.params.id||x.applicationReference===req.params.id);
  if(!a)return res.status(404).json({error:'Application not found.'});
  const status=String(req.body.status||''); if(!['approved','rejected','needs_info'].includes(status))return res.status(400).json({error:'Invalid application status.'});
  if(status!=='approved'){
    try{const result=await reviewDiscipleApplication(d,{applicationId:a.id,status,reason:req.body.reason,actor:req.user},{id,persist:writeStore,reload:readStore,sendNotice:({application,status,reason,idempotencyKey})=>sendDiscipleApplicationNotice({application,status,reason,idempotencyKey,apiKey:process.env.RESEND_API_KEY,from:process.env.DISCIPLE_FROM_EMAIL||'Kingdom Vibe Network <info@tickets.kvnlive.com>'})});return res.json({...result,notificationAttention:result.notification.status!=='sent'});}
    catch(error){return res.status(error.statusCode||500).json({error:error.message||'Unable to update application.'});}
  }
  try{
    const result=await approveDiscipleApplication(d,{applicationId:a.id,actor:req.user},{
      id,persist:writeStore,reload:readStore,affiliateBaseUrl,
      sendWelcome:({disciple,link,idempotencyKey})=>sendDiscipleWelcome({disciple,link,idempotencyKey,apiKey:process.env.RESEND_API_KEY,from:process.env.DISCIPLE_FROM_EMAIL||'Kingdom Vibe Network <info@tickets.kvnlive.com>'})
    });
    res.json({ok:true,...result});
  }catch(error){res.status(error.statusCode||500).json({error:error.message||'Unable to approve Disciple application.'});}
});
app.post('/api/disciples/:id/welcome/resend',auth,owner,async(req,res)=>{
  try{
    const d=readStore();
    const result=await resendDiscipleWelcome(d,{discipleId:req.params.id,actor:req.user},{
      id,persist:writeStore,reload:readStore,affiliateBaseUrl,
      sendWelcome:({disciple,link,idempotencyKey})=>sendDiscipleWelcome({disciple,link,idempotencyKey,apiKey:process.env.RESEND_API_KEY,from:process.env.DISCIPLE_FROM_EMAIL||'Kingdom Vibe Network <info@tickets.kvnlive.com>'})
    });
    if(result.welcomeEmail.status==='sent'){
      console.log('Disciple welcome email accepted',req.params.id,result.welcomeEmail.messageId||'');
      return res.json({ok:true,...result});
    }
    console.error('Disciple welcome email failed',req.params.id,result.welcomeEmail.status,result.welcomeEmail.error||'Unknown delivery error');
    return res.status(502).json({ok:false,error:result.welcomeEmail.error||'Welcome email delivery failed.',...result});
  }catch(error){
    console.error('Disciple welcome resend route failed',req.params.id,error.message||error);
    res.status(error.statusCode||500).json({error:error.message||'Unable to resend welcome email.'});
  }
});
app.post('/api/disciples/:id/status',auth,owner,(req,res)=>{
  try{
    const d=readStore();
    const result=setDiscipleActiveStatus(d,{discipleId:req.params.id,active:req.body.active===true,reason:req.body.reason,actor:req.user},{id,persist:writeStore});
    res.json({ok:true,...result});
  }catch(error){res.status(error.statusCode||500).json({error:error.message||'Unable to update Disciple status.'});}
});
app.get('/api/disciples/:id/audit',auth,owner,(req,res)=>{
  const d=readStore();
  const disciple=d.disciples.find(item=>item.id===req.params.id);
  if(!disciple)return res.status(404).json({error:'Disciple not found.'});
  const application=d.discipleApplications.find(item=>item.approvedDiscipleId===disciple.id||item.applicationReference===disciple.sourceApplicationReference);
  const events=d.auditLogs.filter(item=>(item.entityType==='disciple'&&item.entityId===disciple.id)||(application&&item.entityType==='disciple_application'&&item.entityId===application.id));
  res.json({events});
});
app.post('/api/integrations/disciples/approve', async (req,res)=>{
  try{
    if(!validSyncSecret(req))return res.status(401).json({error:'Invalid integration secret.'});
    const d=readStore();
    const result=upsertDiscipleFromApplication(d,req.body,{id});
    let disciple=result.disciple;
    let trackingUrl=affiliatePublicUrl(disciple.handle,affiliateBaseUrl),welcomeEmail=disciple.welcomeEmail||null;
    writeStore(d);
    if(result.created||req.body.resendWelcome===true){
      const delivered=await resendDiscipleWelcome(d,{discipleId:disciple.id,actor:{id:'system',name:'KVN Site sync'}},{
        id,persist:writeStore,reload:readStore,affiliateBaseUrl,
        sendWelcome:({disciple,link,idempotencyKey})=>sendDiscipleWelcome({disciple,link,idempotencyKey,apiKey:process.env.RESEND_API_KEY,from:process.env.DISCIPLE_FROM_EMAIL||'Kingdom Vibe Network <info@tickets.kvnlive.com>'})
      });
      disciple=delivered.disciple;welcomeEmail=delivered.welcomeEmail;
    }
    res.status(result.created?201:200).json({ok:true,created:result.created,disciple,trackingUrl,welcomeEmail});
  }catch(err){
    res.status(err.statusCode||500).json({error:err.message||'Unable to sync approved Disciple application.'});
  }
});

app.post('/api/disciples', auth, owner, async (req,res)=>{
  const d=readStore(); const orgId=req.user.role==='owner'?(req.body.organizationId||req.user.organizationId):req.user.organizationId;
  const code=String(req.body.code||req.body.name||'DISCIPLE').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,24);
  if(!code) return res.status(400).json({error:'Disciple code required.'});
  if(d.disciples.some(x=>x.code===code)) return res.status(409).json({error:'That Disciple code already exists.'});
  const handle=allocateDiscipleHandle(d,req.body.handle||req.body.name||code);
  if(!handle) return res.status(400).json({error:'Disciple handle required.'});
  const disciple={id:id('dsc'),name:String(req.body.name||'Disciple'),email:String(req.body.email||''),code,handle,status:'active',organizationId:orgId,defaultCommissionPercent:Math.max(0,Math.min(100,Number(req.body.defaultCommissionPercent ?? d.settings.defaultDiscipleCommissionPercent ?? 10))),eventRates:[],payoutMethod:String(req.body.payoutMethod||'manual'),payoutNotes:String(req.body.payoutNotes||''),createdAt:new Date().toISOString()};
  d.disciples.push(disciple); writeStore(d);
  const trackingUrl=affiliatePublicUrl(handle,affiliateBaseUrl);
  const delivered=await resendDiscipleWelcome(d,{discipleId:disciple.id,actor:req.user},{id,persist:writeStore,reload:readStore,sendWelcome:({disciple,link,idempotencyKey})=>sendDiscipleWelcome({disciple,link,idempotencyKey,apiKey:process.env.RESEND_API_KEY,from:process.env.DISCIPLE_FROM_EMAIL||'Kingdom Vibe Network <info@tickets.kvnlive.com>'})});
  res.status(201).json({disciple:delivered.disciple,trackingUrl,welcomeEmail:delivered.welcomeEmail});
});
app.put('/api/disciples/:id', auth, owner, (req,res)=>{
  const d=readStore(),x=d.disciples.find(v=>v.id===req.params.id); if(!x||!(req.user.role==='owner'||x.organizationId===req.user.organizationId)) return res.status(404).json({error:'Disciple not found.'});
  if(req.body.handle!==undefined){try{const previous=x.handle;if(changeDiscipleHandle(d,x,req.body.handle)){logAudit(d,req.user,'disciple.handle_changed','disciple',x.id,{previous,handle:x.handle});}}catch(error){return res.status(error.statusCode||400).json({error:error.message});}}
  for(const k of ['name','email','status','payoutMethod','payoutNotes']) if(req.body[k]!==undefined)x[k]=req.body[k]; if(req.body.defaultCommissionPercent!==undefined)x.defaultCommissionPercent=Math.max(0,Math.min(100,Number(req.body.defaultCommissionPercent)||0)); writeStore(d);res.json({disciple:x});
});
app.post('/api/disciples/:id/event-rate', auth, owner, (req,res)=>{
  const d=readStore(),x=d.disciples.find(v=>v.id===req.params.id),e=d.events.find(v=>v.id===req.body.eventId); if(!x||!e||!(req.user.role==='owner'||(x.organizationId===req.user.organizationId&&e.organizationId===req.user.organizationId))) return res.status(403).json({error:'No access.'});
  const percent=Math.max(0,Math.min(100,Number(req.body.percent)||0)); x.eventRates ||= []; const prior=x.eventRates.find(v=>v.eventId===e.id); if(prior)prior.percent=percent;else x.eventRates.push({eventId:e.id,percent}); writeStore(d);res.json({disciple:x});
});
app.get('/api/disciples/:code/resolve',(req,res)=>{ const d=readStore(),x=d.disciples.find(v=>v.code===String(req.params.code||'').toUpperCase()&&v.status==='active'); if(!x)return res.status(404).json({error:'Disciple not found.'}); res.json({disciple:{id:x.id,name:x.name,code:x.code,handle:x.handle||''}}); });
function activeAffiliate(store,handle,code){
  return store.disciples.find(x=>x.status==='active'&&(code?x.code===String(code).toUpperCase():[x.handle,...(x.handleAliases||[])].some(h=>String(h||'').toLowerCase()===String(handle||'').toLowerCase())));
}
function publicAffiliate(req,res,handle,code){
  res.set('Cache-Control','no-store');const x=activeAffiliate(readStore(),handle,code);
  if(!x)return res.status(404).json({error:'Disciple link not found.'});
  return res.json({handle:x.handle,code:x.code});
}
app.get('/api/affiliates/:handle',(req,res)=>publicAffiliate(req,res,req.params.handle));
app.get('/api/affiliates',(req,res)=>{if(!/^[A-Z0-9]{1,40}$/i.test(String(req.query.code||'')))return res.status(400).json({error:'Invalid referral code.'});return publicAffiliate(req,res,'',req.query.code);});
function discipleRedirect(req,res,handle){
  const x=activeAffiliate(readStore(),handle);res.set('Cache-Control','no-store');
  if(!x)return res.status(404).send('Disciple link not found.');
  return res.redirect(302,'https://kvnlive.com/affiliate/'+encodeURIComponent(x.handle));
}
app.get('/affiliate/:handle',(req,res)=>discipleRedirect(req,res,req.params.handle));
app.get('/disciple/:handle',(req,res)=>discipleRedirect(req,res,req.params.handle));
app.get('/:handle',(req,res,next)=>{ const host=String(req.headers.host||'').split(':')[0].toLowerCase(); if(host!=='disciple.kvnlive.com')return next(); return discipleRedirect(req,res,req.params.handle); });
app.post('/api/disciple-commissions/:id/mark-paid', auth, owner, (req,res)=>{
  try{const d=readStore(),result=markDiscipleCommissionPaid(d,{commissionId:req.params.id,paymentReference:req.body.paymentReference,actorId:req.user.id},{id});writeStore(d);res.json(result);}
  catch(error){res.status(error.statusCode||400).json({error:error.message});}
});

app.post('/api/disciple-community-bonuses/:id/mark-paid',auth,owner,(req,res)=>{
  if(process.env.COMMUNITY_BONUS_LEGAL_APPROVED!=='true')return res.status(409).json({error:'Licensed-counsel approval is required before Community Bonus payouts.'});
  const d=readStore(),bonus=d.discipleCommunityBonuses.find(x=>x.id===req.params.id);if(!bonus)return res.status(404).json({error:'Community Bonus not found.'});
  if(bonus.status==='reversed')return res.status(409).json({error:'Reversed Community Bonus cannot be paid.'});
  bonus.status='paid';bonus.paidAt=new Date().toISOString();bonus.paymentReference=String(req.body.paymentReference||'manual');writeStore(d);res.json({bonus});
});

app.post('/api/disciples/:id/leader-status',auth,owner,(req,res)=>{try{const d=readStore(),disciple=setLeaderStatus(d,{discipleId:req.params.id,active:req.body.active,reason:req.body.reason,actorId:req.user.id},{id});writeStore(d);res.json({disciple});}catch(error){res.status(error.statusCode||400).json({error:error.message});}});
app.post('/api/disciple-teams/assign',auth,owner,(req,res)=>{try{const d=readStore(),assignment=assignTeamMember(d,{leaderId:req.body.leaderId,memberId:req.body.memberId,source:req.body.source,reason:req.body.reason,actorId:req.user.id},{id});writeStore(d);res.status(201).json({assignment});}catch(error){res.status(error.statusCode||400).json({error:error.message});}});
app.post('/api/disciple-teams/:assignmentId/end',auth,owner,(req,res)=>{try{const d=readStore(),assignment=endTeamAssignment(d,{assignmentId:req.params.assignmentId,reason:req.body.reason,actorId:req.user.id},{id});writeStore(d);res.json({assignment});}catch(error){res.status(error.statusCode||400).json({error:error.message});}});
app.post('/api/disciples/:id/bundles/complimentary',auth,owner,(req,res)=>{try{const d=readStore(),action=awardLeaderBundle(d,{...req.body,discipleId:req.params.id,actorId:req.user.id},{id});writeStore(d);res.status(201).json({action});}catch(error){res.status(error.statusCode||400).json({error:error.message});}});
app.post('/api/disciples/:id/bundles/invite',auth,owner,(req,res)=>{try{const d=readStore(),action=inviteMemberBundle(d,{...req.body,discipleId:req.params.id,actorId:req.user.id},{id});writeStore(d);res.status(201).json({action});}catch(error){res.status(error.statusCode||400).json({error:error.message});}});
app.post('/api/disciple-commissions/:id/reverse', auth, owner, (req,res)=>{
  try{const d=readStore(),result=reverseDiscipleCommission(d,{commissionId:req.params.id,reason:req.body.reason,actorId:req.user.id},{id,reverseCommunityBonus:reverseCommunityBonusForCommission});writeStore(d);res.json(result);}
  catch(error){res.status(error.statusCode||400).json({error:error.message});}
});

app.post('/api/disciples/:id/credit-sale', auth, owner, (req,res)=>{
  try{const d=readStore(),commission=creditDiscipleSale(d,{...req.body,discipleId:req.params.id,actorId:req.user.id},{id,createCommunityBonus});writeStore(d);res.status(201).json({commission});}
  catch(error){res.status(error.statusCode||400).json({error:error.message});}
});

function sendDiscipleCsv(res,filename,csv){res.type('text/csv').set('Content-Disposition',`attachment; filename="${filename}"`).send(csv);}
app.get('/api/disciples/export/applications.csv',auth,owner,(req,res)=>{const d=readStore();sendDiscipleCsv(res,'kvn-disciple-applications.csv',discipleApplicationsCsv(d.discipleApplications));});
app.get('/api/disciples/export/disciples.csv',auth,owner,(req,res)=>{const d=readStore();sendDiscipleCsv(res,'kvn-disciples.csv',disciplesCsv(d.disciples));});
app.get('/api/disciples/export/commissions.csv',auth,owner,(req,res)=>{const d=readStore();sendDiscipleCsv(res,'kvn-disciple-commissions.csv',discipleCommissionsCsv(d.discipleCommissions,d.disciples));});
app.get('/api/disciples/export/payouts.csv',auth,owner,(req,res)=>{const d=readStore();sendDiscipleCsv(res,'kvn-disciple-payouts.csv',disciplePayoutsCsv(d.disciplePayouts,d.disciples));});
app.post('/api/discounts', auth, (req,res)=>{ const d=readStore(); const e=d.events.find(x=>x.id===req.body.eventId); if(!e||!canManage(req.user,e)) return res.status(403).json({error:'No access.'}); const disc={id:id('disc'),eventId:e.id,code:String(req.body.code||'').toUpperCase().replace(/\s/g,''),type:req.body.type==='fixed'?'fixed':'percent',value:Math.max(0,Number(req.body.value)||0),active:true,maxUses:Math.max(1,Number(req.body.maxUses)||100),uses:0}; if(!disc.code) return res.status(400).json({error:'Code required.'}); d.discounts.push(disc); writeStore(d); res.status(201).json({discount:disc}); });

app.post('/api/community-pass',(req,res)=>{res.set({'Cache-Control':'no-store, private','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow'});const result=readCommunityPass(readStore(),req.body.token);return result?res.json(result):res.status(404).json({error:'This private pass link is not valid. Please use your confirmation email.'});});
const communityLimits=new Map();
app.post('/api/community-rsvp',async(req,res)=>{
 res.set({'Cache-Control':'no-store, private','Referrer-Policy':'no-referrer'});
 if(req.headers.origin&&!['https://kvnlive.com',new URL(baseUrl).origin].includes(req.headers.origin))return res.status(403).json({error:'Use the KV Live website.'});
 const key=commerceClientIdentity(req),now=Date.now();for(const [key,value] of communityLimits)if(value.until<now)communityLimits.delete(key);
 const limit=communityLimits.get(key)||{count:0,until:now+600000};limit.count++;communityLimits.set(key,limit);
 if(limit.count>30||communityLimits.size>10000)return res.status(429).json({error:'Too many requests. Please try again later.'});
 try{const store=readStore(),{order,reused}=registerCommunityPass(store,req.body);if(!reused){queueCommunityFollowup(store,order,req.body,{trusted:commerceClientIdentity(req).startsWith('bridge:')});writeStore(store);}
 if(!reused){const event=store.events.find(e=>e.id===order.eventId);await sendConfirmation(order,event);const latest=readStore(),current=latest.orders.find(o=>o.id===order.id);if(current){current.confirmationEmail=order.confirmationEmail;writeStore(latest);}}
 return res.status(reused?200:201).json({orderId:order.id,tickets:order.tickets.map(t=>({code:t.code,ticketName:t.ticketName})),emailStatus:order.confirmationEmail?.status||'pending'});
 }catch(error){res.status(error.statusCode||500).json({error:error.statusCode?error.message:'Unable to register. Please try again.'});}
});

app.post('/api/create-checkout-session', customerCheckout.middleware('ticket'), async (req,res)=>{
  try{
    const d=readStore(); const e=d.events.find(x=>x.id===req.body.eventId && x.status==='published'); if(!e) return res.status(404).json({error:'Event is not available for checkout.'});
    if(e.communityRsvp)return res.status(409).json({error:'KV Live is now free. Please RSVP for your free community pass.',rsvpUrl:'https://kvnlive.com/passes'});
    let sponsoredClaim=null;
    if(req.body.sponsoredClaimToken){try{sponsoredClaim=validateUpgrade(d,req.body);}catch(error){return res.status(error.statusCode||400).json({error:error.message});}}
    if(req.body.promotion){try{validatePromoVipRequest(e,req.body);}catch(error){return res.status(error.statusCode||400).json({error:error.message});}}
    const customer=normalizeCustomer(req.body.customer),customerErrors=validateCustomer(customer);if(customerErrors.length)return res.status(400).json({error:customerErrors[0]});
    const cart=Array.isArray(req.body.cart)?req.body.cart:[]; if(!cart.length) return res.status(400).json({error:'Your cart is empty.'});
    let subtotal=0, groupDiscountAmount=0, earlyReleaseDiscountAmount=0; const normalized=[]; const lineItems=[];
    for(const item of cart){
      const sourceProduct=e.products.find(x=>x.id===item.id); if(!sourceProduct||sourceProduct.retired||sourceProduct.salesClosed)return res.status(409).json({error:'This pass is no longer on sale. Please choose an available paid pass.'}); const canonical=canonicalPass(e,sourceProduct),p=(req.body.promotion===PROMO_VIP_OFFER||sponsoredClaim)&&canonical.id==='kv-all-access-2026'?promoVipProduct(canonical):canonical; if(p.salesEnd&&Date.now()>=Date.parse(p.salesEnd))return res.status(400).json({error:'The Community Pass release has ended. Please choose an available bundle.'});
      if(p.type==='ticket'){
        // Reserve all pending ticket units, including sponsored upgrades, before calling Stripe.
        const pending=d.orders.filter(o=>o.eventId===e.id&&reservesTicketInventory(o)).flatMap(o=>o.items||[]).filter(i=>i.productId===p.id).reduce((n,i)=>n+Number(i.quantity||0),0);
        const inCart=normalized.filter(i=>i.productId===p.id).reduce((n,i)=>n+i.quantity,0);
        if(Number(item.quantity)+inCart>ticketCapacity(e,p,d.orders))return res.status(409).json({error:'This bundle is reserved or sold out. Please try again later.'});
        let result;try{result=normalizeTicketCartItem(p,item);if(p.earlyRelease?.enabled)result=applyEarlyReleasePricing(result,p,pendingEarlyReleaseUnits(d.orders,e.id,p.id)+normalized.filter(x=>x.productId===p.id).reduce((n,x)=>n+Number(x.earlyReleaseQuantity||0),0));}catch(err){if(err.statusCode)return res.status(err.statusCode).json({error:err.message});throw err;}
        subtotal+=result.item.ticketSubtotal+result.apparelSubtotal;groupDiscountAmount+=result.item.groupDiscountPerUnit*result.item.quantity;normalized.push(result.item);
        earlyReleaseDiscountAmount+=Number(result.item.earlyReleaseDiscountAmount||0);
        for(const ticketLine of result.ticketLineItems||[result.ticketLineItem])lineItems.push({quantity:ticketLine.quantity,price_data:{currency:'usd',unit_amount:ticketLine.unitAmount,product_data:{name:ticketLine.name,description:ticketLine.description}}});
        for(const apparel of result.apparelLineItems){normalized.push({productId:null,name:apparel.name,type:'apparel-addon',quantity:apparel.quantity,unitAmount:apparel.unitAmount,regularUnitAmount:apparel.unitAmount,groupDiscountPerUnit:0});lineItems.push({quantity:apparel.quantity,price_data:{currency:'usd',unit_amount:apparel.unitAmount,product_data:{name:apparel.name,description:`Optional add-on for ${p.name}`}}});}
        continue;
      }
      const min=Math.max(1,Number(p.minPerOrder)||1),max=Math.max(min,Number(p.maxPerOrder)||20),step=Math.max(1,Number(p.quantityStep)||1); const q=Math.max(min,Math.min(Number(item.quantity)||min,max));
      if((q-min)%step!==0)return res.status(400).json({error:`${p.name} must be selected in increments of ${step}.`}); if(q>p.inventory-p.sold)return res.status(409).json({error:`Only ${p.inventory-p.sold} ${p.name} remaining.`});
      if(p.group?.enabled&&(q<Number(p.group.minQty||1)||q>Number(p.group.maxQty||9999)))return res.status(400).json({error:`${p.name} group quantity must be between ${p.group.minQty} and ${p.group.maxQty}.`});
      const unitGroupDiscount=groupDiscountFor(p,q), effectiveUnit=Math.max(0,p.price-unitGroupDiscount); groupDiscountAmount+=unitGroupDiscount*q;
      let name=p.name, size=item.size||null;
      if(p.type==='apparel'){ if(!p.options?.size?.includes(size))return res.status(400).json({error:`Select a valid size for ${p.name}.`});name+=` — ${size}`; }
      subtotal+=effectiveUnit*q; normalized.push({productId:p.id,name:p.name,type:p.type,size,quantity:q,unitAmount:effectiveUnit,regularUnitAmount:p.price,groupDiscountPerUnit:unitGroupDiscount}); lineItems.push({quantity:q,price_data:{currency:'usd',unit_amount:effectiveUnit,product_data:{name,description:p.description}}});
    }
    if(!normalized.length)return res.status(400).json({error:'No valid items.'});
    let promoDiscountAmount=0,discountCode='';if(req.body.discountCode){const disc=d.discounts.find(x=>x.eventId===e.id&&x.active&&x.code===String(req.body.discountCode).toUpperCase()&&x.uses<x.maxUses);if(disc){discountCode=disc.code;promoDiscountAmount=disc.type==='percent'?Math.round(subtotal*Math.min(disc.value,100)/100):Math.min(subtotal,Math.round(disc.value));}}
    const taxAmount=Math.round((subtotal-promoDiscountAmount)*(Number(e.taxRatePercent)||0)/100); const fees=feeBreakdown(e,normalized,promoDiscountAmount,taxAmount);
    if(taxAmount>0)lineItems.push({quantity:1,price_data:{currency:'usd',unit_amount:taxAmount,product_data:{name:'Taxes'}}}); if(fees.buyerKvnFee>0)lineItems.push({quantity:1,price_data:{currency:'usd',unit_amount:fees.buyerKvnFee,product_data:{name:'KVN Live Tickets Service Fee'}}}); if(fees.buyerMerchantFee>0)lineItems.push({quantity:1,price_data:{currency:'usd',unit_amount:fees.buyerMerchantFee,product_data:{name:'Merchant / Payment Processing Fee'}}});
    const discipleCode=String(req.body.discipleCode||'').toUpperCase(),disciple=d.disciples.find(x=>(sponsoredClaim?x.id===sponsoredClaim.discipleId:x.code===discipleCode)&&x.status==='active'),orderId=id('ord'); const total=subtotal-promoDiscountAmount+taxAmount+fees.buyerKvnFee+fees.buyerMerchantFee;
    if(!stripe)return res.status(503).json({error:'Stripe is not configured. Add STRIPE_SECRET_KEY to accept payments.',preview:{subtotal,groupDiscountAmount,earlyReleaseDiscountAmount,promoDiscountAmount,taxAmount,fees,total,orderId}});
    const expiration=checkoutExpiration(),checkoutExpiresAt=expiration.iso,expiresAt=expiration.unix;
    const sessionConfig={mode:'payment',line_items:lineItems,discounts:[],expires_at:expiresAt,success_url:`${baseUrl}/success.html?session_id={CHECKOUT_SESSION_ID}`,cancel_url:sponsoredClaim?`https://kvnlive.com/promo#pass=${sponsoredClaim.accessToken}`:`${baseUrl}/event.html?slug=${encodeURIComponent(e.slug)}${req.body.promotion===PROMO_VIP_OFFER?'&offer=full-access&promotion='+PROMO_VIP_OFFER:''}&checkout=cancelled`,customer_email:customer.email,billing_address_collection:'required',phone_number_collection:{enabled:true},metadata:{order_id:orderId,event_id:e.id,discount_code:discountCode,buyer_name:customer.name,disciple_code:disciple?.code||''},payment_intent_data:{metadata:{order_id:orderId,order_type:'event'}}};
    const org=d.organizations.find(o=>o.id===e.organizationId),discipleSplit=false; if(org?.stripeAccountId){sessionConfig.payment_intent_data={...sessionConfig.payment_intent_data,application_fee_amount:Math.max(0,fees.kvnFee),transfer_data:{destination:org.stripeAccountId}};}
    d.orders.push({id:orderId,...(sponsoredClaim?{orderType:'sponsored_upgrade',sponsoredClaimId:sponsoredClaim.id,checkoutSessionConfig:sessionConfig}:{}),promotion:(req.body.promotion===PROMO_VIP_OFFER||sponsoredClaim)?PROMO_VIP_OFFER:'',bundleWorkflowVersion:1,fulfillmentMethod:shirtFulfillmentMethod(),eventId:e.id,organizationId:e.organizationId,stripeSessionId:'',buyerName:customer.name,buyerEmail:customer.email,customer,cartId:req.body.cartId||'',items:normalized,amountSubtotal:subtotal,groupDiscountAmount,earlyReleaseDiscountAmount,promoDiscountAmount,discountAmount:promoDiscountAmount,taxAmount,feeBreakdown:fees,amountTotal:total,status:'pending',checkoutExpiresAt,tickets:[],discipleId:disciple?.id||'',discipleCode:disciple?.code||'',discipleSplitMode:discipleSplit,createdAt:new Date().toISOString()});writeStore(d);
    try{
      if(promoDiscountAmount>0){const coupon=await stripe.coupons.create({amount_off:promoDiscountAmount,currency:'usd',duration:'once',name:`${discountCode} discount`});if(coupon)sessionConfig.discounts=[{coupon:coupon.id}];}
      const session=await customerCheckout.createSession(req,{id:orderId},sessionConfig,'ticket',sponsoredClaim?{idempotencyKey:`sponsored-upgrade:${orderId}`}:{ }),latest=readStore(),pending=latest.orders.find(x=>x.id===orderId);if(pending){pending.stripeSessionId=session.id;if(pending.orderType==='sponsored_upgrade')pending.stripeCheckoutUrl=session.url;pending.checkoutExpiresAt=session.expires_at?new Date(session.expires_at*1000).toISOString():checkoutExpiresAt;writeStore(latest);}res.json(checkoutResponse(session));
    }catch(err){const latest=readStore(),pending=latest.orders.find(x=>x.id===orderId);if(pending&&pending.status==='pending'){pending.status='checkout_failed';pending.checkoutError=String(err.message||err);pending.updatedAt=new Date().toISOString();writeStore(latest);}throw err;}
  }catch(err){console.error(err);res.status(500).json({error:err.message||'Unable to start checkout.'});}
});

async function sendConfirmation(order,event,{force=false}={}){
  const result=await dispatchTicketConfirmation({order,event,apiKey:process.env.RESEND_API_KEY,from:process.env.EMAIL_FROM||'KVN Live Tickets <passes@tickets.kvnlive.com>',baseUrl,force});
  if(result.status==='failed'||result.status==='not_configured') console.error('Confirmation email error',order.id,result.error);
  else if(result.status==='sent') console.log('Confirmation email accepted',order.id,result.messageId);
  return result;
}

const sessionFinalizations=new Map();
async function finalizeSession(session){
 if(readStore().orders.some(o=>o.orderType==='reserved_upgrade'&&o.stripeSessionId===session.id))return reservedUpgrades.complete({sessionId:session.id},{verified:true});
 if(session.payment_status!=='paid')return;
 if(sessionFinalizations.has(session.id))return sessionFinalizations.get(session.id);
 const operation=finalizePaidSession(session);sessionFinalizations.set(session.id,operation);
 try{return await operation;}finally{sessionFinalizations.delete(session.id);}
}
async function notifyBundleStaff(order){
 if(order.bundleWorkflowVersion!==1||!(order.tickets||[]).some(t=>t.apparel||t.includedApparel))return;
 return deliverFulfillmentMessage({order,to:process.env.FULFILLMENT_EMAIL_TO||process.env.OWNER_EMAIL,apiKey:process.env.RESEND_API_KEY,from:process.env.EMAIL_FROM||'Kingdom Vibe Live <info@tickets.kvnlive.com>'});
}
function persistShopEmail(order){
 const latest=readStore(),current=latest.shopOrders.find(o=>o.id===order.id);if(!current)return;
 current.confirmationEmail=order.confirmationEmail;
 current.confirmationEmailAttempts=[...new Map([...(current.confirmationEmailAttempts||[]),...(order.confirmationEmailAttempts||[])].map(a=>[JSON.stringify(a),a])).values()];writeStore(latest);
}
function persistEmailResults(order,fields){
 const latest=readStore(),current=latest.orders.find(x=>x.id===order.id);if(!current)return;
 for(const key of fields)if(order[key]){
  if(key==='confirmationEmailAttempts'){const attempts=[...(current[key]||[]),...order[key]];current[key]=[...new Map(attempts.map(a=>[JSON.stringify(a),a])).values()];}
  else current[key]=order[key];
 }
 writeStore(latest);
}
async function finalizePaidSession(session){
  const d=readStore();
  const o=d.orders.find(x=>x.stripeSessionId===session.id||(x.orderType==='sponsored_upgrade'&&x.id===session.metadata?.order_id));
  if(!o) return o;
  if(o.orderType==='sponsored_upgrade')o.stripeSessionId=session.id;
  const e=d.events.find(x=>x.id===o.eventId);
  if(o.status==='paid'){
    if(o.confirmationEmail?.status!=='sent'){
      await sendConfirmation(o,e);
      persistEmailResults(o,['confirmationEmail','confirmationEmailAttempts']);
    }
    await notifyBundleStaff(o);persistEmailResults(o,['fulfillmentEmail']);
    return o;
  }
  if(o.status==='refunded'||o.refundedAt)return o;
  o.status='paid';
  o.stripePaymentIntentId=typeof session.payment_intent==='string'?session.payment_intent:session.payment_intent?.id||'';
  o.buyerEmail=session.customer_details?.email||o.buyerEmail;
  o.buyerName=session.customer_details?.name||o.buyerName;
  o.paidAt=new Date().toISOString();
  finalizeOrderItems(o,e,{id,ticketCode});
  if(o.orderType==='sponsored_upgrade')completeUpgrade(d,o);
  upgradePaidSeating(d);
  if(o.discountAmount){ const dc=d.discounts.find(x=>x.eventId===e.id&&x.code===session.metadata?.discount_code); if(dc)dc.uses++; }
  if(o.cartId){ const c=d.abandonedCarts.find(x=>x.id===o.cartId); if(c){ c.status='converted'; c.updatedAt=new Date().toISOString(); } }
  await processDiscipleCommission(d,o,e,session);
  if(o.discipleSplitMode){ const org=d.organizations.find(x=>x.id===o.organizationId); if(stripe&&org?.stripeAccountId&&session?.payment_intent&&!o.organizerTransferId){ try{ const pi=await stripe.paymentIntents.retrieve(session.payment_intent); const sourceCharge=typeof pi.latest_charge==='string'?pi.latest_charge:pi.latest_charge?.id; const platformFee=Math.round((o.amountTotal||0)*Number(o.platformFeePercent||d.settings.platformFeePercent||5)/100); const organizerAmount=Math.max(0,(o.amountTotal||0)-platformFee-(o.discipleCommissionAmount||0)); if(organizerAmount>0){ const tr=await stripe.transfers.create({amount:organizerAmount,currency:'usd',destination:org.stripeAccountId,...(sourceCharge?{source_transaction:sourceCharge}:{}),metadata:{order_id:o.id,organization_id:org.id,kind:'organizer_net'}}); o.organizerTransferId=tr.id; o.organizerTransferAmount=organizerAmount; } }catch(err){o.organizerTransferNote=`Organizer transfer pending: ${err.message}`;} }
  }
  writeStore(d);
  await sendConfirmation(o,e);
  persistEmailResults(o,['confirmationEmail','confirmationEmailAttempts']);
  await notifyBundleStaff(o);
  persistEmailResults(o,['fulfillmentEmail']);
  return o;
}

function expireSession(session){
  const d=readStore(),o=d.orders.find(x=>x.stripeSessionId===session.id||(x.orderType==='sponsored_upgrade'&&x.id===session.metadata?.order_id));
  if(!o||!['pending','checkout_failed'].includes(o.status))return o;
  o.status='expired';o.expiredAt=new Date().toISOString();writeStore(d);return o;
}

app.get('/api/tickets/:code/qr.svg', async (req,res)=>{
  const d=readStore(); const code=String(req.params.code||'').toUpperCase();
  const found=d.orders.some(o=>o.tickets?.some(t=>t.code===code));
  if(!found) return res.status(404).send('Ticket not found');
  const payload=`${baseUrl}/checkin.html?ticket=${encodeURIComponent(code)}`;
  const svg=await QRCode.toString(payload,{type:'svg',margin:1,width:320,errorCorrectionLevel:'M'});
  res.type('image/svg+xml').send(svg);
});

app.get('/api/checkout-session', async (req,res)=>{ try{ if(!stripe) return res.status(503).json({error:'Stripe not configured.'}); const session=await stripe.checkout.sessions.retrieve(req.query.session_id); let order;if(session.payment_status==='paid') order=await finalizeSession(session); else order=readStore().orders.find(x=>x.stripeSessionId===session.id); res.json({session:{id:session.id,payment_status:session.payment_status,amount_total:session.amount_total,customer_email:session.customer_details?.email},order}); }catch(e){ res.status(400).json({error:'Unable to load order.'}); } });

app.post('/api/checkin', auth, (req,res)=>{ if(!can(req.user,'checkin')) return res.status(403).json({error:'Check-in permission required.'}); const d=readStore(); const code=String(req.body.code||'').trim().toUpperCase(); for(const o of d.orders){ const t=o.tickets?.find(x=>x.code===code); if(t){ const e=d.events.find(x=>x.id===o.eventId); if(!canManage(req.user,e)) return res.status(403).json({error:'Ticket belongs to another organizer.'}); if(t.status==='replaced'||o.status==='refunded'||o.paymentAttention)return res.status(409).json({error:'This ticket is no longer valid. Use your current pass or contact the event team.'}); if(t.checkedIn) return res.status(409).json({error:'Already checked in.',ticket:t,event:e}); t.checkedIn=true;t.checkedInAt=new Date().toISOString();writeStore(d);return res.json({ok:true,ticket:t,event:e,buyerName:o.buyerName}); } } res.status(404).json({error:'Ticket not found.'}); });



app.post('/api/orders/:id/ship',auth,async(req,res)=>{
 const d=readStore(),order=d.orders.find(o=>o.id===req.params.id);if(!order)return res.status(404).json({error:'Order not found.'});
 const event=d.events.find(e=>e.id===order.eventId);if(!canManage(req.user,event)||!can(req.user,'orders'))return res.status(403).json({error:'No access.'});
 try{markBundleShipped(order,req.body);}catch(error){return res.status(409).json({error:error.message});}
 logAudit(d,req.user,'bundle.ship','order',order.id,{...order.bundleShipment});writeStore(d);
 const shipmentEmail=await deliverFulfillmentMessage({order,kind:'shipping',to:order.buyerEmail,apiKey:process.env.RESEND_API_KEY,from:process.env.EMAIL_FROM||'Kingdom Vibe Live <info@tickets.kvnlive.com>'});
 persistEmailResults(order,['shipmentEmail']);res.json({shipment:order.bundleShipment,shipmentEmail});
});
app.post('/api/orders/:id/fulfillment-notice',auth,async(req,res)=>{
 const d=readStore(),order=d.orders.find(o=>o.id===req.params.id);if(!order)return res.status(404).json({error:'Order not found.'});
 const event=d.events.find(e=>e.id===order.eventId);if(!canManage(req.user,event)||!can(req.user,'orders'))return res.status(403).json({error:'No access.'});
 if(order.status!=='paid')return res.status(409).json({error:'Only paid orders can enter fulfillment.'});
 await notifyBundleStaff(order);persistEmailResults(order,['fulfillmentEmail']);res.json({fulfillmentEmail:order.fulfillmentEmail});
});

app.post('/api/orders/:id/refund', auth, async (req,res)=>{ const snapshot=readStore(),o=snapshot.orders.find(x=>x.id===req.params.id);if(!o)return res.status(404).json({error:'Order not found.'});const e=snapshot.events.find(x=>x.id===o.eventId);if(!canManage(req.user,e))return res.status(403).json({error:'No access.'});if(o.status==='refunded')return res.json({order:o});if(!stripe)return res.status(503).json({error:'Stripe is not configured.'});const sess=await stripe.checkout.sessions.retrieve(o.stripeSessionId);if(!sess.payment_intent)return res.status(409).json({error:'No payment intent available.'});const f=e.feeSettings||{},fb=o.feeBreakdown||{};const refundable=Math.max(0,(o.amountTotal||0)-(f.refundKvnFees?0:(fb.buyerKvnFee||0))-(f.refundMerchantFees?0:(fb.buyerMerchantFee||0)));await stripe.refunds.create({payment_intent:sess.payment_intent,amount:refundable},{idempotencyKey:`event-refund:${o.id}`});const latest=readStore(),current=latest.orders.find(x=>x.id===o.id);if(!current)return res.status(409).json({error:'Order changed while refunding. Stripe refund was submitted; review the order before retrying.'});if(current.status!=='refunded'){current.status='refunded';current.refundAmount=refundable;current.refundedAt=new Date().toISOString();current.refundPolicyApplied={kvnFeesRefunded:Boolean(f.refundKvnFees),merchantFeesRefunded:Boolean(f.refundMerchantFees)};flagOrderCommissionsForReversal(latest,{orderId:current.id,reason:'Order refunded. Reverse or recover this commission according to payout state.'},{id});writeStore(latest);}res.json({order:current}); });

app.post('/api/organizations/:id/approve', auth, owner, (req,res)=>{ const d=readStore(); const org=d.organizations.find(o=>o.id===req.params.id); if(!org)return res.status(404).json({error:'Organization not found.'});org.status='approved';writeStore(d);res.json({organization:org}); });

app.post('/api/organizations/:id/connect', auth, async (req,res)=>{ const d=readStore(); const org=d.organizations.find(o=>o.id===req.params.id); if(!org||!(req.user.role==='owner'||req.user.organizationId===org.id))return res.status(403).json({error:'No access.'}); if(!stripe)return res.status(503).json({error:'Stripe is not configured.'}); if(!org.stripeAccountId){ const account=await stripe.accounts.create({type:'express',country:'US',email:req.user.email,capabilities:{card_payments:{requested:true},transfers:{requested:true}}});const latest=readStore(),current=latest.organizations.find(o=>o.id===org.id);if(!current)return res.status(409).json({error:'Organization no longer exists.'});current.stripeAccountId ||= account.id;org.stripeAccountId=current.stripeAccountId;writeStore(latest); } const link=await stripe.accountLinks.create({account:org.stripeAccountId,refresh_url:`${baseUrl}/dashboard.html?connect=refresh`,return_url:`${baseUrl}/dashboard.html?connect=complete`,type:'account_onboarding'});res.json({url:link.url}); });


// ---------------- KVN LIVE TICKETS v3 PRODUCTION FEATURES ----------------
function logAudit(d, user, action, entityType, entityId, meta={}){
  d.auditLogs.unshift({id:id('log'),userId:user?.id||'system',userName:user?.name||'System',action,entityType,entityId,meta,createdAt:new Date().toISOString()});
  d.auditLogs=d.auditLogs.slice(0,2000);
}
function can(user, permission){
  if(user?.role==='owner') return true;
  if(user?.role==='organizer') return true;
  if(user?.role==='staff') return (user.permissions||[]).includes(permission);
  return false;
}
function csvEscape(v=''){ const s=String(v??''); return `"${s.replaceAll('"','""')}"`; }

app.post('/api/events/:id/media', auth, (req,res)=>{
  const d=readStore(); const e=d.events.find(x=>x.id===req.params.id); if(!e||!canManage(req.user,e)) return res.status(403).json({error:'No access.'});
  const dataUrl=String(req.body.dataUrl||''); const kind=String(req.body.kind||'hero').replace(/[^a-z0-9_-]/gi,'');
  const m=dataUrl.match(/^data:image\/(png|jpeg|webp);base64,(.+)$/); if(!m) return res.status(400).json({error:'Upload PNG, JPG, or WEBP.'});
  const buf=Buffer.from(m[2],'base64'); if(buf.length>4*1024*1024) return res.status(413).json({error:'Image must be under 4 MB.'});
  const ext=m[1]==='jpeg'?'jpg':m[1]; const fileName=`${e.id}-${kind}-${Date.now()}.${ext}`; const out=pathJoin(uploadDir,fileName); fsWrite(out,buf);
  e.media ||= {}; e.media[kind]=`/uploads/${fileName}`; logAudit(d,req.user,'media.upload','event',e.id,{kind}); writeStore(d); res.json({url:e.media[kind],event:e});
});

app.post('/api/staff', auth, (req,res)=>{
  if(req.user.role!=='owner'&&req.user.role!=='organizer') return res.status(403).json({error:'No access.'});
  const d=readStore(); const orgId=req.user.role==='owner'?(req.body.organizationId||req.user.organizationId):req.user.organizationId;
  const permissions=Array.isArray(req.body.permissions)?req.body.permissions.filter(x=>['checkin','attendees','orders','events','refunds'].includes(x)):['checkin'];
  const user={id:id('usr'),name:String(req.body.name||'Staff Member'),email:String(req.body.email||''),role:'staff',organizationId:orgId,permissions}; d.users.push(user); logAudit(d,req.user,'staff.create','user',user.id,{permissions}); writeStore(d); res.status(201).json({user:safeUser(user),permissions});
});
app.delete('/api/staff/:id', auth, (req,res)=>{ const d=readStore(); const u=d.users.find(x=>x.id===req.params.id&&x.role==='staff'); if(!u||!(req.user.role==='owner'||u.organizationId===req.user.organizationId)) return res.status(404).json({error:'Staff not found.'}); d.users=d.users.filter(x=>x.id!==u.id); logAudit(d,req.user,'staff.remove','user',u.id); writeStore(d); res.json({ok:true}); });

app.get('/api/events/:id/attendees.csv', auth, (req,res)=>{
  const d=readStore(), e=d.events.find(x=>x.id===req.params.id); if(!e||!canManage(req.user,e)||!can(req.user,'attendees')) return res.status(403).json({error:'No access.'});
  const orders=d.orders.filter(o=>o.eventId===e.id&&['paid','complimentary'].includes(o.status));
  res.type('text/csv').set('Content-Disposition',`attachment; filename="${e.slug}-complete-report.csv"`).send(eventReportCsv(e,orders));
});

app.post('/api/tickets/:code/transfer', auth, (req,res)=>{
  const d=readStore(); const code=String(req.params.code).toUpperCase(); for(const o of d.orders){ const t=o.tickets?.find(x=>x.code===code); if(!t) continue; const e=d.events.find(x=>x.id===o.eventId); if(!canManage(req.user,e)||!can(req.user,'attendees')) return res.status(403).json({error:'No access.'}); t.holderName=String(req.body.name||t.holderName); t.holderEmail=String(req.body.email||''); t.transferredAt=new Date().toISOString(); logAudit(d,req.user,'ticket.transfer','ticket',t.id,{code,email:t.holderEmail}); writeStore(d); return res.json({ticket:t}); } res.status(404).json({error:'Ticket not found.'});
});
app.post('/api/orders/:id/resend', auth, async (req,res)=>{ const d=readStore(); const o=d.orders.find(x=>x.id===req.params.id); if(!o) return res.status(404).json({error:'Order not found.'}); const e=d.events.find(x=>x.id===o.eventId); if(!canManage(req.user,e)||!can(req.user,'orders')) return res.status(403).json({error:'No access.'}); const confirmationEmail=await sendConfirmation(o,e,{force:true}); const latest=readStore();logAudit(latest,req.user,'order.resend','order',o.id,{emailStatus:confirmationEmail.status});writeStore(latest);persistEmailResults(o,['confirmationEmail','confirmationEmailAttempts']); res.status(confirmationEmail.status==='sent'?200:502).json({ok:confirmationEmail.status==='sent',confirmationEmail}); });

app.post('/api/events/:id/custom-slug', auth, (req,res)=>{ const d=readStore(); const e=d.events.find(x=>x.id===req.params.id); if(!e||!canManage(req.user,e)) return res.status(403).json({error:'No access.'}); const slug=slugify(req.body.slug||''); if(slug.length<3) return res.status(400).json({error:'URL must be at least 3 characters.'}); if(d.events.some(x=>x.id!==e.id&&x.slug===slug)) return res.status(409).json({error:'That event URL is already taken.'}); const prior=e.slug; e.slug=slug;e.customSlug=slug;logAudit(d,req.user,'event.slug','event',e.id,{prior,slug});writeStore(d);res.json({event:e}); });

app.post('/api/organizations/:id/fee-plan', auth, owner, (req,res)=>{ const d=readStore(); const org=d.organizations.find(x=>x.id===req.params.id); const plan=d.settings.feePlans.find(x=>x.id===req.body.feePlanId); if(!org||!plan)return res.status(404).json({error:'Organization or fee plan not found.'}); org.feePlanId=plan.id;logAudit(d,req.user,'organization.fee_plan','organization',org.id,{plan:plan.id});writeStore(d);res.json({organization:org}); });
app.put('/api/events/:id/fees', auth, (req,res)=>{ const d=readStore(),e=d.events.find(x=>x.id===req.params.id);if(!e||!canManage(req.user,e))return res.status(403).json({error:'No access.'});const b=req.body||{};e.feeSettings={...(e.feeSettings||{}),strategy:['buyer','organizer','custom'].includes(b.strategy)?b.strategy:(e.feeSettings?.strategy||'buyer'),kvnPercent:clamp(b.kvnPercent??e.feeSettings?.kvnPercent??2.95,0,100),kvnFixedPerTicket:Math.max(0,Number(b.kvnFixedPerTicket??e.feeSettings?.kvnFixedPerTicket??195)),merchantPercent:clamp(b.merchantPercent??e.feeSettings?.merchantPercent??2.9,0,100),merchantFixed:Math.max(0,Number(b.merchantFixed??e.feeSettings?.merchantFixed??30)),merchantGrossUp:b.merchantGrossUp!==false,buyerPaysKvn:Boolean(b.buyerPaysKvn),buyerPaysMerchant:Boolean(b.buyerPaysMerchant),refundKvnFees:Boolean(b.refundKvnFees),refundMerchantFees:Boolean(b.refundMerchantFees)};writeStore(d);res.json({event:e}); });

app.post('/api/events/:id/tax', auth, (req,res)=>{ const d=readStore(); const e=d.events.find(x=>x.id===req.params.id);if(!e||!canManage(req.user,e))return res.status(403).json({error:'No access.'});e.taxRatePercent=Math.max(0,Math.min(20,Number(req.body.rate)||0));logAudit(d,req.user,'event.tax','event',e.id,{rate:e.taxRatePercent});writeStore(d);res.json({event:e}); });
app.post('/api/organizations/:id/payout-schedule', auth, (req,res)=>{ const d=readStore();const org=d.organizations.find(x=>x.id===req.params.id);if(!org||!(req.user.role==='owner'||req.user.organizationId===org.id))return res.status(403).json({error:'No access.'});const schedule=['daily','weekly','monthly','manual'].includes(req.body.schedule)?req.body.schedule:'weekly';org.payoutSchedule=schedule;logAudit(d,req.user,'payout.schedule','organization',org.id,{schedule});writeStore(d);res.json({organization:org}); });
app.post('/api/organizations/:id/payout', auth, async (req,res)=>{ const d=readStore(); const org=d.organizations.find(x=>x.id===req.params.id); if(!org||!(req.user.role==='owner'||req.user.organizationId===org.id))return res.status(403).json({error:'No access.'}); const amount=Math.max(0,Math.round(Number(req.body.amount)||0)); const payout={id:id('pay'),organizationId:org.id,amount,status:'scheduled',scheduledFor:req.body.scheduledFor||new Date().toISOString(),createdAt:new Date().toISOString()}; d.payouts.push(payout);logAudit(d,req.user,'payout.schedule','payout',payout.id,{amount});writeStore(d);res.status(201).json({payout,note:'Recorded for payout processing. Stripe Connect settlement timing is managed by the connected account configuration.'}); });

app.post('/api/carts/track', (req,res)=>{ const d=readStore(); const eventId=String(req.body.eventId||''); if(!d.events.some(e=>e.id===eventId)) return res.status(404).json({error:'Event not found.'}); const cartId=String(req.body.cartId||id('cart')); let c=d.abandonedCarts.find(x=>x.id===cartId); if(!c){c={id:cartId,eventId,createdAt:new Date().toISOString()};d.abandonedCarts.push(c);} c.items=req.body.items||[];c.email=String(req.body.email||c.email||'');c.amount=Math.max(0,Number(req.body.amount)||0);c.status=req.body.status==='converted'?'converted':'open';c.updatedAt=new Date().toISOString();writeStore(d);res.json({cartId}); });

app.get('/api/analytics', auth, (req,res)=>{ const d=readStore(); const events=req.user.role==='owner'?d.events:d.events.filter(e=>e.organizationId===req.user.organizationId); const ids=new Set(events.map(e=>e.id)); const orders=d.orders.filter(o=>ids.has(o.eventId)); const byDay={};orders.filter(o=>o.status==='paid').forEach(o=>{const day=(o.paidAt||o.createdAt).slice(0,10);byDay[day]=(byDay[day]||0)+(o.amountTotal||0)});res.json({salesByDay:Object.entries(byDay).sort().slice(-30).map(([date,total])=>({date,total})),abandoned:d.abandonedCarts.filter(c=>ids.has(c.eventId)&&c.status==='open'),conversion:{orders:orders.filter(o=>o.status==='paid').length,carts:d.abandonedCarts.filter(c=>ids.has(c.eventId)).length}}); });

app.get('/api/audit', auth, (req,res)=>{ const d=readStore(); let logs=d.auditLogs;if(req.user.role!=='owner')logs=logs.filter(l=>{const ev=d.events.find(e=>e.id===l.entityId); const usr=d.users.find(u=>u.id===l.userId); return ev?.organizationId===req.user.organizationId||usr?.organizationId===req.user.organizationId;});res.json({logs:logs.slice(0,300)}); });

app.post('/api/organizations/:id/onboarding', auth, (req,res)=>{ const d=readStore(),org=d.organizations.find(x=>x.id===req.params.id);if(!org||!(req.user.role==='owner'||req.user.organizationId===org.id))return res.status(403).json({error:'No access.'});org.onboarding={...(org.onboarding||{}),...(req.body.onboarding||{})};writeStore(d);res.json({organization:org}); });

app.get('/api/tickets/:code/wallet', (req,res)=>{ const d=readStore(); const o=d.orders.find(o=>o.tickets?.some(t=>t.code===String(req.params.code).toUpperCase()));if(!o)return res.status(404).json({error:'Ticket not found.'});const t=o.tickets.find(t=>t.code===String(req.params.code).toUpperCase());const e=d.events.find(e=>e.id===o.eventId);res.json({ticket:t,event:{title:e.title,date:e.date,venue:e.venue,location:e.location},apple:{ready:Boolean(process.env.APPLE_PASS_CERT),note:'Set Apple Wallet signing certificate variables to issue signed .pkpass files.'},google:{ready:Boolean(process.env.GOOGLE_WALLET_ISSUER_ID),note:'Set Google Wallet issuer credentials to create Add to Google Wallet links.'}}); });

app.get('/api/super-admin', auth, owner, (req,res)=>{ const d=readStore(); const paid=d.orders.filter(o=>o.status==='paid'); const volume=paid.reduce((n,o)=>n+(o.amountTotal||0),0);res.json({organizations:d.organizations,events:d.events,staff:d.users.filter(u=>u.role==='staff'),payouts:d.payouts,auditLogs:d.auditLogs.slice(0,50),abandonedCarts:d.abandonedCarts.filter(c=>c.status==='open'),feePlans:d.settings.feePlans,metrics:{grossVolume:volume,paidOrders:paid.length,organizers:d.organizations.length,publishedEvents:d.events.filter(e=>e.status==='published').length,openCarts:d.abandonedCarts.filter(c=>c.status==='open').length}}); });

const httpServer=app.listen(port,()=>console.log(`KVN Live Tickets v4 running at ${baseUrl}`));
process.once('SIGTERM',()=>{
  smsDispatcher.stop();
  httpServer.close(()=>process.exit(0));
  setTimeout(()=>process.exit(0),1000).unref();
});
