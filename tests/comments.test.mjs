import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../functions/api/comments.js',import.meta.url),'utf8');
const {onRequest,identity}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
const sql=readFileSync(new URL('../migrations/comments/0001_comments.sql',import.meta.url),'utf8');
const db=new DatabaseSync(':memory:');db.exec(sql);
const prepare=s=>({bind:(...v)=>({first:async()=>db.prepare(s).get(...v),run:async()=>db.prepare(s).run(...v),all:async()=>({results:db.prepare(s).all(...v)})})});
const keys=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...await crypto.subtle.exportKey('jwk',keys.publicKey),alg:'RS256',use:'sig',kid:'test'};
globalThis.fetch=async x=>{assert.equal(x,'https://www.googleapis.com/oauth2/v3/certs');return new Response(JSON.stringify({keys:[jwk]}));};
const env={COMMENTS_ENABLED:'1',COMMENTS_KEY:'a'.repeat(45),GOOGLE_CLIENT_ID:'a.apps.googleusercontent.com',COMMENTS_ORIGIN:'https://ionicride.com',COMMENTS_OWNER_GOOGLE_SUB:'111',COMMENTS_DB:{prepare,batch:async a=>{for(const x of a)await x.run();}}};
const now=Math.floor(Date.now()/1000), article='/review/test/';
const base=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
async function sign(sub,nonce,attrs={}){
 const header=base({alg:'RS256',kid:'test'})+'.'+base({nonce,aud:env.GOOGLE_CLIENT_ID,iss:'https://accounts.google.com',sub,iat:now,exp:now+300,...attrs});
 return header+'.'+Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',keys.privateKey,new TextEncoder().encode(header))).toString('base64url');
}
async function api(action,data,cookie='',override=env,origin=env.COMMENTS_ORIGIN){
 const u=new URL(env.COMMENTS_ORIGIN+'/api/comments');u.searchParams.set('article',article);u.searchParams.set('action',action);
 const r=await onRequest({request:new Request(u,data===undefined?{}:{method:'POST',headers:{origin,cookie,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.50'},body:JSON.stringify(data)}),env:override});
 return {status:r.status,data:await r.json(),cookies:r.headers.getSetCookie()};
}
const c=(r,name)=>r.cookies.find(x=>x.startsWith('__Host-ir-'+name+'=')).split(';')[0];
async function login(sub){
 const start=await api('challenge',{}); const credential=await sign(sub,start.data.nonce);
 const r=await api('signin',{credential},c(start,'nonce'));
 assert.equal(r.status,200);
 assert.equal((await api('signin',{credential},c(start,'nonce'))).status,401);
 return c(r,'session');
}
assert.equal((await api('list',undefined,'',{})).status,404);
assert.equal((await api('challenge',{},'',env,'https://example.org')).status,403);
assert.equal((await api('submit',{article,name:'Reader',body:'Helpful guide.'})).status,401);
await assert.rejects(identity(await sign('123','nonce',{aud:'b'}),'nonce',env.GOOGLE_CLIENT_ID));
await assert.rejects(identity(await sign('123','nonce',{exp:now-1}),'nonce',env.GOOGLE_CLIENT_ID));
const user=await login('222'),owner=await login('111'),other=await login('333');
assert.equal((await api('submit',{article,name:'Reader',body:'Helpful guide.'},user)).status,201);
assert.equal((await api('submit',{article,name:'Reader',body:'Contact reader@example.org.'},user)).status,400);
assert.deepEqual((await api('list')).data.comments,[]);
assert.equal((await api('queue',{},user)).status,403);
const row=(await api('queue',{},owner)).data.comments[0];
assert.equal(row.state,'pending');
assert.equal((await api('moderate',{id:row.id,state:'approved'},owner,{...env,COMMENTS_OWNER_GOOGLE_SUB:''})).status,403);
await api('moderate',{id:row.id,state:'approved'},owner);
assert.deepEqual(Object.keys((await api('list')).data.comments[0]).sort(),['body','created','id','name']);
await api('report',{id:row.id},other);
assert.equal((await api('queue',{},owner)).data.comments[0].reports,1);
await api('remove',{id:row.id},other);
assert.equal((await api('list')).data.comments.length,1);
await api('remove',{id:row.id},user);
assert.deepEqual((await api('list')).data.comments,[]);
assert.equal((await api('queue',{},owner)).data.comments.length,0);
for(let i=0;i<4;i++) assert.equal((await api('submit',{article,name:'Reader',body:'Helpful guide.'},user)).status,201);
assert.equal((await api('submit',{article,name:'Reader',body:'Helpful guide.'},user)).status,429);
await api('signout',{},user); assert.equal((await api('status',{},user)).data.signedIn,false);
console.log('Comments passed SQLite integration: fail closed, origins, Google signature and nonce, privacy, moderation ACL, reports, owner deletion, limit and logout.');