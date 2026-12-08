import {initialCity, validCity} from './weather-location-core.v1.mjs';

const badge=document.querySelector('[data-home-weather]');
const storageKey='ionicride.weather.city.v1';
const stamp=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Dubai',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const conditions={
  dubai:'Dubai','abu-dhabi':'Abu Dhabi',sharjah:'Sharjah',ajman:'Ajman',
  'ras-al-khaimah':'Ras Al Khaimah',fujairah:'Fujairah','umm-al-quwain':'Umm Al Quwain'
};
function mark(s) {
  if(typeof s!=='string'||!s)return '🌡️';
  if(/thunder/.test(s))return '⛈️';
  if(/rain|sleet|snow/.test(s))return '🌧️';
  if(s==='fog')return '🌫️';
  if(s==='cloudy')return '☁️';
  if(s.includes('night'))return /clear|fair/.test(s)?'🌙':'☁️';
  return s.includes('clearsky')?'☀️':'⛅';
}
const put=(key,value)=>{const node=badge.querySelector('[data-wx-'+key+']');if(node)node.textContent=value;};
let serial=0;
async function data(path,timeout){
  const r=await fetch(path,{signal:AbortSignal.timeout(timeout)});
  if(!r.ok)throw Error('Weather unavailable');
  return r.json();
}
async function load(){
  const version=++serial;
  badge.hidden=true;
  let saved=null,guess=null;
  try{saved=localStorage.getItem(storageKey);}catch{}
  if(!validCity(saved))try{guess=(await data('/api/uae-tools/weather-city',2000)).city;}catch{}
  if(version!==serial)return;
  const {city}=initialCity(null,saved,guess);
  try {
    const d=(await data('/api/uae-tools/weather?city='+encodeURIComponent(city),8500)).current;
    if(version!==serial)return;
    const t=Date.parse(d?.time),age=Date.now()-t;
    if(d?.city!==conditions[city]||!Number.isFinite(d?.temp)||!Number.isFinite(age)||age< -300000||age>5400000)throw Error('Invalid weather');
    put('icon',mark(d.symbol));put('city',d.city);put('temp',Math.round(d.temp)+'°C');
    put('feels',Number.isFinite(d.feels)?'Feels like '+Math.round(d.feels)+'°C':'');
    badge.href='/weather/?city='+encodeURIComponent(city);
    badge.title=d.city+' forecast for '+stamp.format(t)+' GST · MET Norway';
    badge.hidden=false;
  }catch{/* Keep the date visible; never show an old or mismatched weather badge. */}
}
if(badge){
  addEventListener('storage',e=>{if(e.key===null||e.key===storageKey)load();});
  addEventListener('pageshow',e=>{if(e.persisted)load();});
  load();
}
