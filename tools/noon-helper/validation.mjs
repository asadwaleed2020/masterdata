export function validateLink(value,kind){
 const u=new URL(value.trim());
 if(u.protocol!=='https:'||u.username||u.password||u.port)throw Error('Use a valid HTTPS link.');
 const h=u.hostname.toLowerCase();
 if(kind==='product'&&(!(h==='www.noon.com'||h==='noon.com')||!u.pathname.startsWith('/uae-en/')||! /\/p\/?$/.test(u.pathname)))throw Error('Use an individual Noon UAE product page ending in /p/.');
 if(kind==='affiliate'&&!(h==='noon.com'||h.endsWith('.noon.com')||h==='noon.link'||h.endsWith('.noon.link')||h==='noon.partners'||h.endsWith('.noon.partners')))throw Error('Unexpected affiliate domain; inspect manually.');
 return value.trim();
}
