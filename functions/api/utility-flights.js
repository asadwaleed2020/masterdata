const airports=new Set(["DXB","DWC","AUH","SHJ"]);
const reply=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
export async function onRequestGet({request,env}){
const q=new URL(request.url).searchParams,airport=q.get("airport"),direction=q.get("direction");
if(!airports.has(airport)||!["arrivals","departures"].includes(direction))return reply({ok:false,error:"Invalid airport or direction"},400);
if(env.UTILITY_FLIGHT_ENABLED!=="true"||!env.AVIATIONSTACK_KEY||!env.UTILITY_FLIGHT_LIMITER?.limit)return reply({ok:false,error:"Commercial feed and quota protection not configured"},503);
try{const quota=await env.UTILITY_FLIGHT_LIMITER.limit({key:request.headers.get("CF-Connecting-IP")||"unknown"});if(!quota.success)return reply({ok:false,error:"Rate limit reached"},429);
const url=new URL("https://api.aviationstack.com/v1/flights");url.search=new URLSearchParams({access_key:env.AVIATIONSTACK_KEY,[direction==="arrivals"?"arr_iata":"dep_iata"]:airport,limit:"50"});
const r=await fetch(url,{signal:AbortSignal.timeout(12000)});if(!r.ok)return reply({ok:false,error:"Provider unavailable"},502);
const j=await r.json();if(!Array.isArray(j.data))return reply({ok:false,error:"Invalid provider result"},502);
const rows=j.data.map(x=>({flight:x.flight?.iata??null,airline:x.airline?.name??null,status:x.flight_status??null,from:x.departure?.iata??null,to:x.arrival?.iata??null,scheduled: x[direction==="arrivals"?"arrival":"departure"]?.scheduled??null,estimated:x[direction==="arrivals"?"arrival":"departure"]?.estimated??null,terminal:x[direction==="arrivals"?"arrival":"departure"]?.terminal??null})).filter(x=>x.flight&&x.scheduled);
return reply({ok:true,source:"aviationstack",retrievedAt:new Date().toISOString(),rows,limited:true});
}catch{return reply({ok:false,error:"Provider unavailable"},502)}
}