const enc = new TextEncoder();
const decode=x=>Uint8Array.from(atob(x.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const jsonPart=x=>JSON.parse(new TextDecoder().decode(decode(x)));
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(x))),b=>b.toString(16).padStart(2,'0')).join('');
async function principal(env,sub) {
 const key=await crypto.subtle.importKey('raw',enc.encode(env.COMMENTS_KEY),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode('google:'+sub))),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function identity(token,nonce,audience,fetcher=fetch) {
 const parts=token.split('.'); if(parts.length!==3||parts.some(x=>!(/^[A-Za-z0-9_-]+$/.test(x)))) throw Error('token');
 const [h,p,s]=parts, hd=jsonPart(h), c=jsonPart(p), now=Math.floor(Date.now()/1000);
 if(hd.alg!=='RS256'||typeof hd.kid!=='string'||!['accounts.google.com','https://accounts.google.com'].includes(c.iss)||c.aud!==audience||
 (c.azp!==undefined&&c.azp!==audience)||!Number.isInteger(c.exp)||c.exp<=now||!Number.isInteger(c.iat)||c.iat>now+60||now-c.iat>600||
 c.nonce!==nonce||!(/^\d{1,40}$/.test(c.sub||''))) throw Error('claims');
 const r=await fetcher('https://www.googleapis.com/oauth2/v3/certs',{signal:AbortSignal.timeout(6000),redirect:'error'}); if(!r.ok)throw Error('keys');
 const key=(await r.json()).keys.find(k=>k.kid===hd.kid&&k.kty==='RSA'&&k.alg==='RS256'&&k.use==='sig');
 if(!key)throw Error('key');
 const pub=await crypto.subtle.importKey('jwk',key,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
 if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',pub,decode(s),enc.encode(h+'.'+p)))throw Error('signature');
 return c.sub;
}
const cookie=(req,n)=>req.headers.get('cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith(n+'='))?.slice(n.length+1);
const sid=cookieName=>'__Host-ir-'+cookieName;
const tokenId=()=>crypto.randomUUID()+crypto.randomUUID();
const cookieOut=(n,v,max)=>sid(n)+'='+v+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+max;
const response=(status,data,cookies=[])=>{
 const headers=new Headers({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Type':'application/json; charset=utf-8'});
 for(const c of cookies)headers.append('Set-Cookie',c);
 return new Response(JSON.stringify(data),{status,headers});
};
export const validPath=x=>typeof x==='string' && x.length<=180 && /^\/(?:[a-z0-9]+(?:-[a-z0-9]+)*\/){1,8}$/.test(x);
export const cleanText=(x,n)=>typeof x==='string'?x.normalize('NFC').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/gu,'').trim().slice(0,n+1):'';
const privateContact=/@|https?\s*:|www\.|\b[A-Z0-9-]+\.(?:com|org|net|ae|io|me|co)\b/i;
const idOK=x=>typeof x==='string'&&/^[a-f0-9-]{36}$/.test(x);
async function input(req){
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')||'')) throw Error('input');
 const reader=req.body?.getReader(); if(!reader)throw Error('body');
 const buf=new Uint8Array(16384); let len=0;
 for(;;){const {done,value}=await reader.read(); if(done)break;if(len+value.length>buf.length){await reader.cancel();throw Error('size');}buf.set(value,len);len+=value.length;}
 return JSON.parse(new TextDecoder().decode(buf.subarray(0,len)));
}
export async function onRequest({request:req,env}) {
 const url=new URL(req.url), origin=env.COMMENTS_ORIGIN;
 if(env.COMMENTS_ENABLED!=='1'||typeof env.COMMENTS_KEY!=='string'||env.COMMENTS_KEY.length<40||!env.GOOGLE_CLIENT_ID?.endsWith('.apps.googleusercontent.com')||
 !origin||!/^https:\/\/[a-z0-9.-]+$/.test(origin)||url.origin!==origin||!env.COMMENTS_DB)return response(404,{enabled:false});
 const db=env.COMMENTS_DB, q=(s,...v)=>db.prepare(s).bind(...v), now=Math.floor(Date.now()/1000);
 const ip=req.headers.get('CF-Connecting-IP')||'unknown';
 async function rate(name,key,period,max) {
  const slot=Math.floor(now/period)*period;
  const hit=await q('INSERT INTO ir_comment_limits(k,slot,n) VALUES(?,?,1) ON CONFLICT(k,slot) DO UPDATE SET n=n+1 WHERE n<? RETURNING n',name+':'+key,slot,max).first();
  return !!hit;
 }
 const action=url.searchParams.get('action')||'list';
 const path=url.searchParams.get('article');
 try {
  if(req.method==='GET'&&action==='list'){
   if(!validPath(path))return response(400,{error:'Invalid article'});
   const {results}=await q("SELECT id,display_name AS name,body,created_at AS created FROM ir_comments WHERE article=? AND state='approved' ORDER BY created_at DESC,id DESC LIMIT 100",path).all();
   return response(200,{enabled:true,comments:results});
  }
  if(req.method!=='POST')return response(405,{error:'Method not allowed'});
  if(req.headers.get('origin')!==origin || !['same-origin',null].includes(req.headers.get('sec-fetch-site')))return response(403,{error:'Origin not allowed'});
  let b;try{b=await input(req);}catch{return response(400,{error:'Invalid request'});}
  if(!b||typeof b!=='object'||Array.isArray(b))return response(400,{error:'Invalid request'});
  const bucket=await principal(env,'ip:'+ip);
  if(action==='challenge'){
   if(!await rate(action,bucket,600,20))return response(429,{error:'Try again later'});
   const id=tokenId(), nonce=tokenId();
   await db.batch([q('DELETE FROM ir_comment_nonce WHERE expires<?',now),q('DELETE FROM ir_comment_sessions WHERE expires<?',now),q('DELETE FROM ir_comment_limits WHERE slot<?',now-172800),q('INSERT INTO ir_comment_nonce(id,nonce,expires) VALUES(?,?,?)',await hash(id),nonce,now+300)]);
   return response(200,{nonce,clientId:env.GOOGLE_CLIENT_ID},[cookieOut('nonce',id,300)]);
  }
  if(action==='signin'){
   if(!await rate(action,bucket,600,20))return response(429,{error:'Try again later'});
   const n=cookie(req,sid('nonce'));if(!n||!b.credential||typeof b.credential!=='string'||b.credential.length>12000)return response(401,{error:'Start sign-in again'});
   const proof=await q('DELETE FROM ir_comment_nonce WHERE id=? AND expires>=? RETURNING nonce',await hash(n),now).first();
   if(!proof)return response(401,{error:'Start sign-in again'});
   let sub;try{sub=await identity(b.credential,proof.nonce,env.GOOGLE_CLIENT_ID);}catch{return response(401,{error:'Google sign-in could not be verified'});}
   const owner=await principal(env,sub), id=tokenId();
   await q('INSERT INTO ir_comment_sessions(id,owner,expires) VALUES(?,?,?)',await hash(id),owner,now+43200).run();
   return response(200,{signedIn:true},[cookieOut('session',id,43200),cookieOut('nonce','',0)]);
  }
  const s=cookie(req,sid('session'));
  const key=s?await hash(s):null;
  const session=key?await q('SELECT owner FROM ir_comment_sessions WHERE id=? AND expires>=?',key,now).first():null;
  if(action==='status')return response(200,{signedIn:!!session,moderator:!!session&&!!env.COMMENTS_OWNER_GOOGLE_SUB&&session.owner===await principal(env,env.COMMENTS_OWNER_GOOGLE_SUB)});
  if(!session)return response(401,{error:'Sign in to continue'});
  const who=session.owner;
  if(action==='signout'){await q('DELETE FROM ir_comment_sessions WHERE id=?',key).run();return response(200,{signedIn:false},[cookieOut('session','',0)]);}
  if(action==='mine'){
   if(!validPath(b.article))return response(400,{error:'Invalid article'});
   const {results}=await q('SELECT id,display_name AS name,body,state FROM ir_comments WHERE owner=? AND article=? ORDER BY created_at DESC LIMIT 100',who,b.article).all();
   return response(200,{comments:results});
  }
  if(action==='submit'){
   const name=cleanText(b.name,50), body=cleanText(b.body,1500);
   if(!validPath(b.article)||name.length<2||name.length>50||body.length<3||body.length>1500||privateContact.test(name+' '+body)||/[<>]/.test(name+' '+body))
   return response(400,{error:'Use a display name and plain text only. No contact details or links.'});
   if(!await rate(action,who,3600,5)||!await rate(action,bucket,3600,20))return response(429,{error:'Try again later'});
   await q('INSERT INTO ir_comments(id,article,owner,display_name,body,created_at) VALUES(?,?,?,?,?,?)',crypto.randomUUID(),b.article,who,name,body,now).run();
   return response(201,{state:'pending'});
  }
  if(action==='remove'&&idOK(b.id)){await q('DELETE FROM ir_comments WHERE id=? AND owner=?',b.id,who).run();return response(200,{removed:true});}
  if(action==='report'&&idOK(b.id)){
   if(!await rate(action,who,3600,10)||!await rate(action,bucket,3600,30))return response(429,{error:'Try again later'});
   await q("INSERT OR IGNORE INTO ir_comment_reports(id,reporter,created_at) SELECT id,?,? FROM ir_comments WHERE id=? AND state='approved'",who,now,b.id).run();
   return response(200,{reported:true});
  }
  if(action==='queue'||action==='moderate'){
   if(!env.COMMENTS_OWNER_GOOGLE_SUB||who!==await principal(env,env.COMMENTS_OWNER_GOOGLE_SUB))return response(403,{error:'Not authorized'});
   if(action==='queue'){
    const {results}=await q("SELECT c.id,c.article,c.display_name AS name,c.body,c.state,(SELECT count(*) FROM ir_comment_reports r WHERE r.id=c.id) AS reports FROM ir_comments c WHERE c.state='pending' OR EXISTS(SELECT 1 FROM ir_comment_reports r WHERE r.id=c.id) ORDER BY (c.state='pending') DESC,c.created_at LIMIT 100").all();
    return response(200,{comments:results});
   }
   if(!idOK(b.id)||!['approved','rejected','dismiss'].includes(b.state))return response(400,{error:'Invalid action'});
   if(b.state==='dismiss')await q('DELETE FROM ir_comment_reports WHERE id=?',b.id).run();
   else await db.batch([q("UPDATE ir_comments SET state=? WHERE id=? AND (?='rejected' OR state='pending')",b.state,b.id,b.state),q('DELETE FROM ir_comment_reports WHERE id=?',b.id)]);
   return response(200,{saved:true});
  }
  return response(404,{error:'Unknown action'});
 } catch { return response(503,{error:'Comments are temporarily unavailable'}); }
}