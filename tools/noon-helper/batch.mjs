import {validateLink} from './validation.mjs';
export function productKey(value){
 const u=new URL(validateLink(value,'product'));
 const id=u.pathname.match(/\/([A-Za-z0-9]+)\/p\/?$/)?.[1];
 if(!id)throw Error('Missing Noon product ID');
 return id.toUpperCase()+'|'+(u.searchParams.get('o')||'')+'|'+(u.searchParams.get('store')||'');
}
export function parseBatch(raw){
 const entries=JSON.parse(raw);
 if(!Array.isArray(entries)||entries.length<1||entries.length>50)throw Error('Batch must contain 1–50 products.');
 const seen=new Set(),names=new Set();
 return entries.map((e,i)=>{
  const name=typeof e?.name==='string'?e.name.trim():'';
  if(!name||name.length>200||/^(npm|git|cd|pbcopy)\s/i.test(name))throw Error('Invalid name at item '+(i+1));
  const destination=validateLink(e.destination,'product'),key=productKey(destination);
  if(seen.has(key)||names.has(name.toLowerCase()))throw Error('Duplicate product or name at item '+(i+1));
  seen.add(key);names.add(name.toLowerCase());return {name,destination};
 });
}
export function compareRedirect(destination,finalUrl){
 const a=new URL(destination),b=new URL(finalUrl);
 const expected=productKey(destination),actual=productKey(finalUrl);
 return {productMatch:expected.split('|')[0]===actual.split('|')[0],offerMatch:!a.searchParams.get('o')||a.searchParams.get('o')===b.searchParams.get('o'),storeMatch:!a.searchParams.get('store')||a.searchParams.get('store')===b.searchParams.get('store'),affiliateMatch:b.searchParams.get('utm_medium')==='AFF8ae891f8dcf1',campaignMatch:b.searchParams.get('utm_campaign')==='CMP2ce0b63a6a1anoon',sourceMatch:b.searchParams.get('utm_source')==='C1000264L'};
}
