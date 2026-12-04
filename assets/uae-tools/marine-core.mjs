export const MARINE_LOCATIONS = {
  dubai:{name:'Dubai offshore',latitude:25.30,longitude:55.15},
  'abu-dhabi':{name:'Abu Dhabi offshore',latitude:24.60,longitude:54.25},
  sharjah:{name:'Sharjah offshore',latitude:25.42,longitude:55.34},
  ajman:{name:'Ajman offshore',latitude:25.48,longitude:55.40},
  'umm-al-quwain':{name:'Umm Al Quwain offshore',latitude:25.65,longitude:55.52},
  'ras-al-khaimah':{name:'Ras Al Khaimah offshore',latitude:25.85,longitude:55.92},
  fujairah:{name:'Fujairah offshore',latitude:25.12,longitude:56.42}
};
const boundedMarine = (value,min,max) => typeof value==='number' && Number.isFinite(value) && value>=min && value<=max ? value : null;
export function normalizeMarineForecast(raw, location, kind, now=Date.now()) {
  if(raw?.success!==true || !Array.isArray(raw.response)) return [];
  const rows=new Map();
  for(const record of raw.response){
    if(!Number.isFinite(record.loc?.lat)||!Number.isFinite(record.loc?.long)
      ||Math.abs(record.loc.lat-location.latitude)>.5||Math.abs(record.loc.long-location.longitude)>.5) continue;
    for(const p of Array.isArray(record.periods)?record.periods:[]){
      if(!Number.isFinite(p.timestamp)||p.timestamp*1000<now-3*3600000||p.timestamp*1000>now+48*3600000) continue;
      const row=kind==='sea'?{
        timestamp:p.timestamp,waveHeightM:boundedMarine(p.significantWaveHeightM,0,30),wavePeriodS:boundedMarine(p.primaryWavePeriod,0,60),
        waveDirection:boundedMarine(p.primaryWaveDirDEG,0,360),swellHeightM:boundedMarine(p.primarySwellHeightM,0,30),
        waterC:boundedMarine(p.seaSurfaceTemperatureC,-5,50),currentKts:boundedMarine(p.seaCurrentSpeedKTS,0,30)
      }:{timestamp:p.timestamp,windKts:boundedMarine(p.windSpeedKTS,0,200),gustKts:boundedMarine(p.windGustKTS,0,250),windDirection:boundedMarine(p.windDirDEG,0,360),airC:boundedMarine(p.tempC,-50,65),visibilityKm:boundedMarine(p.visibilityKM,0,1000)};
      if(Object.entries(row).some(([key,value])=>key!=='timestamp'&&value!==null)) rows.set(row.timestamp,row);
    }
  }
  return [...rows.values()].sort((a,b)=>a.timestamp-b.timestamp);
}
