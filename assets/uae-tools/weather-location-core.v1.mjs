const places = {
  dubai:[25.2048,55.2708,['dubai','dubayy','دبي']],
  'abu-dhabi':[24.4539,54.3773,['abu dhabi','abu zabi','abu dhabi city','abudhabi','abu dhabi municipality','ابو ظبي','أبو ظبي','ابوظبي','أبوظبي']],
  sharjah:[25.3463,55.4209,['sharjah','ash shariqah','al sharjah','الشارقة']],
  ajman:[25.4052,55.5136,['ajman','عجمان']],
  'ras-al-khaimah':[25.7895,55.9432,['ras al khaimah','ras al khaymah','ras al khaima','راس الخيمة','رأس الخيمة']],
  fujairah:[25.1288,56.3265,['fujairah','al fujayrah','al fujairah','fujairah city','الفجيرة']],
  'umm-al-quwain':[25.5647,55.5533,['umm al quwain','umm al qaywayn','umm al qaiwain','ام القيوين','أم القيوين']]
};
export const validCity=slug => typeof slug==='string' && Object.hasOwn(places,slug);
const norm=v=>String(v??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[_-]/g,' ').trim().replace(/\s+/g,' ');
export function networkCity(cf){
  if(cf?.country!=='AE')return null;
  const value=norm(cf.city);
  if(!value)return null;
  const found=Object.entries(places).find(([,v])=>v[2].some(n=>norm(n)===value));
  return found?.[0]??null;
}
export function closestCity(lat,lon){
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat<22||lat>26.5||lon<51||lon>57)return null;
  const dist=([a,b])=>Math.hypot((a-lat)*111,(b-lon)*111*Math.cos(lat*Math.PI/180));
  const [slug,coordinates]=Object.entries(places).sort(([,a],[,b])=>dist(a)-dist(b))[0];
  return dist(coordinates)<=100?slug:null;
}
export function initialCity(link,saved,guess){
  if(validCity(link))return {city:link,via:'link'};
  if(validCity(saved))return {city:saved,via:'saved'};
  if(validCity(guess))return {city:guess,via:'network'};
  return {city:'dubai',via:'default'};
}
