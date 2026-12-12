import test from 'node:test';
import assert from 'node:assert/strict';
import {synchronizeKvnLive2026Event} from '../lib/kvn-live-2026.js';
import {allocateEarlyRelease} from '../lib/checkout.js';
test('free community offer replaces paid offers without deleting prior products',()=>{
 const s={events:[{slug:'kingdom-vibe-live-2026',products:[]}]};synchronizeKvnLive2026Event(s);const e=s.events[0],active=e.products.filter(p=>!p.salesClosed&&!p.retired);
 assert.deepEqual(active.map(p=>[p.name,p.price,p.includedApparel.mode]),[['Free Community Pass',0,'none']]);
 assert.equal(allocateEarlyRelease(active[0],2).subtotal,0);for(const id of ['kv-kingdom-premier-2026','kv-general-admission-2026','kv-all-access-2026'])assert.equal(e.products.find(p=>p.id===id).salesClosed,true);assert.match(e.layout.find(b=>b.id==='community-tickets').body,/Existing passes remain valid/);
});
