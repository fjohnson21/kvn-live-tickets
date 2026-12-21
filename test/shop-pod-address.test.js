import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeDropShippingAddress } from '../lib/shop-pod-address.js';
const sample={name:'Example Buyer',line1:'100 Sample Street',city:'Villa Rica',state:'ga',postal_code:'30180'};
test('Drop 001 shipping only accepts complete contiguous US addresses',()=>{
 assert.deepEqual(normalizeDropShippingAddress(sample),{name:'Example Buyer',address:{line1:'100 Sample Street',city:'Villa Rica',state:'GA',postal_code:'30180',country:'US'}});
 for(const addr of [{...sample,state:'AK'},{...sample,state:'HI'},{...sample,state:'PR'},{...sample,postal_code:'96701'},{...sample,country:'CA'},{...sample,line1:''}])assert.throws(()=>normalizeDropShippingAddress(addr));
 assert.doesNotThrow(()=>normalizeDropShippingAddress({...sample,state:'DC',postal_code:'20001-1234'}));
});
