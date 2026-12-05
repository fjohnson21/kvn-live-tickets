import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {JSDOM} from 'jsdom';
test('owner list escapes malicious recipient names and separates status columns',async()=>{const dom=new JSDOM('<div id="agreementsRoot"></div><dialog id="agreementsDialog"></dialog>',{runScripts:'outside-only',url:'https://test.example'});dom.window.eval(fs.readFileSync('public/performance-agreements.js','utf8'));dom.window.KVNAgreements.init({user:{role:'owner'},api:async()=>({agreements:[{id:'safe',name:'<img src=x onerror=alert(1)>',email:'x@example.com',source:'external',attempts:[{status:'accepted'}],views:null,acceptedAt:null}],sourceConfigured:true,issuanceEnabled:false,sync:null})});await new Promise(r=>setTimeout(r,0));assert.equal(dom.window.document.querySelectorAll('img').length,0);assert.match(dom.window.document.body.textContent,/Provider accepted/);assert.match(dom.window.document.body.textContent,/Not tracked/);assert.match(dom.window.document.body.textContent,/Outstanding/);dom.window.KVNAgreements.clear();assert.equal(dom.window.document.getElementById('agreementsRoot').textContent,'');dom.window.close()});
test('public signing page requires consent and contains no third-party trackers',()=>{const html=fs.readFileSync('public/performance-agreement.html','utf8');assert.match(html,/id="consent"[^>]*required/);assert.match(html,/id="code"/);assert.ok(!/https?:\/\//.test(html));const js=fs.readFileSync('public/performance-agreement.js','utf8');assert.ok(!js.includes('innerHTML'));assert.match(js,/location.hash/)});

test('owner can record mailed receipt and then open payment setup without e-signature label',async()=>{
 const dom=new JSDOM('<div id="agreementsRoot"></div><dialog id="agreementsDialog"></dialog>',{runScripts:'outside-only',url:'https://test.example'});
 const {document,HTMLDialogElement}=dom.window;
 HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','')};
 HTMLDialogElement.prototype.close=function(){this.removeAttribute('open')};
 let a={id:'legacy',source:'external',name:'Fixture Signer',email:'fixture@example.test',eventKey:'fixture-event',hash:'fixture-hash',version:2,acceptedAt:null,versions:[{number:2,hash:'fixture-hash',text:'Fixture Terms'}],attempts:[]};
 let post;
 const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
 dom.window.eval(fs.readFileSync('public/performance-agreements.js','utf8'));
 dom.window.KVNAgreements.init({user:{role:'owner'},api:async(url,options)=>{
  if(url.endsWith('/record-mailed-receipt')){post=JSON.parse(options.body);a={...a,mailedReceipt:{method:'signed_by_mail',recordedAt:'2026-12-05T00:00:00Z',receivedOn:null}};return a;}
  return url.endsWith('/legacy')?a:{agreements:[a],sourceConfigured:true};
 }});
 await tick();document.querySelector('[data-agreement]').click();await tick();
 const form=document.querySelector('#mailedReceiptForm');assert.ok(form);
 assert.equal(document.querySelector('#paymentSetup'),null);
 form.elements.confirm.checked=true;form.requestSubmit();await tick();
 assert.equal(post.hash,a.hash);assert.equal(post.email,a.email);assert.equal(post.confirm,true);assert.equal(post.receivedOn,'');
 assert.match(document.querySelector('#agreementsDialog').textContent,/Signed by mail/);
 assert.match(document.querySelector('#agreementsDialog').textContent,/Not supplied/);
 assert.ok(document.querySelector('#paymentSetup'));
 assert.doesNotMatch(document.querySelector('#agreementsDialog').textContent,/Identity method:/);
 dom.window.close();
});
