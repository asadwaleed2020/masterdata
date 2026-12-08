const url = 'https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=25.2048&lon=55.2708';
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
const pending = new Map();
export async function weatherEndpoint(context, fetcher = fetch, now = Date.now()) {
  const req = new URL(context.request.url);
  if (req.search) return Response.json({error:'Unsupported query'}, {status:400});
  const cache = globalThis.caches?.default;
  const key = new Request(req.origin + '/api/uae-tools/weather?cache=v1');
  try {
    let saved;
    if (cache) { try { saved = await (await cache.match(key))?.json(); } catch {} }
    let record = saved;
    if (!(record?.expires > now)) {
      if (!pending.has(req.origin)) {
        pending.set(req.origin, (async () => {
          const headers = {Accept:'application/json','User-Agent':'IonicRide/1.0 (+https://ionicride.com/contact-us/)'};
          if (saved?.modified) headers['If-Modified-Since'] = saved.modified;
          const res = await fetcher(url,{headers,signal:AbortSignal.timeout(7500)});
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
        })().finally(()=>pending.delete(req.origin)));
      }
      try { record = await pending.get(req.origin); } catch (e) { if (!saved) throw e; }
    }
    const output = dubaiWeather(record.raw, now);
    return Response.json(output,{headers:{'Cache-Control':record.expires > now ? 'public, max-age=60' : 'no-store','X-Robots-Tag':'noindex'}});
  } catch { return Response.json({error:'Dubai forecast unavailable'}, {status:503,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}}); }
}
