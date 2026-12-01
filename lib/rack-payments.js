import {verify} from 'node:crypto';
import {createPayPalClient} from './paypal-partnership.js';

const publicKey = "-----BEGIN PUBLIC KEY-----\nMFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE/y17lIHx16RZAqpV1TrcUJXOPK58\n+CPX9ov6NU9C35c3V1iCT700nNRV98aVx+bPMVe5Pu/nSqsELIvaN1HH9Q==\n-----END PUBLIC KEY-----\n";
const storeOrigin = 'https://the-consignment-edit-fj.fjohnson.chatgpt.site';
export function registerRackPayments(app, client = createPayPalClient()) {
  app.post('/api/luxre-rack/paypal', async (req,res) => {
    res.set('Cache-Control','no-store');
    const timestamp=req.get('x-rack-time') || '';
    const signature=req.get('x-rack-signature') || '';
    const signed=timestamp+'.'+JSON.stringify(req.body);
    if(!/^\d{13}$/.test(timestamp) || Math.abs(Date.now()-Number(timestamp))>120000 ||
       !verify('sha256',Buffer.from(signed),{key:publicKey,dsaEncoding:'ieee-p1363'},Buffer.from(signature,'base64'))) return res.sendStatus(403);
    const {action,reference,orderId,item,title,cents,shipping}=req.body;
    if(!/^LRR-[a-f0-9-]{36}$/.test(reference) || !/^SH-\d{3}$/.test(item) ||
       !Number.isSafeInteger(cents)||cents<=0||cents>1000000||shipping!==995) return res.sendStatus(400);
    const money=value=>({currency_code:'USD',value:(value/100).toFixed(2)});
    const amount=money(cents+shipping);
    try {
      if(action==='create') {
        const result=await client.createRack(reference,{
          intent:'CAPTURE',purchase_units:[{reference_id:item,custom_id:reference,invoice_id:reference,description:'LuxRe Rack · '+title,
          items:[{name:String(title).slice(0,127),sku:item,quantity:'1',category:'PHYSICAL_GOODS',unit_amount:money(cents)}],
          amount:{...amount,breakdown:{item_total:money(cents),shipping:money(shipping)}}}],
          payment_source:{paypal:{experience_context:{brand_name:'LuxRe Rack',shipping_preference:'GET_FROM_FILE',user_action:'PAY_NOW',
          return_url:storeOrigin+'/checkout.html?ref='+reference,cancel_url:storeOrigin+'/#collection'}}}});
        const approval=result.links?.find(l=>['approve','payer-action'].includes(l.rel))?.href;
        if(!/^https:\/\/www\.(sandbox\.)?paypal\.com\/checkoutnow\?/.test(approval||'')||!result.id)throw Error();
        return res.json({orderId:result.id,approval});
      }
      if(!['inspect','capture'].includes(action)||!/^\w{8,32}$/.test(orderId))return res.sendStatus(400);
      let order=await client.get(orderId);
      const unit=order.purchase_units?.[0];
      if(order.id!==orderId || order.purchase_units.length!==1 || unit.custom_id!==reference || unit.reference_id!==item ||
         unit.amount.value!==amount.value || unit.amount.currency_code!=='USD') return res.sendStatus(409);
      if(unit.shipping?.address?.country_code!=='US')return res.status(422).json({message:'Shipping is available to U.S. addresses only.'});
      if(action==='capture' && order.status==='APPROVED')order=await client.capture(orderId,reference);
      const payment=order.purchase_units?.[0]?.payments?.captures?.[0];
      const paid=order.status==='COMPLETED' && payment?.status==='COMPLETED' && payment.amount?.value===amount.value && payment.amount?.currency_code==='USD';
      return res.json({approved:order.status==='APPROVED',paid,captureId:paid?payment.id:null,shipping:paid?unit.shipping:null});
    } catch {return res.status(503).json({message:'PayPal is temporarily unavailable.'});}
  });
}
