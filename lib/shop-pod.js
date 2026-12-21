export const POD_PROGRAM='kvn-drop001-print-on-demand';
export const POD_SIZES=['S','M','L','XL','2XL','3XL','4XL'];
const ids=new Set(['drop001-tee','drop001-hoodie','drop001-bundle']);
const bad=message=>Object.assign(new Error(message),{statusCode:400});
export const isPrintOnDemand=cart=>Array.isArray(cart)&&cart.some(x=>ids.has(x?.productId));

export function normalizePrintOnDemand(cart){
 if(!Array.isArray(cart)||!cart.length||cart.length>15)throw bad('Add at least one item and no more than 15 selections.');
 const lines=[];
 function add(productId,name,size,unitAmount,quantity){
  if(!POD_SIZES.includes(size))throw bad('Select a valid size for each garment.');
  const existing=lines.find(x=>x.productId===productId&&x.size===size&&x.unitAmount===unitAmount);
  if(existing)existing.quantity+=quantity;
  else lines.push({productId,name,size,unitAmount,quantity});
 }
 let pieces=0;
 for(const row of cart){
  if(!row||typeof row!=='object'||!ids.has(row.productId)||Object.keys(row).some(k=>!['productId','size','teeSize','hoodieSize','quantity'].includes(k)))throw bad('Invalid Drop 001 apparel selection.');
  const qty=row.quantity;
  if(!Number.isSafeInteger(qty)||qty<1||qty>20)throw bad('Quantity must be between 1 and 20.');
  pieces+=qty*(row.productId==='drop001-bundle'?2:1);
  if(pieces>40)throw bad('Contact KV Apparel for orders over 40 garments.');
  if(row.productId==='drop001-bundle'){
   add('drop001-tee','Drop 001 Black Tee (Holiday Bundle)',row.teeSize,2500,qty);
   add('drop001-hoodie','Drop 001 Black Hoodie (Holiday Bundle)',row.hoodieSize,4000,qty);
  }else if(row.productId==='drop001-tee')add(row.productId,'Drop 001 Black Tee',row.size,2500,qty);
  else add(row.productId,'Drop 001 Black Hoodie',row.size,5500,qty);
 }
 return {lines,totals:{merchandiseSubtotal:lines.reduce((n,line)=>n+line.quantity*line.unitAmount,0)}};
}
