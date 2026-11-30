import {amazonCatalog,AmazonError} from '../../../lib/amazon-creators.js';
let lastResult, checked=0, pending;
const response=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}});
export async function onRequestGet({request,env}){
  // Exact branch preview alias; never run on the production domain or arbitrary hosts.
  if(new URL(request.url).hostname!=='feature-ionicride-shopping-v1.ionicride.pages.dev')return response({error:'not_found'},404);
  if(lastResult&&Date.now()-checked<300000)return response(lastResult);
  if(!pending)pending=(async()=>{
    try{
      const data=await amazonCatalog(env,'searchItems',{keywords:'travel suitcase',itemCount:1,resources:['itemInfo.title','offersV2.listings.price']});
      const items=data?.searchResult?.items;
      return {stage:'catalog',ok:Array.isArray(items)&&items.length>0,itemCount:Array.isArray(items)?items.length:0,upstreamErrors:Array.isArray(data?.errors)?data.errors.length:0};
    }catch(e){return {ok:false,stage:e instanceof AmazonError?e.stage:'transport_or_response',upstreamStatus:e instanceof AmazonError?e.status:0}}
  })().then(result=>{lastResult=result;checked=Date.now();return result}).finally(()=>{pending=undefined});
  return response(await pending);
}
