import test from 'node:test';
import assert from 'node:assert/strict';
import {MARINE_LOCATIONS,normalizeMarineForecast} from '../../assets/uae-tools/marine-core.mjs';
import {marineEndpoint} from '../../lib/uae-marine-api.mjs';
const now=Date.now(),timestamp=Math.ceil(now/3600000)*3600;
const env={XWEATHER_CLIENT_ID:'test-client-only',XWEATHER_CLIENT_SECRET:'test-secret-only'};
const raw=(period,loc={lat:25.3,long:55.15})=>({success:true,response:[{loc,periods:[{timestamp,...period}]}]});
const context=(query='',secrets=env)=>({request:new Request('https://ionicride.com/api/uae-tools/marine'+query),env:secrets});
test('marine normalization retains zero, rejects other locations and omits undocumented-datum tides',()=>{
 const rows=normalizeMarineForecast(raw({significantWaveHeightM:0,seaSurfaceTemperatureC:28,tidesM:1.5,primaryWavePeriod:'6'}),MARINE_LOCATIONS.dubai,'sea',now);
 assert.equal(rows[0].waveHeightM,0);assert.equal(rows[0].wavePeriodS,null);assert.equal(Object.hasOwn(rows[0],'tidesM'),false);
 assert.deepEqual(normalizeMarineForecast(raw({significantWaveHeightM:2},{lat:27,long:54}),MARINE_LOCATIONS.dubai,'sea',now),[]);
 assert.deepEqual(normalizeMarineForecast(raw({timestamp:timestamp-86400,significantWaveHeightM:2}),MARINE_LOCATIONS.dubai,'sea',now),[]);
});
test('marine endpoint rejects unsupported parameters and absent secrets before fetching',async()=>{
 let called=false;const fetcher=async()=>{called=true;throw Error();};
 assert.equal((await marineEndpoint(context('?location=constructor'),fetcher)).status,400);
 assert.equal((await marineEndpoint(context('?url=https://example.com'),fetcher)).status,400);
 assert.equal((await marineEndpoint(context('',{}),fetcher)).status,503);assert.equal(called,false);
});
test('wind forecasts remain usable if marine data is unavailable and secrets never leave server',async()=>{
 const response=await marineEndpoint(context('?location=dubai'),async url=>{
  const u=new URL(url);assert.equal(u.hostname,'data.api.xweather.com');assert.equal(u.searchParams.get('client_secret'),env.XWEATHER_CLIENT_SECRET);
  return Response.json(u.pathname.startsWith('/maritime/')?{success:false}:raw({windSpeedKTS:10,windGustKTS:null,windDirDEG:315}));
 });
 const data=await response.json();assert.equal(response.status,200);assert.equal(data.sea.length,0);assert.equal(data.wind[0].windKts,10);assert.equal(data.wind[0].gustKts,null);
 assert.equal(JSON.stringify(data).includes(env.XWEATHER_CLIENT_SECRET),false);
 assert.equal(response.headers.get('cache-control'),'public, max-age=60, s-maxage=7200');
});
test('total provider failure does not fabricate marine values',async()=>{
 const response=await marineEndpoint(context(),async()=>{throw Error('offline');});assert.equal(response.status,503);assert.equal(Object.hasOwn(await response.json(),'sea'),false);
});
