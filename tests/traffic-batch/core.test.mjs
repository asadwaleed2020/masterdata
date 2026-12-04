import test from 'node:test';
import assert from 'node:assert/strict';
import { validateRates, convertAmount, transferQuote, parkingEstimate, validateAirResponse, distanceKm, filterChargers } from '../../assets/uae-tools/core.mjs';
import { currencyEndpoint, airQualityEndpoint } from '../../lib/uae-traffic-api.mjs';

const today = new Date().toISOString().slice(0, 10);
const context = (url, env = {}) => ({ request: new Request(url), env });

test('currency conversions preserve the rate direction and zero amount', () => {
  assert.equal(convertAmount(1000, 75), 75000);
  assert.equal(convertAmount(75000, 75, true), 1000);
  assert.equal(convertAmount(0, 75), 0);
  assert.equal(convertAmount(-1, 75), null);
  assert.equal(convertAmount(1, 0), null);
});
test('reference rows require known currencies, finite positive rates and recent dates', () => {
  assert.deepEqual(validateRates([{ base: 'AED', quote: 'PKR', rate: 75, date: today }]), [{ base: 'AED', quote: 'PKR', rate: 75, date: today }]);
  for (const row of [
    { base: 'USD', quote: 'PKR', rate: 75, date: today },
    { base: 'AED', quote: 'BAD', rate: 75, date: today },
    { base: 'AED', quote: 'PKR', rate: '75', date: today },
    { base: 'AED', quote: 'PKR', rate: 75, date: '2020-01-01' },
    { base: 'AED', quote: 'PKR', rate: -1, date: today }
  ]) assert.throws(() => validateRates([row]));
});
test('duplicate observations use the latest usable date', () => {
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  assert.equal(validateRates([{ base: 'AED', quote: 'PKR', rate: 74, date: yesterday }, { base: 'AED', quote: 'PKR', rate: 75, date: today }])[0].rate, 75);
});
test('transfer estimate treats the sending fee as part of total AED budget', () => {
  const result = transferQuote(1000, 75, 10, 20);
  assert.equal(result.received, 74230);
  assert.equal(result.effectiveRate, 74.23);
  assert.equal(transferQuote(1000, 75, 1000, 0), null);
  assert.equal(transferQuote(1000, 75, -1, 0), null);
  assert.equal(transferQuote(10, 1, 0, 11), null);
});
test('Marina Mall uses different weekday and weekend standard allowances', () => {
  assert.equal(parkingEstimate({ location: 'marina-mall', hours: 5 }).total, 40);
  assert.equal(parkingEstimate({ location: 'marina-mall', hours: 5, weekend: true }).total, 20);
  assert.equal(parkingEstimate({ location: 'marina-mall', hours: 2 }).total, 0);
});
test('Murjan cap cannot leak into The Beach estimate', () => {
  assert.equal(parkingEstimate({ location: 'murjan', hours: 15 }).total, 200);
  assert.equal(parkingEstimate({ location: 'the-beach', hours: 15 }).total, 300);
  assert.equal(parkingEstimate({ location: 'murjan', hours: 5, validatedHours: 3 }).total, 40);
  assert.equal(parkingEstimate({ location: 'the-beach', hours: 5, validatedHours: 4 }).total, 20);
  assert.equal(parkingEstimate({ location: 'murjan', hours: 5, validatedHours: 4 }), null);
});
test('parking estimates reject unsupported partial hours, durations and locations', () => {
  for (const hours of [0, -1, 1.5, 25, NaN]) assert.equal(parkingEstimate({ location: 'murjan', hours }), null);
  assert.equal(parkingEstimate({ location: 'unknown', hours: 3 }), null);
});
test('air-quality category and particle measurements are not fabricated', () => {
  const timestamp = Math.floor(Date.now() / 1000);
  const row = validateAirResponse({ list: [{ dt: timestamp, main: { aqi: 3 }, components: { pm2_5: 12, pm10: -2, o3: '8' } }] })[0];
  assert.equal(row.label, 'Moderate');
  assert.equal(row.components.pm2_5, 12);
  assert.equal(row.components.pm10, null);
  assert.equal(row.components.o3, null);
  assert.throws(() => validateAirResponse({ list: [{ dt: timestamp, main: { aqi: 400 }, components: {} }] }));
});
test('air endpoint has an honest unavailable state without a key and does not call upstream', async () => {
  let called = false;
  const response = await airQualityEndpoint(context('https://ionicride.com/api/uae-tools/air-quality?city=dubai'), () => { called = true; throw Error('should not call'); });
  assert.equal(response.status, 503);
  assert.equal(called, false);
  assert.match((await response.json()).error, /unavailable/);
});
test('unknown cities and prototype names cannot select an upstream location', async () => {
  for (const city of ['sharjah', '__proto__', 'constructor']) {
    const response = await airQualityEndpoint(context(`https://ionicride.com/api/uae-tools/air-quality?city=${city}`), () => { throw Error('should not call'); });
    assert.equal(response.status, 400);
  }
});
test('air endpoint returns current data even when only the forecast fails', async () => {
  const timestamp = Math.floor(Date.now() / 1000);
  const key = 'test-secret-not-real';
  let calls = 0;
  const response = await airQualityEndpoint(context('https://ionicride.com/api/uae-tools/air-quality?city=dubai', { OPENWEATHER_API_KEY: key }), async url => {
    calls++;
    const parsed = new URL(url);
    assert.equal(parsed.hostname, 'api.openweathermap.org');
    assert.equal(parsed.searchParams.get('appid'), key);
    if (parsed.pathname.endsWith('/forecast')) return new Response('Unavailable', { status: 503 });
    return Response.json({ list: [{ dt: timestamp, main: { aqi: 2 }, components: { pm2_5: 5 } }] });
  });
  const body = await response.text();
  assert.equal(response.status, 200);
  assert.equal(calls, 2);
  assert.equal(body.includes(key), false);
  assert.equal(JSON.parse(body).forecast.length, 0);
  assert.equal(JSON.parse(body).current.label, 'Fair');
});
test('a stale current reading cannot be displayed as current', async () => {
  const response = await airQualityEndpoint(context('https://ionicride.com/api/uae-tools/air-quality?city=abu-dhabi', { OPENWEATHER_API_KEY: 'test-key' }), async () => Response.json({ list: [{ dt: Math.floor(Date.now() / 1000) - 7 * 3600, main: { aqi: 1 }, components: {} }] }));
  assert.equal(response.status, 503);
});
test('currency endpoint validates upstream data and returns attribution', async () => {
  const response = await currencyEndpoint(context('https://ionicride.com/api/uae-tools/currency'), async url => {
    assert.equal(new URL(url).hostname, 'api.frankfurter.dev');
    return Response.json([{ base: 'AED', quote: 'PKR', rate: 75, date: today }]);
  });
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.rates[0].rate, 75);
  assert.match(body.source, /Frankfurter/);
});
test('currency route prevents arbitrary targets and unbounded history queries', async () => {
  for (const query of ['quote=USD', 'quote=PKR&days=10000', 'days=7', 'url=https://example.com']) {
    const response = await currencyEndpoint(context(`https://ionicride.com/api/uae-tools/currency?${query}`), () => { throw Error('should not call'); });
    assert.equal(response.status, 400);
  }
});
test('currency failures return unavailable instead of fabricated sample rates', async () => {
  const response = await currencyEndpoint(context('https://ionicride.com/api/uae-tools/currency'), async () => Response.json({ error: 'failed' }));
  assert.equal(response.status, 503);
  assert.equal((await response.json()).rates, undefined);
});
test('directory filters match the same record and minimum known connector power', () => {
  const records = [
    { title: 'Marina Hotel', address: 'Dubai Marina', town: 'Dubai', operator: 'DEWA', access: 'Customer access', connections: [{ type: 'Type 2', powerKw: 22 }] },
    { title: 'Other place', address: 'Downtown', town: 'Dubai', operator: 'Other', access: 'Public', connections: [{ type: 'CCS', powerKw: null }] }
  ];
  assert.equal(filterChargers(records, { search: 'MARINA', connector: 'Type 2', power: '22' }).length, 1);
  assert.equal(filterChargers(records, { search: 'Marina', connector: 'CCS' }).length, 0);
  assert.equal(filterChargers(records, { power: '50' }).length, 0);
  assert.equal(filterChargers(records, { access: 'Public' }).length, 1);
  const mixed = [{ title:'Mixed connectors', address:'Dubai', town:'Dubai', operator:'Other', access:'Public',
    connections:[{type:'Type 2', powerKw:22},{type:'CCS',powerKw:150}] }];
  assert.equal(filterChargers(mixed, {connector:'Type 2',power:'50'}).length,0);
  assert.equal(filterChargers(mixed, {connector:'CCS',power:'50'}).length,1);
});
test('nearest-sort distance is symmetric and does not pretend to be a driving route', () => {
  assert.equal(distanceKm(25, 55, 25, 55), 0);
  assert.ok(Math.abs(distanceKm(25, 55, 26, 55) - 111.2) < .1);
  assert.equal(distanceKm(NaN, 55, 25, 55), null);
});
