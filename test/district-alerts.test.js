import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import express from 'express';
import {authentic} from '../lib/district-checkout.js';
import {registerDistrictAlerts} from '../lib/district-alerts.js';

test('122 applications use isolated consent, signed requests and a dedicated keyword',async t=>{
 const dir=mkdtempSync(tmpdir()+'/alerts-'),app=express();
 const {publicKey,privateKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
 const env={TXT180_API_KEY:'fake',TXT180_ACCOUNT_ID:'123',TXT180_SHORT_CODE:'2025550123',TXT180_KEYWORD:'OTHER',TXT180_SMS_SENDING_ENABLED:'true',SMS_PROVIDER:'txt180',RESEND_API_KEY:'fake'};
 const mail=[],xml=[],phone='+12025550123';
 let noContacts=true,stop=false,withdraw=false,fail=false;
 const readStore=()=>withdraw?{sms:{consentEvents:[{scopeId:'kvn',phone,purpose:'marketing',action:'withdraw',occurredAt:'2026-01-01'}]}}:{};
 const fetchImpl=async(url,r)=>{
  if(url==='https://api.resend.com/emails'){mail.push(JSON.parse(r.body));return Response.json({id:'synthetic'});}
  assert.equal(url,'https://secure.txtpkg.com/api.php');
  assert.match(r.body,/<keyword>122<\/keyword>/);
  xml.push(r.body);
  const cmd=r.body.match(/<command>(\w+)/)[1];
  if(noContacts&&cmd==='contact_list')return new Response('<sms><error><code>1000</code></error></sms>');
  if(fail&&cmd==='send_message')throw Error('timeout');
  const response={contact_list:'<contacts></contacts>',contact_add:'<contact_id>5</contact_id>',send_message:'<ok>1</ok>',contact_optout_list:stop?'<total_results>1</total_results><optouts><contact><number>'+phone+'</number><record_id>7</record_id></contact></optouts>':'<total_results>0</total_results>'};
  return new Response('<sms>'+response[cmd]+'</sms>');
 };
 registerDistrictAlerts(app,{express,readStore,env,dataDir:dir,fetchImpl,verify:(...args)=>authentic(...args,publicKey)});
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 t.after(()=>{server.close();rmSync(dir,{recursive:true,force:true});});
 const post=async(extra={},valid=true)=>{
  const body=JSON.stringify({action:'district-alert',keyword:'122',id:1,revision:0,kind:'directory',status:'pending',consentAt:1,mail:true,sms:true,email:'applicant@example.org',phone,...extra});
  const stamp=String(Date.now());
  const sig=sign('sha256',Buffer.from(stamp+'.'+body),{key:privateKey,dsaEncoding:'ieee-p1363'}).toString('base64');
  const r=await fetch('http://127.0.0.1:'+server.address().port+'/api/district122/alerts',{method:'POST',headers:{'content-type':'application/json','x-time':stamp,'x-signature':valid?sig:'invalid'},body});
  return r.ok?r.json():r.status;
 };
 assert.equal(await post({},false),403);assert.equal(await post({keyword:'OTHER'}),400);
 assert.deepEqual(await post({sms:false,mail:false}),{mail:'off',sms:'off'});
 assert.equal(xml.length+mail.length,0);
 assert.equal((await post({action:'district-alert-health'})).sms,'connected');
 assert.deepEqual(await post(),{mail:'accepted',sms:'accepted'});
 noContacts=false;await post();assert.equal(mail.length,1);assert.equal(xml.filter(x=>x.includes('send_message')).length,1);
 assert.equal(env.TXT180_KEYWORD,'OTHER');
 assert.match(xml.at(-1),/Reply STOP/);
 assert.equal((await post({status:'published'})).sms,'accepted');
 assert.match(mail.at(-1).text,/now live/);
 const token='a'.repeat(36);
 assert.equal((await post({kind:'tix',id:2,status:'changes',feedback:'Update profile',token})).mail,'accepted');
 assert.match(mail.at(-1).text,/#revise=/);assert(!xml.at(-1).includes(token));
 assert.equal((await post({kind:'tix',id:2,revision:1,status:'approved'})).sms,'accepted');
 assert.match(mail.at(-1).text,/approved as an event organizer/);
 stop=true;assert.equal((await post({id:3,status:'declined'})).sms,'opted_out');
 stop=false;withdraw=true;assert.equal((await post({id:4})).sms,'opted_out');
 withdraw=false;fail=true;assert.equal((await post({id:5})).sms,'unknown');
 const count=xml.length;await post({id:5});assert.equal(xml.length,count);
});
