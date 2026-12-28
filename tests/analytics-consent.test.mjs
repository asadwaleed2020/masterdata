import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../assets/ir-analytics-consent.v1.mjs',import.meta.url),'utf8');
const storeKey='ir.analytics.choice.v1';
const disableKey='ga-disable-G-R5G396GDZX';

function setup({url='https://ionicride.com/getting-around/metro/',canonical='https://ionicride.com/getting-around/metro/',stored=null,referrer='',robots='',lang='en',storageFailure=false}={}) {
  const appended=[], removed=[], cookies=[], listeners={}, documentListeners={}, store=new Map();
  const rootUrl=new URL(url);
  if(stored)store.set(storeKey,JSON.stringify(stored));
  function el(tag) {
    return {tag,children:[],attrs:{},hidden:false,listeners:{},append(...nodes){this.children.push(...nodes);appended.push(...nodes);},
      setAttribute(k,v){this.attrs[k]=v},addEventListener(k,v){this.listeners[k]=v},remove(){removed.push(this)},focus(){this.focused=true}};
  }
  const head=el('head'), body=el('body'), footer=el('footer');
  const document={
    head,body,readyState:'complete',documentElement:{lang},referrer,
    querySelector(q){if(q==='meta[name="robots"]')return{content:robots};if(q==='link[rel="canonical"]')return canonical?{href:canonical}:null;if(q==='footer, [role="contentinfo"]')return footer;return null;},
    getElementById(){return null},createElement:el,addEventListener(k,fn){documentListeners[k]=fn},
    get cookie(){return '_ga=old; _ga_123=one; session=keep';},
    set cookie(value){cookies.push(value)}
  };
  const location={...Object.fromEntries(['protocol','hostname','origin','pathname','search','hash'].map(k=>[k,rootUrl[k]])),reload(){location.reloads++},reloads:0};
  const localStorage={getItem(k){if(storageFailure)throw Error('blocked');return store.get(k)??null;},setItem(k,v){if(storageFailure)throw Error('blocked');store.set(k,v);}};
  const window={addEventListener(k,fn){listeners[k]=fn}};
  vm.runInNewContext(source,{URL,URLSearchParams,Set,Date,Number,localStorage,window,document,location});
  const scripts=()=>appended.filter(n=>n.tag==='script');
  const panel=()=>appended.find(n=>n.id==='ir-analytics-panel');
  const button=(txt)=>appended.find(n=>n.tag==='button'&&n.textContent===txt);
  const hit=(txt)=>button(txt).listeners.click();
  const settings=()=>hit(lang==='ar'?'إعدادات التحليلات':'Analytics settings');
  const allow=()=>hit(lang==='ar'?'السماح بالتحليلات':'Allow analytics');
  const deny=()=>hit(lang==='ar'?'رفض التحليلات':'Decline analytics');
  const events=()=>Array.from(window.dataLayer||[],a=>Array.from(a));
  return{scripts,panel,settings,allow,deny,events,cookies,removed,location,window,store,listeners,documentListeners,footer,appended};
}
const active={choice:'allowed',time:Date.now()};
test('fresh load and refusal never load a Google tag',()=>{
  const x=setup(); assert.equal(x.scripts().length,0);assert.equal(x.window[disableKey],true);assert.equal(x.panel().hidden,false);
  x.deny();assert.equal(x.scripts().length,0);assert.equal(x.panel().hidden,true);assert.ok(x.cookies.every(s=>!s.startsWith('session=')));
  assert.equal(JSON.parse(x.store.get(storeKey)).choice,'denied');
});
test('explicit consent loads one tag and sends only a canonical page view',()=>{
  const x=setup({url:'https://ionicride.com/getting-around/metro/?utm_source=instagram&utm_medium=social&utm_campaign=metro&utm_content=reel',referrer:'https://www.instagram.com/private-path?private=SECRET'});
  x.allow();assert.equal(x.scripts().length,1);assert.equal(x.scripts()[0].src,'https://www.googletagmanager.com/gtag/js?id=G-R5G396GDZX');assert.equal(x.scripts()[0].referrerPolicy,'no-referrer');assert.equal(x.window[disableKey],false);
  const ev=x.events(); const cfg=ev.find(e=>e[0]==='config')[2];assert.equal(cfg.send_page_view,false);assert.equal(cfg.allow_google_signals,false);assert.equal(cfg.allow_ad_personalization_signals,false);
  const pg=ev.find(e=>e[0]==='event');
  assert.equal(pg[1],'page_view');assert.equal(pg[2].page_referrer,'https://www.instagram.com/');assert.ok(pg[2].page_location.includes('utm_source=instagram'));assert.ok(!JSON.stringify(ev).includes('SECRET'));
  assert.equal(ev.filter(e=>e[0]==='event').length,1);x.settings();x.allow();assert.equal(x.scripts().length,1);
});
test('withdrawal stops property, clears its cookies, removes runtime, and reloads',()=>{
  const x=setup({stored:active});assert.equal(x.scripts().length,1);x.settings();x.deny();
  assert.equal(x.window[disableKey],true);assert.equal(x.removed.length,1);assert.equal(x.location.reloads,1);
  assert.ok(x.cookies.some(s=>s.startsWith('_ga=')));assert.ok(x.cookies.every(s=>!s.startsWith('session=')));
  assert.equal(setup({stored:{choice:'denied',time:Date.now()}}).scripts().length,0);
});
test('cross-tab denial disables and expires cookies',()=>{
  const x=setup({stored:active});x.store.set(storeKey,JSON.stringify({choice:'denied',time:Date.now()}));x.listeners.storage({key:storeKey});
  assert.equal(x.window[disableKey],true);assert.equal(x.location.reloads,1);
});
test('private, preview, malformed, and unknown-query URLs cannot load tags',()=>{
  for(const o of [
    {url:'https://foo.ionicride.pages.dev/getting-around/metro/'},
    {url:'http://localhost:8080/getting-around/metro/'},
    {url:'https://ionicride.com/account/',canonical:'https://ionicride.com/account/'},
    {url:'https://ionicride.com/contact-us/',canonical:'https://ionicride.com/contact-us/'},
    {url:'https://ionicride.com/search/?q=secret',canonical:'https://ionicride.com/search/'},
    {url:'https://ionicride.com/getting-around/metro/?email=a%40example.com'},
    {url:'https://ionicride.com/getting-around/metro/?utm_source=secret-user'},
    {url:'https://ionicride.com/getting-around/metro/?utm_campaign=12345'},
    {url:'https://ionicride.com/getting-around/metro/?utm_source=x&utm_source=google'},
    {url:'https://ionicride.com/getting-around/metro/#access_token=SECRET'},
    {canonical:'https://example.com/getting-around/metro/'},
    {robots:'nofollow, noindex, max-snippet:-1'},
    {canonical:null}
  ]){const x=setup({...o,stored:active});assert.equal(x.scripts().length,0,JSON.stringify(o));assert.equal(x.window[disableKey],true);}
});
test('Arabic public canonical paths and localized choices work',()=>{
  const x=setup({url:'https://ionicride.com/ar/%D9%87%D9%84/',canonical:'https://ionicride.com/ar/%d9%87%d9%84/',lang:'ar'});
  assert.equal(x.panel().dir,'rtl');x.allow();assert.equal(x.scripts().length,1);
});
test('homepage supports measurement',()=>{
  const x=setup({url:'https://ionicride.com/',canonical:'https://ionicride.com/',stored:active});assert.equal(x.scripts().length,1);
});
test('unavailable persistent consent or expired consent fails closed',()=>{
  const a=setup({storageFailure:true});a.allow();assert.equal(a.scripts().length,0);
  const b=setup({stored:{choice:'allowed',time:Date.now()-181*86400000}});assert.equal(b.scripts().length,0);
  const c=setup({stored:{choice:'allowed',time:Date.now()+86400000}});assert.equal(c.scripts().length,0);
});

function click(x,href,rel='sponsored',overrides={}) {
  const event={isTrusted:true,defaultPrevented:false,type:'click',button:0,target:{closest(){return {href,rel}}},...overrides};
  x.documentListeners[event.type](event);
}
const conversions=(x,name)=>x.events().filter(e=>e[0]==='event'&&e[1]===name);
test('affiliate activation sends only consented merchant names and sanitized page data',()=>{
  const x=setup();
  click(x,'https://amzn.to/PRIVATE_SHORT_ID?personal=SECRET');
  assert.equal(conversions(x,'ir_affiliate_click').length,0);
  x.allow();
  click(x,'https://www.amazon.ae/dp/PRIVATE_ASIN?tag=ionicride-21&linkId=SECRET');
  click(x,'https://s.noon.com/PRIVATE_SHORT_ID?personal=SECRET','sponsored',{type:'auxclick',button:1});
  click(x,'https://link.amazon/PRIVATE_SHORT_ID');
  const ev=conversions(x,'ir_affiliate_click');
  assert.equal(ev.length,3);
  assert.equal(ev[0][2].merchant,'amazon');
  assert.equal(ev[1][2].merchant,'noon');
  assert.equal(ev[2][2].merchant,'amazon');
  assert.ok(ev.every(e=>e[2].send_to==='G-R5G396GDZX'));
  assert.ok(!JSON.stringify(ev).match(/PRIVATE|SECRET|linkId|ionicride-21|amazon\.ae|s\.noon\.com|amzn\.to/));
  click(x,'https://www.amazon.ae/dp/B123?tag=someone_else');
  click(x,'https://www.amazon.ae/dp/B123?tag=ionicride-21','nofollow');
  click(x,'https://s.noon.com.example.org/fake');
  click(x,'https://s.noon.com/path','not-sponsored');
  click(x,'https://s.noon.com/path','sponsored',{isTrusted:false});
  click(x,'https://s.noon.com/path','sponsored',{defaultPrevented:true});
  click(x,'https://s.noon.com/path','sponsored',{type:'auxclick',button:2});
  click(x,'http://s.noon.com/path');
  click(x,'https://fake@s.noon.com/path');
  assert.equal(conversions(x,'ir_affiliate_click').length,3);
});
test('completion recorded once on supported calculator after consent, never sends event detail',()=>{
  const canonical='https://ionicride.com/transport/dubai-taxi-calculator/';
  const x=setup({url:canonical,canonical});
  const complete=()=>x.listeners['ir:calculator-complete']({detail:{fare:87654321,name:'PRIVATE'}});
  complete();
  assert.equal(conversions(x,'ir_calculator_complete').length,0);
  x.allow();complete();complete();
  assert.equal(conversions(x,'ir_calculator_complete').length,1);
  assert.ok(!JSON.stringify(x.events()).match(/87654321|PRIVATE/));
  const noncalc=setup({stored:active});
  noncalc.listeners['ir:calculator-complete']({detail:{name:'PRIVATE'}});
  assert.equal(conversions(noncalc,'ir_calculator_complete').length,0);
});
test('meaningful events fail closed after revocation, expiry, storage and unsafe URLs',()=>{
  const urls=[
    'https://ionicride.com/finance/car-loan/?email=PRIVATE',
    'https://ionicride.com/finance/car-loan/#token=PRIVATE',
    'https://preview.ionicride.pages.dev/finance/car-loan/',
    'https://ionicride.com/account/'
  ];
  for(const url of urls){
    const x=setup({url,canonical:'https://ionicride.com/finance/car-loan/',stored:active});
    x.listeners['ir:calculator-complete']();click(x,'https://s.noon.com/PRIVATE');
    assert.equal(conversions(x,'ir_calculator_complete').length,0);assert.equal(conversions(x,'ir_affiliate_click').length,0);
  }
  for(const stop of [
    x=>{x.settings();x.deny()},
    x=>x.store.set(storeKey,JSON.stringify({choice:'allowed',time:Date.now()-181*86400000})),
    x=>x.store.delete(storeKey)
  ]){
    const canonical='https://ionicride.com/finance/car-loan/';
    const x=setup({url:canonical,canonical,stored:active});stop(x);
    click(x,'https://s.noon.com/PRIVATE');x.listeners['ir:calculator-complete']();
    assert.equal(conversions(x,'ir_calculator_complete').length,0);assert.equal(conversions(x,'ir_affiliate_click').length,0);
  }
});

const transportSource=readFileSync(new URL('../transport/assets/transport.js',import.meta.url),'utf8');
test('shared transport emits completion only on a trusted successful recalculation',()=>{
  const fields=Object.fromEntries(Object.entries({
    type:5,rate:2.45,km:15,waitrate:.5,wait:0,extra:0,minimum:12,people:1
  }).map(([key,value])=>[key,{value:String(value),type:'number',validity:{valid:true}}]));
  for(const k of ['total','meter','extras','person','status'])fields[k]={textContent:''};
  const inputFields=['km','rate','waitrate','wait','extra','minimum','people'].map(k=>fields[k]);
  const listeners={},emitted=[];
  fields.calc={dataset:{mode:'taxi'},querySelectorAll(){return inputFields},addEventListener(k,fn){listeners[k]=fn}};
  const document={getElementById(id){return fields[id]},querySelectorAll(){return [fields.total,fields.meter,fields.extras,fields.person]}};
  class Event{constructor(type){this.type=type}}
  const window={dispatchEvent(e){emitted.push([e.type,fields.total.textContent]);}};
  vm.runInNewContext(transportSource,{document,window,Event});
  assert.equal(fields.total.textContent,'AED 41.75');
  assert.equal(emitted.length,0); // Defaults
  listeners.input({isTrusted:false,type:'input'});
  assert.equal(emitted.length,0); // Programmatic preset
  fields.km.validity.valid=false;
  listeners.input({isTrusted:true,type:'input'});
  assert.equal(emitted.length,0); // Invalid
  assert.equal(fields.total.textContent,'—');
  fields.km.validity.valid=true;
  fields.km.value='20';
  listeners.change({isTrusted:true,type:'change'});
  assert.equal(emitted.length,1);
  assert.equal(emitted[0][0],'ir:calculator-complete');
  assert.equal(emitted[0][1],'AED 54.00');
});
