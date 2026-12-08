(() => {
  const $=id=>document.getElementById('wx-'+id), pick=$('city');
  const number=new Intl.NumberFormat('en-AE',{maximumFractionDigits:2});
  const month=new Intl.DateTimeFormat('en',{month:'long',timeZone:'UTC'});
  const stamp=new Intl.DateTimeFormat('en-GB',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Dubai'});
  const bands=['Good','Moderate','Unhealthy for sensitive groups','Unhealthy','Very unhealthy','Hazardous'];
  const scale=[50,100,150,200,300,500];
  const el=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
  const climate=fetch('/assets/uae-tools/weather-climate.1991-2020.v1.json',{signal:AbortSignal.timeout(9000)})
    .then(r=>{if(!r.ok)throw Error();return r.json()});
  let serial=0;
  async function drawClimate(){
    const n=++serial, label=pick.selectedOptions[0].textContent.trim(), city=pick.value;
    $('climate').hidden=true;$('climate-status').textContent='Loading climate averages…';$('climate-status').hidden=false;
    try{
      const d=await climate;if(n!==serial)return;
      const rows=d.cities?.[city];
      if(!Array.isArray(rows)||rows.length!==12||!rows.every(row=>Array.isArray(row)&&row.length===2&&row.every(Number.isFinite)))throw Error();
      const curr=Number(new Intl.DateTimeFormat('en',{month:'numeric',timeZone:'Asia/Dubai'}).format(new Date()))-1;
      const title=m=>month.format(new Date(Date.UTC(2020,m,1)));
      $('month-name').textContent=title(curr)+' · '+label;
      $('month-temp').textContent=number.format(rows[curr][0])+'°C';
      $('month-rain').textContent=number.format(rows[curr][1])+' mm/day';
      $('month-caption').textContent=label+' monthly climate averages, 1991–2020';
      $('month-rows').replaceChildren(...rows.map(([t,r],i)=>{
        const tr=document.createElement('tr'),th=el('th',title(i));th.scope='row';tr.dataset.current=String(i===curr);
        tr.append(th,el('td',number.format(t)+'°C'),el('td',number.format(r)+' mm/day'));return tr;
      }));
      $('climate').hidden=false;$('climate-status').hidden=true;
    }catch{if(n===serial)$('climate-status').textContent='Monthly climate averages are temporarily unavailable.';}
  }
  pick.addEventListener('wx-city-selected',drawClimate);drawClimate();
  async function loadAir(card){
    const city=card.dataset.wxAir;
    const state=card.querySelector('[data-air-state]'),note=card.querySelector('[data-air-note]');
    const units=value=>Number.isFinite(value)&&value>=0?number.format(value)+' µg/m³':'Not available';
    try {
      const r=await fetch('/api/uae-tools/air-quality?city='+encodeURIComponent(city),{signal:AbortSignal.timeout(27000)});
      if(!r.ok)throw Error();
      const d=await r.json(), c=d.current, at=c?.timestamp*1000;
      const score=c?.index, category=c?.category;
      const isBand=d.source==='WeatherAPI.com'&&d.scale==='us-epa-category'&&Number.isInteger(category)&&category>=1&&category<=6;
      const isScore=d.source==='Vaisala Xweather'&&d.scale==='us-epa-aqi'&&Number.isFinite(score)&&score>=0&&score<=500;
      if(d.city!==city||!(isBand||isScore)||!Number.isFinite(at)||at>Date.now()+900000||at<Date.now()-21600000)throw Error();
      state.textContent=isBand?bands[category-1]+' · US EPA category '+category+'/6':bands[scale.findIndex(v=>Math.round(score)<=v)]+' · US AQI '+Math.round(score);
      card.querySelector('[data-air-pm25]').textContent=units(c.components?.pm2_5);
      card.querySelector('[data-air-pm10]').textContent=units(c.components?.pm10);
      note.textContent=stamp.format(at)+' GST · '+d.source;
      card.querySelector('[data-air-data]').hidden=false;
    } catch {
      state.textContent='Current readings unavailable.';
      note.textContent='No value is shown when there is no recent reading.';
    }
  }
  document.querySelectorAll('[data-wx-air]').forEach(loadAir);
})();
