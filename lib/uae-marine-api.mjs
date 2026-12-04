import {MARINE_LOCATIONS,normalizeMarineForecast} from '../assets/uae-tools/marine-core.mjs';
function marineJson(data,status=200){return Response.json(data,{status,headers:{'Cache-Control':status===200?'public, max-age=60, s-maxage=7200':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex'}});}
export async function marineEndpoint(context,fetcher=fetch){
  const url=new URL(context.request.url),key=url.searchParams.get('location')||'dubai';
  if(!Object.hasOwn(MARINE_LOCATIONS,key)||[...url.searchParams.keys()].some(k=>k!=='location')) return marineJson({error:'Unsupported location'},400);
  const id=context.env?.XWEATHER_CLIENT_ID,secret=context.env?.XWEATHER_CLIENT_SECRET;
  if(!id||!secret)return marineJson({error:'Marine forecasts are unavailable.'},503);
  const cache=globalThis.caches?.default,cacheKey=new Request(url.toString());
  if(cache){const hit=await cache.match(cacheKey);if(hit)return hit;}
  const location=MARINE_LOCATIONS[key];
  async function upstream(endpoint,kind){
    const target=new URL(`https://data.api.xweather.com/${endpoint}/${location.latitude},${location.longitude}`);
    target.searchParams.set('client_id',id);target.searchParams.set('client_secret',secret);
    target.searchParams.set('filter','1hr');target.searchParams.set('limit','48');
    const response=await fetcher(target.toString(),{signal:AbortSignal.timeout(10000),headers:{Accept:'application/json'}});
    if(!response.ok)throw new Error('Forecast unavailable');
    return normalizeMarineForecast(await response.json(),location,kind);
  }
  const results=await Promise.allSettled([upstream('maritime','sea'),upstream('forecasts','wind')]);
  const sea=results[0].status==='fulfilled'?results[0].value:[],wind=results[1].status==='fulfilled'?results[1].value:[];
  if(!sea.length&&!wind.length)return marineJson({error:'Marine forecasts are unavailable.'},503);
  const response=marineJson({location:key,point:location,source:'Vaisala Xweather',retrievedAt:new Date().toISOString(),sea,wind,
    tideStatus:'No verified official high/low tide feed is connected for this offshore point.'});
  if(cache){const saving=cache.put(cacheKey,response.clone()).catch(()=>{});if(context.waitUntil)context.waitUntil(saving);else await saving;}
  return response;
}
