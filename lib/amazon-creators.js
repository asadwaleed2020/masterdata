// Amazon Creators API v3.2 / catalog v1; server only.
const TOKEN = 'https://api.amazon.co.uk/auth/o2/token';
const API = 'https://creatorsapi.amazon/catalog/v1/';
let cachedToken, expiresAt=0, pendingToken;
export class AmazonError extends Error {
  constructor(stage,status){super(stage);this.stage=stage;this.status=status;}
}
async function token(env,request){
  if(!env.AMAZON_CLIENT_ID||!env.AMAZON_CLIENT_SECRET)throw new AmazonError('configuration',0);
  if(cachedToken&&Date.now()<expiresAt)return cachedToken;
  if(!pendingToken)pendingToken=(async()=>{
    const res=await request(TOKEN,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({grant_type:'client_credentials',client_id:env.AMAZON_CLIENT_ID,client_secret:env.AMAZON_CLIENT_SECRET,scope:'creatorsapi::default'}),redirect:'error'});
    if(!res.ok)throw new AmazonError('authentication',res.status);
    const data=await res.json();
    if(typeof data.access_token!=='string'||!data.access_token||!Number.isFinite(data.expires_in))throw new AmazonError('authentication_response',0);
    cachedToken=data.access_token;expiresAt=Date.now()+Math.max(0,data.expires_in-60)*1000;
    return cachedToken;
  })().finally(()=>{pendingToken=undefined});
  return pendingToken;
}
export async function amazonCatalog(env,operation,params,request=fetch){
  if(!['getItems','searchItems'].includes(operation))throw new AmazonError('operation',0);
  if(env.AMAZON_MARKETPLACE!=='www.amazon.ae'||!env.AMAZON_PARTNER_TAG)throw new AmazonError('configuration',0);
  const access=await token(env,request);
  const res=await request(API+operation,{method:'POST',headers:{Authorization:'Bearer '+access,'Content-Type':'application/json','x-marketplace':env.AMAZON_MARKETPLACE},body:JSON.stringify({...params,marketplace:env.AMAZON_MARKETPLACE,partnerTag:env.AMAZON_PARTNER_TAG}),redirect:'error'});
  if(!res.ok){if(res.status===401){cachedToken=undefined;expiresAt=0}throw new AmazonError('catalog',res.status)}
  return res.json();
}
