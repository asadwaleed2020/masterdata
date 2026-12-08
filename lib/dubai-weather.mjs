const url = 'https://api.met.no/weatherapi/locationforecast/2.0/compact';
const cities = {
  dubai: ['Dubai','25.2048','55.2708'], 'abu-dhabi': ['Abu Dhabi','24.4539','54.3773'],
  sharjah: ['Sharjah','25.3463','55.4209'], ajman: ['Ajman','25.4052','55.5136'],
  'ras-al-khaimah': ['Ras Al Khaimah','25.7895','55.9432'], fujairah: ['Fujairah','25.1288','56.3265'],
  'umm-al-quwain': ['Umm Al Quwain','25.5647','55.5533']
};
const dateInUAE = t => new Date(t + 4 * 3600000).toISOString().slice(0,10);
const cleanSymbol = symbol => typeof symbol === 'string' && /^[a-z0-9_]{1,36}$/.test(symbol) ? symbol : null;
const rowSymbol = (row, periods = ['next_1_hours','next_6_hours','next_12_hours']) =>
  periods.map(key=>cleanSymbol(row?.data?.[key]?.summary?.symbol_code)).find(Boolean) || null;
const maxAge = 90 * 60e3;
const bounded = (n, lo, hi) => Number.isFinite(n) && n >= lo && n <= hi;
export function dubaiWeather(raw, now = Date.now()) {
  if (raw?.properties?.meta?.units?.air_temperature !== 'celsius') throw Error('Unexpected units');
  const rows = raw.properties.timeseries;
  const row = Array.isArray(rows) && rows.findLast(r => {
    const t = Date.parse(r.time);
    return t <= now && now - t < maxAge;
  });
  const d = row?.data?.instant?.details;
  if (!d || !bounded(d.air_temperature,-15,65)) throw Error('No recent forecast');
  const temp = d.air_temperature;
  // Outdoor shade apparent temperature using the Steadman approximation.
  const feels = bounded(d.relative_humidity,0,100) && bounded(d.wind_speed,0,100)
    ? temp + .33 * (d.relative_humidity / 100 * 6.105 * Math.exp(17.27 * temp / (237.7 + temp))) - .70 * d.wind_speed - 4 : null;
  const symbol = (row.data.next_1_hours ?? row.data.next_6_hours ?? row.data.next_12_hours)?.summary?.symbol_code;
  return { city:'Dubai', time:new Date(row.time).toISOString(), temp, feels,
    symbol: typeof symbol === 'string' && /^[a-z0-9_]{1,36}$/.test(symbol) ? symbol : null };
}
export function weatherDesk(raw, city, now = Date.now()) {
  const point = dubaiWeather(raw,now);
  const rows = raw.properties.timeseries;
  const d = rows.find(r=>Date.parse(r.time) === Date.parse(point.time)).data.instant.details;
  const number = (n,lo,hi) => bounded(n,lo,hi) ? n : null;
  const current = {...point,city, humidity:number(d.relative_humidity,0,100),wind:number(d.wind_speed,0,100),
    direction:number(d.wind_from_direction,0,360), pressure:number(d.air_pressure_at_sea_level,800,1100),
    cloud:number(d.cloud_area_fraction,0,100)};
  const hourly = [], buckets = new Map(), today = dateInUAE(now), stamped = new Set();
  for (const row of rows) {
    const t = Date.parse(row.time), val = row?.data?.instant?.details?.air_temperature;
    if (!Number.isFinite(t) || t < Date.parse(current.time) || t > now + 9 * 86400000 || !bounded(val,-15,65) || stamped.has(t)) continue;
    stamped.add(t);
    const detail = row.data.instant.details;
    if (t < now + 24 * 3600000) hourly.push({time:new Date(t).toISOString(),temp:val,symbol:rowSymbol(row),
      rain:number(row.data.next_1_hours?.details?.precipitation_amount,0,200), wind:number(detail.wind_speed,0,100)});
    const date = dateInUAE(t);
    if (date > today) {
      if (!buckets.has(date)) buckets.set(date,[]);
      buckets.get(date).push({t,temp:val,symbol:rowSymbol(row,['next_6_hours','next_12_hours','next_1_hours'])});
    }
  }
  const days = [...buckets].sort(([a],[b])=>a.localeCompare(b)).filter(([,v])=>v.length >= 4).slice(0,7).map(([date,v])=>{
    const noon = Date.parse(date+'T08:00:00Z');
    const nearNoon = [...v].filter(r=>r.symbol).sort((a,b)=>Math.abs(a.t-noon)-Math.abs(b.t-noon))[0];
    return {date,low:Math.min(...v.map(r=>r.temp)),high:Math.max(...v.map(r=>r.temp)),symbol:nearNoon?.symbol ?? null};
  });
  const run = Date.parse(raw.properties.meta.updated_at);
  return {current, hourly:hourly.sort((a,b)=>a.time.localeCompare(b.time)), days,
    modelTime:Number.isFinite(run) && run <= now + 300000 ? new Date(run).toISOString() : null};
}
const pending = new Map();
export async function weatherEndpoint(context, fetcher = fetch, now = Date.now()) {
  const req = new URL(context.request.url);
  const keys = [...req.searchParams.keys()];
  const slug = req.searchParams.get('city') ?? 'dubai';
  if (keys.length > 1 || (keys.length && keys[0] !== 'city') || !Object.hasOwn(cities,slug))
    return Response.json({error:'Unsupported city or query'}, {status:400});
  const [city,lat,lon] = cities[slug];
  const upstream = url+'?lat='+lat+'&lon='+lon;
  const cacheName = slug === 'dubai' ? 'v1' : 'v1-'+slug;
  const lock = req.origin+'/'+slug;
  const cache = globalThis.caches?.default;
  const key = new Request(req.origin + '/api/uae-tools/weather?cache='+cacheName);
  try {
    let saved;
    if (cache) { try { saved = await (await cache.match(key))?.json(); } catch {} }
    let record = saved;
    if (!(record?.expires > now)) {
      if (!pending.has(lock)) {
        pending.set(lock, (async () => {
          const headers = {Accept:'application/json','User-Agent':'IonicRide/1.0 (+https://ionicride.com/contact-us/)'};
          if (saved?.modified) headers['If-Modified-Since'] = saved.modified;
          const res = await fetcher(upstream,{headers,signal:AbortSignal.timeout(7500)});
          if (!res.ok && !(res.status === 304 && saved)) throw Error('Forecast unavailable');
          const raw = res.status === 304 ? saved.raw : await res.json();
          const expires = Date.parse(res.headers.get('Expires'));
          const next = {raw, expires:expires > now ? expires : now + 10 * 60e3,
            modified:res.headers.get('Last-Modified') || saved?.modified || null};
          dubaiWeather(raw, now);
          if (cache) {
            const write = cache.put(key, Response.json(next,{headers:{'Cache-Control':'public, max-age=172800'}})).catch(()=>{});
            if (context.waitUntil) context.waitUntil(write); else await write;
          }
          return next;
        })().finally(()=>pending.delete(lock)));
      }
      try { record = await pending.get(lock); } catch (e) { if (!saved) throw e; }
    }
    const output = keys.length ? weatherDesk(record.raw,city,now) : dubaiWeather(record.raw,now);
    return Response.json(output,{headers:{'Cache-Control':record.expires > now ? 'public, max-age=60' : 'no-store','X-Robots-Tag':'noindex'}});
  } catch { return Response.json({error:'Dubai forecast unavailable'}, {status:503,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}}); }
}
