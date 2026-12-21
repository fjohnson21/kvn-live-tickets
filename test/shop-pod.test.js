import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizePrintOnDemand, isPrintOnDemand } from '../lib/shop-pod.js';

test('prices separate merchandise and mixed-size bundles on the server', () => {
  const tee={productId:'drop001-tee',size:'M',quantity:1};
  const hoodie={productId:'drop001-hoodie',size:'XL',quantity:1};
  const bundle={productId:'drop001-bundle',teeSize:'M',hoodieSize:'XL',quantity:1};
  assert.equal(normalizePrintOnDemand([tee]).totals.merchandiseSubtotal,3000);
  assert.equal(normalizePrintOnDemand([hoodie]).totals.merchandiseSubtotal,6000);
  const result=normalizePrintOnDemand([bundle]);
  assert.deepEqual(result.lines.map(x=>[x.size,x.unitAmount]),[['M',3000],['XL',4000]]);
  assert.deepEqual(result.totals,{merchandiseSubtotal:7000});
  assert.equal(normalizePrintOnDemand([tee,bundle]).totals.merchandiseSubtotal,10000);
  assert.equal(isPrintOnDemand([tee]),true);
  assert.equal(isPrintOnDemand([{productId:'drop-001-collector-black'}]),false);
  assert.throws(()=>normalizePrintOnDemand([tee,{productId:'drop-001-collector-black'}]));
  assert.throws(()=>normalizePrintOnDemand([{...tee,price:1}]));
  assert.throws(()=>normalizePrintOnDemand([{...bundle,hoodieSize:''}]));
  assert.throws(()=>normalizePrintOnDemand([{...bundle,quantity:30}]));
});
