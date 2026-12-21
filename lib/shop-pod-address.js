const lower48 = new Set('AL AZ AR CA CO CT DE DC FL GA ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' '));
const error = message => Object.assign(new Error(message), {statusCode:400});
const clean = (value,max=127) => typeof value==='string' && value.trim().length<=max ? value.trim() : '';

export function normalizeDropShippingAddress(input) {
  const state=clean(input?.state,2).toUpperCase();
  const postal=clean(input?.postal_code,10);
  const prefix=Number(postal.slice(0,3));
  const country=clean(input?.country,2).toUpperCase();
  if((input?.country!=null&&country!=='US')||!lower48.has(state)||!/^\d{5}(?:-\d{4})?$/.test(postal)
    ||prefix<5||(prefix>=6&&prefix<=9)||(prefix>=90&&prefix<=99)||prefix===340||(prefix>=962&&prefix<=969)||prefix>=995){
    throw error('This drop ships to addresses in the contiguous United States and DC.');
  }
  const name=clean(input?.name),line1=clean(input?.line1),line2=clean(input?.line2),city=clean(input?.city,100);
  if(!name||!line1||!city)throw error('Enter your complete shipping name and address.');
  return {name,address:{line1,...(line2?{line2}:{}),city,state,postal_code:postal,country:'US'}};
}
