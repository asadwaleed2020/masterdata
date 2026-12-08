(() => {
  const slots = [...document.querySelectorAll('[data-dubai-weather]')];
  if (!slots.length) return;
  const stamp = new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Dubai',hour:'2-digit',minute:'2-digit'});
  const icon = s => !s ? '🌡️' : /thunder/.test(s) ? '⛈️' : /rain|sleet|snow/.test(s) ? '🌧️'
    : s === 'fog' ? '🌫️' : s === 'cloudy' ? '☁️' : /night/.test(s) ? (/clear/.test(s) ? '🌙' : '☁️')
    : /clearsky/.test(s) ? '☀️' : '⛅';
  const put = (node,key,value) => { const el = node.querySelector('[data-wx-'+key+']'); if (el) el.textContent = value; };
  fetch('/api/uae-tools/weather',{signal:AbortSignal.timeout(10000)}).then(r=>{
    if (!r.ok) throw Error('Weather unavailable');
    return r.json();
  }).then(d=>{
    const t = Date.parse(d.time), age = Date.now()-t;
    if (!Number.isFinite(t) || age < -300000 || age > 5400000 || !Number.isFinite(d.temp)) throw Error('Expired weather');
    for(const s of slots){
      put(s,'icon',icon(d.symbol)); put(s,'temp',Math.round(d.temp)+'°C');
      put(s,'feels',Number.isFinite(d.feels) ? 'Feels like '+Math.round(d.feels)+'°C' : '');
      put(s,'time','Dubai model forecast for '+stamp.format(t)+' GST');
      s.title = 'Dubai model forecast for '+stamp.format(t)+' GST. Weather data by MET Norway; feels-like calculated by IonicRide.';
      s.hidden=false;
    }
    document.querySelector('[data-wx-fallback]')?.setAttribute('hidden','');
  }).catch(()=>{
    const el=document.querySelector('[data-wx-fallback]');
    if(el) el.textContent='Dubai’s current forecast isn’t available here right now. Use the official NCM links below.';
  });
})();
