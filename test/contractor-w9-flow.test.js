import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {registerContractorIntake,unseal} from '../lib/contractor-intake.js';

test('electronic W-9 is optional, separately certified, encrypted and joined to one direct-deposit receipt',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'kv-w9-test-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const payee={id:'dummy',name:'Synthetic Payee',email:'fixture@example.invalid',eventKey:'Synthetic event',acceptance:{email:'fixture@example.invalid',hash:'signed-agreement-fixture'}};
 const data={agreements:[payee]};
 const store={read:()=>data,mutate:fn=>fn(data)}, k=crypto.randomBytes(32),handlers=new Map(), mail=[];
 const env={KV_CONTRACTOR_VAULT_KEY_V1:k.toString('base64'),RESEND_API_KEY:'mock',OWNER_EMAIL:'finance@example.invalid'};
 const route=(path,...h)=>handlers.set(path,h.at(-1));
 const install=()=>registerContractorIntake({get(){},post:route},{auth(){},owner(){},store,dir,env,send:async payload=>{mail.push(payload);return {status:'accepted',messageId:'synthetic'}}});
 install();
 const origin='https://kvn-live-tickets.onrender.com';
 async function post(action,body,admin=false) {
  const s={statusCode:200,set(){},status(n){this.statusCode=n;return this},json(value){this.value=value;return this}};
  await handlers.get((admin?'/api/performance-agreements/finance':'/api/contractor-intake')+'/'+action)({body,headers:{origin},user:{id:'fixture-owner'},sessionToken:'fixture-owner-session',is:()=>true},s);
  return s;
 }
 async function auth(t) {
  const sent=await post('code',{token:t});
  assert.equal(sent.statusCode,200);
  const code=mail.at(-1).text.match(/\b\d{8}\b/)[0];
  const v=await post('verify',{token:t,code});
  assert.equal(v.statusCode,200);
  return v.value;
 }
 const invite=async()=>(await post('invite',{id:payee.id},true)).value.url.split('#')[1];
 const token=await invite();
 const part=await auth(token);
 assert.equal(part.w9EsignEnabled,false);
 assert.equal((await post('w9',{session:part.session,w9:{}})).statusCode,409);
 env.KV_INTAKE_ESIGN_W9_ENABLED='1';
 const w9={name:'Synthetic Payee',businessName:'Synthetic Company',classification:'individual',foreignOwners:false,
  address:'123 Fictional Street',city:'Sanford',state:'NC',postalCode:'27330',tinType:'EIN',tin:'00-0000123',
  backupWithholding:false,certify:true,electronicConsent:true,signature:'Synthetic Payee'};
 assert.equal((await post('w9',{session:part.session,w9:{...w9,electronicConsent:false}})).statusCode,400);
 assert.equal((await post('w9',{session:part.session,w9:{...w9,certify:false}})).statusCode,400);
 assert.equal((await post('w9',{session:'a'.repeat(64),w9})).statusCode,403);
 const ach={holder:'Synthetic Payee',signature:'Synthetic Payee',routing:'021000021',account:'000009876543',confirmAccount:'000009876543',type:'Checking',usPerson:true,consent:true,w9Method:'electronic'};
 assert.equal((await post('submit',{session:part.session,...ach})).statusCode,409);
 assert.equal(payee.intake.submittedAt,undefined);
 const w=await post('w9',{session:part.session,w9});
 assert.equal(w.statusCode,200);
 assert.deepEqual(Object.keys(w.value).sort(),['ok','w9Signed','w9SignedAt']);
 assert.ok(!JSON.stringify(data).includes(w9.address));
 assert.ok(!JSON.stringify(data).includes('000000123'));
 assert.ok(!JSON.stringify(mail).includes(w9.address));
 assert.equal(payee.intake.submittedAt,undefined); // W-9 certification does not authorize ACH.
 const retry=await post('w9',{session:part.session,w9:{...w9,tin:'000000999'}});
 assert.deepEqual(retry.value,w.value); // Same verified invite cannot overwrite a certified form.
 const replacement=await invite();
 install(); // encrypted staged W-9 survives restarts and same-payee link reissue.
 const resumed=await auth(replacement);
 assert.equal(resumed.w9Signed,true);
 assert.equal(resumed.w9SignedAt,w.value.w9SignedAt);
 assert.equal((await post('submit',{session:part.session,...ach})).statusCode,403);
 assert.equal((await post('submit',{session:resumed.session,...ach,consent:false})).statusCode,400);
 const received=await post('submit',{session:resumed.session,...ach});
 assert.equal(received.statusCode,200);assert.equal(received.value.received,true);
 assert.ok(!Object.hasOwn(received.value,'pdf'));
 assert.ok(!payee.intake.setupW9);
 const cipher=fs.readFileSync(path.join(dir,'contractor-vault-v1',payee.intake.record+'.json'),'utf8');
 assert.ok(!cipher.includes(ach.account)&&!cipher.includes(w9.address));
 const packet=unseal(JSON.parse(cipher),k,payee.id);
 assert.equal(packet.form,'Electronically signed W-9');
 assert.equal(Buffer.from(packet.pdf,'base64').subarray(0,5).toString(),'%PDF-');
 assert.equal(packet.w9Audit.documentHash,crypto.createHash('sha256').update(Buffer.from(packet.pdf,'base64')).digest('hex'));
 assert.equal(packet.w9Audit.formRevision,'March 2024');
 assert.equal(packet.w9Audit.signedAt,w.value.w9SignedAt);
 assert.ok(packet.w9Audit.verificationId&&packet.w9Audit.verifiedAt);
 assert.deepEqual((await post('submit',{session:resumed.session})).value,received.value);
 assert.equal(mail.filter(m=>m.subject==='KV Live payment setup received').length,0);
});
