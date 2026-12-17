const session = '__Host-ir_reader';
const challenge = '__Host-ir_reader_nonce';
const maxAge = 7 * 86400, maxSaved = 200;
const encoder = new TextEncoder();
const headers = {'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Type':'application/json; charset=utf-8'};
const response = (body,status=200,cookies=[]) => {
  const r = new Response(JSON.stringify(body),{status,headers});
  for(const c of cookies) r.headers.append('Set-Cookie',c);
  return r;
};
const setCookie = (n,v,age) => n+'='+v+'; Max-Age='+age+'; Path=/; HttpOnly; Secure; SameSite=Lax';
const cookie = (r,n) => (r.headers.get('Cookie') || '').split(';').map(x=>x.trim()).find(x=>x.startsWith(n+'='))?.slice(n.length+1);
const bytes = t => Uint8Array.from(atob(t.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(t.length/4)*4,'=')), c=>c.charCodeAt(0));
const utf8 = t => new TextDecoder().decode(bytes(t));
const hex = a => Array.from(a,v=>v.toString(16).padStart(2,'0')).join('');
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const hash = async t => hex(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(t))));
const now = () => Math.floor(Date.now()/1000);
const configured = env => Boolean(env.READER_DB && /^[\w.-]+\.apps\.googleusercontent\.com$/.test(env.READER_GOOGLE_CLIENT_ID || ''));
let jwks = {keys:[],expires:0};
async function verifyGoogle(jwt,aud,nonce){
  if(typeof jwt!=='string' || jwt.length>8192 || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(jwt)) throw Error();
  const [h,p,s]=jwt.split('.');
  const header=JSON.parse(utf8(h)), claims=JSON.parse(utf8(p)), time=now();
  if(header.alg!=='RS256' || typeof header.kid!=='string' || claims.aud!==aud ||
    (claims.azp && claims.azp!==aud) || !['accounts.google.com','https://accounts.google.com'].includes(claims.iss) ||
    !Number.isInteger(claims.exp) || claims.exp<=time || !Number.isInteger(claims.iat) || claims.iat>time+60 || claims.iat<time-3600 ||
    typeof claims.sub!=='string' || !/^[\w-]{1,128}$/.test(claims.sub) || claims.nonce!==nonce) throw Error();
  if(jwks.expires<=time){
    const res=await fetch('https://www.googleapis.com/oauth2/v3/certs',{signal:AbortSignal.timeout(5000)});
    if(!res.ok) throw Error();
    const data=await res.json(), ttl=Number(res.headers.get('Cache-Control')?.match(/max-age=(\d+)/)?.[1] || 300);
    jwks={keys:data.keys,expires:time+Math.min(3600,ttl)};
  }
  const jwk=jwks.keys.find(k=>k.kid===header.kid && k.kty==='RSA');
  if(!jwk) throw Error();
  const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,bytes(s),encoder.encode(h+'.'+p))) throw Error();
  return claims.sub;
}
function readerPath(pathname) {
  try {
    const decoded=decodeURIComponent(pathname);
    if(!/^\/(?:[\p{L}\p{N}][\p{L}\p{M}\p{N}._-]*\/){1,6}$/u.test(decoded) ||
      /^\/(?:api|account|install|authors)\//i.test(decoded) ||
      (decoded.match(/\//g)||[]).length!==(pathname.match(/\//g)||[]).length) return null;
    return decoded.split('/').map(encodeURIComponent).join('/');
  } catch {return null;}
}
function savedItem(item, origin) {
  if(typeof item?.url!=='string' || item.url.length>1024 || typeof item?.title!=='string') return null;
  try {
    const u=new URL(item.url,origin);
    if(![origin,'https://ionicride.com'].includes(u.origin) || u.username || u.password) return null;
    const pathname=readerPath(u.pathname);
    if(!pathname) return null;
    const title=item.title.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,180);
    return title && {url:pathname,title};
  } catch {return null;}
}
export async function onRequest({request:r,env,params}){
  const action=params.action, method=r.method, origin=new URL(r.url).origin;
  if(!['GET','POST'].includes(method)) return response({error:'Method not allowed.'},405);
  if(method==='POST' && (r.headers.get('Origin')!==origin || !/^application\/json(?:\s*;|$)/i.test(r.headers.get('Content-Type') || ''))) return response({error:'Request not accepted.'},403);
  if(!configured(env)) return action==='session' && method==='GET' ? response({available:false,signedIn:false}) : response({error:'This site has no account service connected.'},503);
  const db=env.READER_DB;
  const token=cookie(r,session);
  try{
    const tokenHash=/^[a-f\d]{64}$/.test(token || '') ? await hash(token) : '';
    const reader=tokenHash ? await db.prepare('SELECT google_sub FROM reader_sessions WHERE token_hash=?1 AND expires_at>?2').bind(tokenHash,now()).first() : null;
    if(action==='session' && method==='GET') return response({available:true,signedIn:!!reader});
    if(action==='prepare' && method==='POST'){
      if(reader) return response({error:'Already signed in.'},409);
      const nonce=random();
      return response({clientId:env.READER_GOOGLE_CLIENT_ID,nonce},200,[setCookie(challenge,nonce,300)]);
    }
    let body={};
    if(method==='POST'){
      const stream=r.body?.getReader(); let count=0; const chunks=[];
      if(!stream) return response({error:'Missing data.'},400);
      for(;;){const {done,value}=await stream.read();if(done) break;count+=value.length;if(count>65536){await stream.cancel();return response({error:'Request too large.'},413);}chunks.push(value);}
      const buffer=new Uint8Array(count);let i=0;for(const chunk of chunks){buffer.set(chunk,i);i+=chunk.length;}
      try {body=JSON.parse(new TextDecoder().decode(buffer));if(!body || typeof body!=='object' || Array.isArray(body)) throw Error();}catch{return response({error:'Invalid request.'},400);}
    }
    if(action==='login' && method==='POST'){
      if(reader) return response({error:'Already signed in.'},409);
      const nonce=cookie(r,challenge);
      if(!/^[a-f\d]{64}$/.test(nonce || '')) return response({error:'Sign-in expired. Try again.'},401);
      let sub;try{sub=await verifyGoogle(body.credential,env.READER_GOOGLE_CLIENT_ID,nonce);}catch{return response({error:'Google sign-in could not be verified.'},401,[setCookie(challenge,'',0)]);}
      const newToken=random();
      const reused=await db.prepare('INSERT OR IGNORE INTO reader_used_challenges (nonce_hash,expires_at) VALUES (?1,?2)').bind(await hash(nonce),now()+3600).run();
      if(!reused.meta?.changes) return response({error:'Sign-in expired. Try again.'},401,[setCookie(challenge,'',0)]);
      await db.batch([
        db.prepare('DELETE FROM reader_sessions WHERE expires_at<=?1').bind(now()),
        db.prepare('DELETE FROM reader_used_challenges WHERE expires_at<=?1').bind(now()),
        db.prepare('INSERT INTO reader_sessions (token_hash,google_sub,expires_at) VALUES (?1,?2,?3)').bind(await hash(newToken),sub,now()+maxAge)
      ]);
      return response({signedIn:true},200,[setCookie(session,newToken,maxAge),setCookie(challenge,'',0)]);
    }
    if(action==='logout' && method==='POST'){
      if(tokenHash) await db.prepare('DELETE FROM reader_sessions WHERE token_hash=?1').bind(tokenHash).run();
      return response({signedIn:false},200,[setCookie(session,'',0),setCookie(challenge,'',0)]);
    }
    if(!reader) return response({error:'Sign in to sync your guides.'},401);
    const sub=reader.google_sub;
    if(action==='saved' && method==='GET'){
      const saved=await db.prepare('SELECT url,title FROM reader_bookmarks WHERE google_sub=?1 ORDER BY updated_at DESC,url LIMIT 200').bind(sub).all();
      return response({items:saved.results});
    }
    if(action==='saved' && method==='POST'){
      const inputs=Array.isArray(body.items)?body.items:[body];
      if(!inputs.length || inputs.length>50) return response({error:'Add up to 50 guides at a time.'},400);
      const items=inputs.map(x=>savedItem(x,origin));
      if(items.some(x=>!x)) return response({error:'Choose IonicRide guides only.'},400);
      if(!Array.isArray(body.items) && body.saved===false) await db.prepare('DELETE FROM reader_bookmarks WHERE google_sub=?1 AND url=?2').bind(sub,items[0].url).run();
      else await db.batch(items.map(i=>db.prepare(`INSERT INTO reader_bookmarks (google_sub,url,title,updated_at)
        SELECT ?1,?2,?3,?4 WHERE EXISTS(SELECT 1 FROM reader_bookmarks WHERE google_sub=?1 AND url=?2)
        OR (SELECT COUNT(*) FROM reader_bookmarks WHERE google_sub=?1)<?5
        ON CONFLICT(google_sub,url) DO UPDATE SET title=excluded.title,updated_at=excluded.updated_at`).bind(sub,i.url,i.title,now(),maxSaved)));
      return response({ok:true});
    }
    if(action==='erase' && method==='POST'){
      await db.batch([db.prepare('DELETE FROM reader_bookmarks WHERE google_sub=?1').bind(sub),db.prepare('DELETE FROM reader_sessions WHERE google_sub=?1').bind(sub)]);
      return response({signedIn:false},200,[setCookie(session,'',0),setCookie(challenge,'',0)]);
    }
    return response({error:'Not found.'},404);
  }catch{return response({error:'Account service is temporarily unavailable.'},503);}
}
