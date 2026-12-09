const routes={"shj-dxb":[[25.3463,55.4209],[25.1972,55.2744]],"ajm-dxb":[[25.4052,55.5136],[25.1972,55.2744]],"dxb-auh":[[25.1972,55.2744],[24.4539,54.3773]],"fuj-dxb":[[25.1288,56.3265],[25.1972,55.2744]]};
const reply=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
export async function onRequestGet({request,env}){
const route=new URL(request.url).searchParams.get("route");
if(!Object.hasOwn(routes,route||""))return reply({ok:false,error:"Unknown route"},400);
if(env.UTILITY_ROUTE_ENABLED!=="true"||!env.TOMTOM_API_KEY||!env.UTILITY_ROUTE_LIMITER?.limit)return reply({ok:false,error:"Licensed routing and quota protection not configured"},503);
try{
let key=request.headers.get("CF-Connecting-IP")||"unknown";const quota=await env.UTILITY_ROUTE_LIMITER.limit({key});if(!quota.success)return reply({ok:false,error:"Rate limit reached"},429);
const path=routes[route].map(x=>x.join(",")).join(":");const url=new URL("https://api.tomtom.com/routing/1/calculateRoute/"+path+"/json");url.search=new URLSearchParams({key:env.TOMTOM_API_KEY,traffic:"true",travelMode:"car",routeType:"fastest",computeTravelTimeFor:"all"});
const r=await fetch(url,{signal:AbortSignal.timeout(10000)});if(!r.ok)return reply({ok:false,error:"Provider unavailable"},502);
const j=await r.json(),s=j.routes?.[0]?.summary;
if(!s||!Number.isFinite(s.lengthInMeters)||s.lengthInMeters<=0||!Number.isFinite(s.travelTimeInSeconds)||s.travelTimeInSeconds<=0)return reply({ok:false,error:"Invalid provider result"},502);
return reply({ok:true,source:"TomTom",distanceKm:Math.round(s.lengthInMeters/100)/10,travelMinutes:Math.round(s.travelTimeInSeconds/60),delayMinutes:Number.isFinite(s.trafficDelayInSeconds)?Math.round(s.trafficDelayInSeconds/60):null,retrievedAt:new Date().toISOString()});
}catch{return reply({ok:false,error:"Provider unavailable"},502)}
}