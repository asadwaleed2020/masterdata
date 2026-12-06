const source = 'https://aviationweather.gov/api/data/metar?ids=OMDB&format=json';
const maxAge = 2 * 60 * 60 * 1000;
const finite = (value, lo, hi) => Number.isFinite(value) && value >= lo && value <= hi;

export function decodeWeather(reports, now = Date.now()) {
  const row = (Array.isArray(reports) ? reports : [])
    .filter(r => r?.icaoId === 'OMDB' && Number.isFinite(r.obsTime))
    .sort((a, b) => b.obsTime - a.obsTime)[0];
  if (!row) return null;
  const observed = row.obsTime * 1000;
  if (observed > now + 300000 || now - observed >= maxAge || !finite(row.temp, -20, 60)) return null;
  const { temp, dewp, wspd } = row;
  // Steadman's shade model: vapour pressure from dew point (hPa); knots to m/s.
  const vapour = finite(dewp, -60, temp + 1) ? 6.105 * Math.exp(17.27 * dewp / (237.7 + dewp)) : null;
  const feels = vapour !== null && finite(wspd, 0, 150) ? temp + 0.33 * vapour - 0.70 * wspd * 0.514444 - 4 : null;
  const wx = String(row.wxString ?? '').toUpperCase();
  const cover = row.cover || row.clouds?.at(-1)?.cover;
  let condition = 'unreported';
  if (/TS/.test(wx)) condition = 'storm';
  else if (/RA|DZ|SH|SN|GR|GS/.test(wx)) condition = 'rain';
  else if (/FG|BR|HZ|DU|SA|FU/.test(wx)) condition = 'haze';
  else if (['OVC','BKN','VV'].includes(cover)) condition = 'cloudy';
  else if (['FEW','SCT'].includes(cover)) condition = 'partly';
  else if (['CAVOK','SKC','CLR','NSC','NCD'].includes(cover)) condition = 'clear';
  return { temperature: Math.round(temp), feelsLike: feels === null ? null : Math.round(feels), condition, observedAt: new Date(observed).toISOString() };
}

const headers = {
  'Content-Type':'application/json; charset=utf-8',
  'X-Content-Type-Options':'nosniff',
  'X-Robots-Tag':'noindex'
};

export async function onRequestGet({ request, waitUntil }) {
  // All visitors in a given edge location share one cache key (query strings ignored).
  const key = new Request(new URL('/api/uae-tools/home-weather', request.url));
  const cache = globalThis.caches?.default;
  const cached = await cache?.match(key).catch(() => null);
  if (cached) return cached;
  try {
    const response = await fetch(source, {
      headers: { 'Accept':'application/json', 'User-Agent':'IonicRide/1.0 (+https://ionicride.com/contact-us/)' },
      signal: AbortSignal.timeout(3500),
      cf: { cacheEverything:true, cacheTtlByStatus:{'200':300,'204':60,'400-599':-1} }
    });
    if (!response.ok || response.status === 204) throw new Error('No airport report');
    const data = decodeWeather(await response.json());
    if (!data) throw new Error('No recent OMDB observation');
    const ttl = Math.max(1, Math.min(300, Math.floor((Date.parse(data.observedAt) + maxAge - Date.now()) / 1000)));
    const result = Response.json(data, {headers:{...headers,'Cache-Control':`public, max-age=${ttl}`}});
    if (cache) waitUntil(cache.put(key, result.clone()).catch(() => {}));
    return result;
  } catch {
    const result = Response.json({status:'unavailable'}, {status:503,headers:{...headers,'Cache-Control':'public, max-age=60'}});
    if (cache) waitUntil(cache.put(key, result.clone()).catch(() => {}));
    return result;
  }
}
