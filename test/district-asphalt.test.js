import {test} from 'node:test'
import assert from 'node:assert/strict'
import {quote,sessionParams} from '../lib/district-checkout.js'
test('Asphalt sizes and prices are separate from premium bundles',()=>{
 const gray={'grayTee-S':1,'grayHoodie-XL':1}
 assert.equal(quote(gray,0).amount,6500)
 assert.equal(quote({...gray,'hoodie-L':1},0).amount,14500)
 const mixed=quote({...gray,'hoodie-L':1,M:1,'grayTee-2XL':2},0)
 assert.equal(mixed.amount,22700)
 assert.equal(mixed.items.find(x=>x.size==='2XL').quantity,2)
 assert.equal(mixed.items.find(x=>x.name.includes('Gray Hoodie')).unitAmount,4500)
 assert.equal(quote({'hoodie-L':1,M:1}).amount,13000)
 for(const cart of [{'grayTee-XS':1},{'grayTee-M':100,S:1},{'grayTee-S':0.5},{'grayHoodie-M':-1},{'grayTee-M':1,price:1}])assert.throws(()=>quote(cart,0))
 assert.throws(()=>quote(gray))
})
test('Asphalt Stripe lines retain color, size, included shipping and tax',()=>{
 const order={...quote({'grayTee-S':1,'grayHoodie-L':1,XL:1},0),shippingAmount:0,id:'d122_offline'}
 const params=sessionParams(order,'cus_test','https://122district.com')
 assert.equal(params.automatic_tax.enabled,true)
 assert.equal(params.shipping_options,undefined)
 const lines=params.line_items.map(x=>x.price_data)
 assert.deepEqual(lines.map(x=>x.unit_amount),[5000,2000,4500])
 assert.match(lines[1].product_data.name,/Asphalt Gray Tee.*S$/)
 assert.match(lines[2].product_data.name,/Asphalt Gray Hoodie.*L$/)
 assert.match(lines[2].product_data.description,/Asphalt Edition/)
 assert.match(lines[0].product_data.description,/Founders Edition/)
})
