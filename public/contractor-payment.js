'use strict';
const el=id=>document.getElementById(id);
const invite=location.hash.slice(1);
const token=/^[a-f0-9]{64}$/.test(invite)?invite:'';
const receiptKey='kv-contractor-receipt-v1';
const states=new Set(['payment','review']);
const pdfLimit=4*1024*1024;
let session=null,busy=false,renewing=false;

// Never retain an invitation or banking/tax inputs in browser storage or history.
if(location.hash) history.replaceState(null,'',location.pathname);
function status(id,message){
 const node=el(id);
 node.textContent=message||'';
 node.hidden=!message;
}
function focus(id){
 el(id).focus({preventScroll:true});
 el(id).scrollIntoView?.({block:'nearest'});
}
function readReceipt(){
 try{return JSON.parse(sessionStorage.getItem(receiptKey));}catch{return null;}
}
function resetReceipt(){
 try{sessionStorage.removeItem(receiptKey);}catch{}
}
function cleanReceipt(data,kind){
 return {kind,receiptId:/^[a-zA-Z0-9-]{6,90}$/.test(data.receiptId||'')?data.receiptId:'',
  submittedAt:typeof data.submittedAt==='string'&&Number.isFinite(Date.parse(data.submittedAt))?data.submittedAt:'',
  emailStatus:data.emailStatus==='accepted'?'accepted':'pending'};
}
function showReceipt(data,kind,remember=true){
 const receipt=cleanReceipt(data,kind);
 if(remember){
  // Only the generic receipt, never the invite, session, name, email or form data.
  try{sessionStorage.setItem(receiptKey,JSON.stringify(receipt));}catch{}
 }
 el('deposit').reset();
 el('verify').reset();
 el('taxStatus').value='';
 el('person').textContent='';
 el('authorization').textContent='';
 session=null;
 el('login').hidden=true;
 el('setup').hidden=true;
 status('notice','');
 const review=kind==='review';
 el('pageTitle').textContent='Contractor setup confirmation';
 el('receiptTitle').textContent=review?'Tax review requested':'Payment setup received';
 el('receiptStatus').textContent=review?'Pending tax review':'Pending finance review';
 el('receiptMessage').textContent=review
  ?'Finance can follow up about the right tax documents using the email associated with your setup. No bank details were submitted.'
  :'We received your signed W-9 and direct deposit authorization. This confirms receipt only. It is not approval or confirmation that a payment has been sent.';
 el('receiptEmail').textContent=review?'':receipt.emailStatus==='accepted'
  ?'A confirmation email was sent to the email you verified. Check your spam folder if you don’t see it.'
  :'Your submission was saved, but we can’t yet confirm the email. You don’t need to submit again.';
 el('receiptRef').textContent=receipt.receiptId;
 el('receiptRef').hidden=el('receiptRefLabel').hidden=!receipt.receiptId;
 el('receiptDate').textContent=receipt.submittedAt?new Date(receipt.submittedAt).toLocaleString():'';
 el('receiptDate').hidden=el('receiptDateLabel').hidden=!receipt.submittedAt;
 el('receiptDetails').hidden=!receipt.receiptId&&!receipt.submittedAt;
 el('receipt').hidden=false;
 focus('receiptTitle');
}
async function post(action,body){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),action==='submit'?45000:30000);
 try{
  const r=await fetch('/api/contractor-intake/'+action,{method:'POST',credentials:'omit',cache:'no-store',headers:{'Content-Type':'application/json'},signal:controller.signal,body:JSON.stringify(body)});
  const payload=await r.json().catch(()=>null);
  if(!r.ok){
   const error=new Error(payload?.error||(r.status===413?'The W-9 is too large. Choose a PDF up to 4 MiB.':'The portal couldn’t finish that request. Please try again.'));
   error.status=r.status; error.code=payload?.code;
   throw error;
  }
  if(!payload||typeof payload!=='object')throw new Error('No confirmation was returned.');
  return payload;
 }catch(e){
  if(e.status)throw e;
  throw new Error(action==='submit'
   ?'We couldn’t confirm receipt. Keep this page open and check for a confirmation email before trying again.'
   :'We couldn’t reach the portal. Check your connection and try again.');
 }finally{clearTimeout(timer);}
}
function bind(id,target,loading,fn){
 const node=el(id);
 const form=node.tagName==='FORM';
 node.addEventListener(form?'submit':'click',async e=>{
  e.preventDefault();
  if(busy)return;
  busy=true;
  const button=form?node.querySelector('button[type=submit]'):node;
  button.disabled=true;
  node.setAttribute('aria-busy','true');
  status(target,loading);
  try{await fn(node);}
  catch(err){
   status(target,err.message);
   if(['deposit','refer'].includes(id)&&err.status===403){
    session=null;
    if(token)el('verifyAgain').hidden=false;
   }
  }finally{button.disabled=false;node.removeAttribute('aria-busy');busy=false;}
 });
}
function taxPath(){
 const domestic=el('taxStatus').value==='us';
 el('foreign').hidden=el('taxStatus').value!=='review';
 el('deposit').hidden=!domestic;
 el('taxFields').disabled=el('bankFields').disabled=!domestic;
 status('submitStatus','');
}
el('taxStatus').addEventListener('change',taxPath);
bind('send','sendStatus','Sending code…',async()=>{
 const d=await post('code',{token});
 el('verify').hidden=false;
 el('send').textContent='Send a new verification code';
 status('sendStatus','Check your email for the eight-digit code. Check your spam folder if it doesn’t arrive.');
 el('verify').elements.code.focus();
});
bind('verify','sendStatus','Verifying…',async form=>{
 const d=await post('verify',{token,code:form.elements.code.value});
 if(typeof d.session!=='string'||!d.session)throw new Error('Verification wasn’t confirmed. Request a new code.');
 session=d.session;
 form.reset();
 el('person').textContent=[d.name,d.event].filter(Boolean).join(' · ');
 el('authorization').textContent=d.authorization;
 const expires=Date.parse(d.expiresAt);
 status('sessionTime',Number.isFinite(expires)?'Email verification is valid until '+new Date(expires).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})+' on this device.':'');
 el('login').hidden=true;
 el('setup').hidden=false;
 el('verifyAgain').hidden=true;
 if(!renewing)taxPath();
 renewing=false;
 status('submitStatus','');
 focus('setupTitle');
});
el('verifyAgain').addEventListener('click',()=>{
 if(!token||busy)return;
 renewing=true;
 el('setup').hidden=true;
 el('login').hidden=false;
 el('verify').reset();
 el('verify').hidden=true;
 el('loginStep').textContent='Session renewal';
 el('loginTitle').textContent='Verify your email again';
 el('loginHelp').textContent='Get a new verification code. Keep this page open so the details you already entered stay available.';
 status('sendStatus','');
 focus('loginTitle');
});
bind('refer','submitStatus','Requesting tax review…',async()=>{
 if(!session)throw new Error('Verify your email again before continuing.');
 const d=await post('review',{session});
 showReceipt(d,'review');
});
function readPDF(file){
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(String(reader.result).split(',')[1]);
  reader.onerror=()=>reject(new Error('Unable to read the PDF. Select the file again.'));
  reader.readAsDataURL(file);
 });
}
bind('deposit','submitStatus','Submitting to Finance. Keep this page open…',async form=>{
 if(!session)throw new Error('Verify your email again before continuing.');
 if(el('taxStatus').value!=='us')throw new Error('Choose the right tax document path first.');
 const f=form.elements,file=f.pdf.files[0];
 if(!file||!file.size||file.size>pdfLimit)throw new Error('Choose a completed signed W-9 PDF up to 4 MiB.');
 if(f.account.value!==f.confirmAccount.value)throw new Error('The account numbers must match.');
 const pdf=await readPDF(file);
 const d=await post('submit',{session,pdf,usPerson:true,completedW9:f.w9.checked,holder:f.holder.value.trim(),type:f.type.value,routing:f.routing.value,account:f.account.value,confirmAccount:f.confirmAccount.value,signature:f.signature.value.trim(),consent:f.consent.checked});
 if(d.received!==true&&d.ok!==true)throw new Error('Receipt couldn’t be confirmed. Check for a confirmation email before trying again.');
 showReceipt(d,'payment');
});
if(invite)resetReceipt();
if(token)taxPath();
else{
 const cached=!invite&&readReceipt();
 if(cached&&states.has(cached.kind))showReceipt(cached,cached.kind,false);
 else{
  el('login').hidden=true;
  status('notice','Open the individual payment setup link from your original KV Production email. If the link is unavailable or expired, contact Production for a fresh link.');
 }
}
