import { AIR_CITIES, TARGET_CURRENCIES, validateRates, validateXweatherAirResponse } from '../assets/uae-tools/core.mjs';

function json(data, status = 200, ttl = 0) {
  return Response.json(data, { status, headers: {
    'Cache-Control': ttl ? `public, max-age=60, s-maxage=${ttl}` : 'no-store',
    'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex'
  } });
}
async function fetchJson(url, fetcher) {
  const response = await fetcher(url, { signal: AbortSignal.timeout(8000),
    headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error('Upstream unavailable');
  return response.json();
}
async function cached(request, ttl, run, context) {
  const cache = globalThis.caches?.default;
  const key = new Request(new URL(request.url).toString(), { method: 'GET' });
  if (cache) {
    const hit = await cache.match(key);
    if (hit) return hit;
  }
  const response = await run();
  if (cache && response.ok) {
    const pending = cache.put(key, response.clone()).catch(() => {});
    if (context?.waitUntil) context.waitUntil(pending); else await pending;
  }
  return response;
}

export async function currencyEndpoint(context, fetcher = fetch) {
  const url = new URL(context.request.url);
  if ([...url.searchParams.keys()].some(k => !['quote', 'days'].includes(k))) return json({ error: 'Unsupported query' }, 400);
  const quote = url.searchParams.get('quote');
  const daysParam = url.searchParams.get('days');
  const days = daysParam === null ? null : Number(daysParam);
  if ((quote && !TARGET_CURRENCIES.includes(quote)) || (days !== null && ![7, 30, 90, 365].includes(days))
    || (days !== null && !quote)) return json({ error: 'Unsupported currency or period' }, 400);
  try {
    return await cached(context.request, 3600, async () => {
      const upstream = new URL('https://api.frankfurter.dev/v2/rates');
      upstream.searchParams.set('base', 'AED');
      upstream.searchParams.set('quotes', quote || TARGET_CURRENCIES.join(','));
      if (days !== null) {
        upstream.searchParams.set('from', new Date(Date.now() - days * 86400000).toISOString().slice(0, 10));
        upstream.searchParams.set('to', new Date().toISOString().slice(0, 10));
      }
      const raw = await fetchJson(upstream.toString(), fetcher);
      const rates = days === null ? validateRates(raw) : (Array.isArray(raw) ? raw : [])
        .filter(r => r.base === 'AED' && r.quote === quote && typeof r.rate === 'number' && Number.isFinite(r.rate)
          && r.rate > 0 && /^\d{4}-\d{2}-\d{2}$/.test(r.date || '') && Number.isFinite(Date.parse(r.date))
          && Date.parse(r.date) >= Date.now() - (days + 3) * 86400000 && Date.parse(r.date) < Date.now() + 86400000)
        .map(({ date, base, quote, rate }) => ({ date, base, quote, rate }));
      if (!rates.length) throw new Error('No usable rates');
      return json({ source: 'Frankfurter blended reference rates', sourceUrl: 'https://frankfurter.dev/',
        retrievedAt: new Date().toISOString(), rates }, 200, 3600);
    }, context);
  } catch { return json({ error: 'Reference rates are temporarily unavailable.' }, 503); }
}

export function readWeatherApiAir(raw, now = Date.now()) {
  const c = raw?.current, a = c?.air_quality, timestamp = c?.last_updated_epoch;
  const category = a?.['us-epa-index'];
  if (!Number.isInteger(category) || category < 1 || category > 6
    || !Number.isInteger(timestamp) || timestamp * 1000 < now - 3 * 3600000
    || timestamp * 1000 > now + 15 * 60000) throw new Error('No recent air-quality data');
  const components = Object.fromEntries(['pm2_5','pm10','no2','o3']
    .filter(key => Number.isFinite(a[key]) && a[key] >= 0)
    .map(key => [key, a[key]]));
  if (!('pm2_5' in components) && !('pm10' in components)) throw new Error('No particulate readings');
  return { timestamp, category, components };
}

export async function airQualityEndpoint(context, fetcher = fetch) {
  const url = new URL(context.request.url);
  const cityKey = url.searchParams.get('city') || 'dubai';
  const city = AIR_CITIES[cityKey];
  if (!Object.hasOwn(AIR_CITIES, cityKey) || [...url.searchParams.keys()].some(k => k !== 'city')) return json({ error: 'Unsupported city' }, 400);
  const clientId = context.env?.XWEATHER_CLIENT_ID;
  const clientSecret = context.env?.XWEATHER_CLIENT_SECRET;
  const alternate = context.env?.WEATHERAPI_KEY;
  try {
    return await cached(context.request, 3600, async () => {
      if (clientId && clientSecret) try {
      const buildUrl = forecast => {
        const upstream = new URL(`https://data.api.xweather.com/airquality/${forecast ? 'forecasts/' : ''}${city.latitude},${city.longitude}`);
        upstream.searchParams.set('client_id', clientId);
        upstream.searchParams.set('client_secret', clientSecret);
        if (forecast) { upstream.searchParams.set('filter', '1hr'); upstream.searchParams.set('limit', '25'); }
        return upstream.toString();
      };
      const current = validateXweatherAirResponse(await fetchJson(buildUrl(false), fetcher))
        .filter(row => row.timestamp * 1000 <= Date.now() + 15 * 60000).at(-1);
      if (!current) throw new Error('Current reading unavailable');
      if (Math.abs(current.timestamp * 1000 - Date.now()) > 6 * 3600000) throw new Error('Reading too old');
      let forecast = [];
      try { forecast = validateXweatherAirResponse(await fetchJson(buildUrl(true), fetcher))
        .filter(r => r.timestamp > current.timestamp && r.timestamp * 1000 < Date.now() + 25 * 3600000); } catch {}
      return json({ source: 'Vaisala Xweather', sourceUrl: 'https://www.xweather.com/', scale: 'us-epa-aqi',
        city: cityKey, location: city, retrievedAt: new Date().toISOString(), current, forecast }, 200, 3600);
      } catch { /* The secondary provider is optional. */ }
      if (!alternate) throw new Error('No available air-quality provider');
      const upstream = new URL('https://api.weatherapi.com/v1/current.json');
      upstream.searchParams.set('key', alternate);
      upstream.searchParams.set('q', city.latitude + ',' + city.longitude);
      upstream.searchParams.set('aqi', 'yes');
      const current = readWeatherApiAir(await fetchJson(upstream.toString(), fetcher));
      return json({ source: 'WeatherAPI.com', scale: 'us-epa-category', city: cityKey,
        location: city, retrievedAt: new Date().toISOString(), current, forecast: [] }, 200, 3300);
    }, context);
  } catch { return json({ error: 'Air-quality readings are currently unavailable.' }, 503); }
}
