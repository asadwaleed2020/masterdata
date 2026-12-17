const enc = new TextEncoder();
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(x))),b=>b.toString(16).padStart(2,'0')).join('');
async function principal(env,sub) {
 const key=await crypto.subtle.importKey('raw',enc.encode(env.COMMENTS_KEY),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode('google:'+sub))),b=>b.toString(16).padStart(2,'0')).join('');
}
const cookie=(req,n)=>req.headers.get('cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith(n+'='))?.slice(n.length+1);
const response=(status,data)=>{
 const headers=new Headers({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Type':'application/json; charset=utf-8'});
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
 const action=url.searchParams.get('action')||'list';
 const bootstrap=action==='bootstrap';
 if((env.COMMENTS_ENABLED!=='1'&&!bootstrap)||typeof env.COMMENTS_KEY!=='string'||env.COMMENTS_KEY.length<40||
 !origin||!/^https:\/\/[a-z0-9.-]+$/.test(origin)||url.origin!==origin||!env.COMMENTS_DB||!env.READER_DB)return response(404,{enabled:false});
 const db=env.COMMENTS_DB, q=(s,...v)=>db.prepare(s).bind(...v), now=Math.floor(Date.now()/1000);
 const ip=req.headers.get('CF-Connecting-IP')||'unknown';
 async function rate(name,key,period,max) {
  const slot=Math.floor(now/period)*period;
  const hit=await q('INSERT INTO ir_comment_limits(k,slot,n) VALUES(?,?,1) ON CONFLICT(k,slot) DO UPDATE SET n=n+1 WHERE n<? RETURNING n',name+':'+key,slot,max).first();
  return !!hit;
 }
 const path=url.searchParams.get('article');
 try {
  let moderator=null;
  if(env.COMMENTS_OWNER_GOOGLE_SUB&&/^\d{1,40}$/.test(env.COMMENTS_OWNER_GOOGLE_SUB)) moderator=await principal(env,env.COMMENTS_OWNER_GOOGLE_SUB);
  else moderator=(await q('SELECT owner FROM ir_comment_moderator WHERE singleton=1').first())?.owner||null;
  if(!bootstrap&&!moderator)return response(404,{enabled:false});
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
  const token=cookie(req,'__Host-ir_reader');
  const reader=/^[a-f\d]{64}$/.test(token||'')?await env.READER_DB.prepare('SELECT google_sub FROM reader_sessions WHERE token_hash=? AND expires_at>?').bind(await hash(token),now).first():null;
  const who=reader&&/^[\w-]{1,128}$/.test(reader.google_sub||'')?await principal(env,reader.google_sub):null;
  if(action==='status')return response(200,{signedIn:!!who,moderator:!!who&&who===moderator});
  if(bootstrap){
   const expires=Number(env.COMMENTS_BOOTSTRAP_EXPIRES), verifier=env.COMMENTS_BOOTSTRAP_SHA256||'';
   if(env.COMMENTS_BOOTSTRAP_ENABLED!=='1'||moderator||!/^[a-f\d]{64}$/.test(verifier)||!Number.isInteger(expires)||expires<now||expires>now+86400)
    return response(404,{error:'Enrollment unavailable'});
   if(!who)return response(401,{error:'Sign in to your IonicRide reader account first'});
   if(!await rate('bootstrap',bucket,3600,8)||!await rate('bootstrap',who,3600,5))return response(429,{error:'Try again later'});
   const submitted=typeof b.code==='string'&&/^[a-f\d]{64}$/.test(b.code)?await hash(b.code):'0'.repeat(64);
   let mismatch=0;for(let i=0;i<64;i++)mismatch|=submitted.charCodeAt(i)^verifier.charCodeAt(i);
   if(mismatch)return response(403,{error:'Enrollment code not accepted'});
   const r=await q('INSERT OR IGNORE INTO ir_comment_moderator(singleton,owner,created_at) VALUES(1,?,?)',who,now).run();
   return r.meta?.changes===1?response(200,{enrolled:true}):response(409,{error:'Enrollment unavailable'});
  }
  if(!who)return response(401,{error:'Sign in to continue'});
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
   if(who!==moderator)return response(403,{error:'Not authorized'});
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