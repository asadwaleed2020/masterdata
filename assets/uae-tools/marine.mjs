import {MARINE_LOCATIONS} from './marine-core.mjs';
const $=id=>document.getElementById(id);
const format=(v,unit,digits=1)=>typeof v==='number'&&Number.isFinite(v)?`${v.toFixed(digits)} ${unit}`:'Unavailable';
const when=t=>new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Dubai'}).format(new Date(t));
let sequence=0;
function latest(rows){return rows?.find(r=>r.timestamp*1000>=Date.now()-1800000)||null;}
function reset(){for(const id of ['sea-waves','sea-period','sea-swell','sea-water','sea-current','sea-wind','sea-gust','sea-direction'])$(id).textContent='Unavailable';$('marine-rows').replaceChildren();$('marine-time').textContent='';}
async function refresh(){
 const requestId=++sequence,key=$('marine-location').value,point=MARINE_LOCATIONS[key];
 reset();$('marine-status').textContent='Checking available marine forecasts…';$('marine-point').textContent=`${point.name} · ${point.latitude}, ${point.longitude}`;
 $('marine-tides').textContent=key==='ras-al-khaimah'?'RAK Ports publishes official high/low tables for its named ports. Open the exact port table below.':'No verified official high/low tide feed is connected here. Check NCM and your harbour or marina for the relevant local table.';
 try{
  const response=await fetch('/api/uae-tools/marine?location='+key,{signal:AbortSignal.timeout(15000)});if(!response.ok)throw new Error('Unavailable');
  const data=await response.json();if(requestId!==sequence)return;if(data.location!==key)throw new Error('Wrong location');
  const sea=latest(data.sea),wind=latest(data.wind);
  if(!sea&&!wind)throw new Error('No forecast periods');
  $('sea-waves').textContent=format(sea?.waveHeightM,'m');$('sea-period').textContent=format(sea?.wavePeriodS,'s');$('sea-swell').textContent=format(sea?.swellHeightM,'m');
  $('sea-water').textContent=format(sea?.waterC,'°C');$('sea-current').textContent=format(sea?.currentKts,'kn');$('sea-wind').textContent=format(wind?.windKts,'kn');$('sea-gust').textContent=format(wind?.gustKts,'kn');$('sea-direction').textContent=format(wind?.windDirection,'°',0);
  $('marine-status').textContent=`${sea&&wind?'Wind and sea forecast available':sea?'Sea forecast available; wind unavailable':'Wind forecast available; sea data unavailable'} · model data`;
  const times=[...new Set([...(data.sea||[]),...(data.wind||[])].map(r=>r.timestamp))].filter(t=>t*1000>=Date.now()-1800000&&t*1000<Date.now()+24*3600000).sort((a,b)=>a-b).filter((_,i)=>i%3===0);
  for(const time of times){const s=data.sea.find(r=>r.timestamp===time),w=data.wind.find(r=>r.timestamp===time),row=document.createElement('tr');for(const value of [when(time*1000),format(w?.windKts,'kn'),format(w?.gustKts,'kn'),format(s?.waveHeightM,'m'),format(s?.wavePeriodS,'s'),format(s?.swellHeightM,'m')]){const cell=document.createElement('td');cell.textContent=value;row.append(cell);}$('marine-rows').append(row);}
  $('marine-time').textContent=`Forecast period: ${when((sea||wind).timestamp*1000)} GST · feed retrieved ${when(data.retrievedAt)} GST. Responses may be cached for two hours.`;
 }catch{if(requestId!==sequence)return;$('marine-status').textContent='Marine data unavailable. Use the official NCM and port links below; this does not mean calm seas or no warnings.';}
}
const requested=new URL(location.href).searchParams.get('location');if(Object.hasOwn(MARINE_LOCATIONS,requested))$('marine-location').value=requested;
$('marine-location').addEventListener('change',refresh);$('refresh-marine').addEventListener('click',refresh);await refresh();
