import {validCity, closestCity, initialCity} from './weather-location-core.v1.mjs';
(() => {
  'use strict';
  const $ = id => document.getElementById('wx-'+id), pick = $('city'), dataBox = $('data'), retry = $('retry');
  const day = new Intl.DateTimeFormat('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'Asia/Dubai'});
  const hour = new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Dubai'});
  const num = new Intl.NumberFormat('en-AE',{maximumFractionDigits:1});
  const svg = 'http://www.w3.org/2000/svg';
  const sun = 'M12 1v2m0 18v2M1 12h2m18 0h2M4.2 4.2l1.5 1.5m12.6 12.6 1.5 1.5M4.2 19.8l1.5-1.5M18.3 5.7l1.5-1.5M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z';
  const moon = 'M20.5 14.2A8.8 8.8 0 0 1 9.8 3.5a8.8 8.8 0 1 0 10.7 10.7ZM18 3v5m-2.5-2.5h5';
  const cloud = 'M6.5 17a4 4 0 0 1-.8-7.9 6 6 0 0 1 11.5-1 4.5 4.5 0 0 1 .3 8.9Z';
  const visual = {
    sun, moon, cloud,
    partly:'M4 6v2m-3 2 2 1m8-8v2m5 1-1 1M5.3 11.3A4 4 0 0 1 11 6.7M7 19a3.4 3.4 0 0 1-.3-6.8 5.4 5.4 0 0 1 10.1-.9 3.9 3.9 0 0 1 0 7.7Z',
    rain:cloud+'M8 19l-1 2m5-2-1 2m5-2-1 2',
    snow:cloud+'M9 19v3m-1.5-1.5h3m5-1.5v3m-1.5-1.5h3',
    storm:cloud+'m13 15-3 4h3l-2 4',
    fog:'M3 9h18M1 13h18m-13 4h16M6 5h12',
    other:'M10 4a2 2 0 0 1 4 0v9.5a4 4 0 1 1-4 0ZM12 9v8'
  };
  function condition(s='') {
    s=typeof s==='string'?s:'';
    if (s.includes('thunder')) return ['storm','Thunderstorms'];
    if (s.includes('snow')) return ['snow','Snow'];
    if (s.includes('sleet')) return ['snow','Sleet'];
    if (s.includes('rainshowers')) return ['rain','Rain showers'];
    if (s.includes('rain')) return ['rain',s.includes('heavy')?'Heavy rain':s.includes('light')?'Light rain':'Rain'];
    if (s === 'fog') return ['fog','Fog'];
    if (s.includes('clearsky')) return s.includes('night')?['moon','Clear night']:['sun','Sunny'];
    if (s.includes('fair')) return s.includes('night')?['moon','Mostly clear']:['partly','Mostly sunny'];
    if (s.includes('partlycloudy')) return ['partly','Partly cloudy'];
    if (s.includes('cloudy')) return ['cloud','Cloudy'];
    return ['other','Conditions unavailable'];
  }
  function icon(key){
    const e=document.createElementNS(svg,'svg'), p=document.createElementNS(svg,'path');
    e.setAttribute('viewBox','0 0 24 24');e.setAttribute('class','wx-icon');e.setAttribute('aria-hidden','true');e.setAttribute('focusable','false');
    p.setAttribute('d',visual[key]);p.setAttribute('fill','none');p.setAttribute('stroke','currentColor');p.setAttribute('stroke-width','1.5');p.setAttribute('stroke-linecap','round');p.setAttribute('stroke-linejoin','round');e.append(p);return e;
  }
  function el(tag,label) {const e=document.createElement(tag);if(label!==undefined)e.textContent=label;return e;}
  function time(value,label) {const e=el('time',label);e.dateTime=value;return e;}
  const measure=(v,unit='')=>Number.isFinite(v)?num.format(Math.round(v))+unit:'Not available';
  const temp=v=>measure(v,'°C');
  const winds=['N','NE','E','SE','S','SW','W','NW'];
  const name=()=>pick.selectedOptions[0].textContent.trim();
  let controller, serial=0;
  function render(payload) {
    const c=payload.current,t=new Date(c?.time),[k,label]=condition(c?.symbol);
    if (c?.city!==name() || !Number.isFinite(c.temp) || !Number.isFinite(+t) || Date.now()-t > 5400000 || +t-Date.now()>300000) throw Error('Invalid forecast');
    $('location').textContent=c.city;
    $('time').replaceChildren(time(c.time,day.format(t)+' · '+hour.format(t)+' GST'));
    $('current').dataset.night=String(typeof c.symbol==='string' && c.symbol.includes('night'));
    $('hero-icon').replaceChildren(icon(k));
    $('temp').textContent=temp(c.temp);
    $('condition').textContent=label;
    $('feels').textContent=Number.isFinite(c.feels)?'Feels like '+temp(c.feels):'Feels-like unavailable';
    $('humidity').textContent=measure(c.humidity,'%');
    $('cloud').textContent=measure(c.cloud,'%');
    $('pressure').textContent=measure(c.pressure,' hPa');
    $('wind').textContent=Number.isFinite(c.wind)?measure(c.wind*3.6,' km/h')+(Number.isFinite(c.direction)?' '+winds[Math.round(c.direction/45)%8]:''):'Not available';
    const hours=(Array.isArray(payload.hourly)?payload.hourly:[]).slice(0,25).flatMap(r=>{
      const dt=new Date(r.time);if(!Number.isFinite(+dt)||!Number.isFinite(r.temp))return [];
      const [symbol,description]=condition(r.symbol),li=el('li'),rain=Number.isFinite(r.rain)?num.format(r.rain)+' mm rain':'Rain unavailable';
      const pict=icon(symbol); pict.removeAttribute('aria-hidden');pict.setAttribute('role','img');pict.setAttribute('aria-label',description);li.title=description;
      li.append(time(r.time,hour.format(dt)),pict,el('strong',temp(r.temp)),el('small',rain));return [li];
    });
    const days=(Array.isArray(payload.days)?payload.days:[]).slice(0,7).flatMap(r=>{
      const dt=new Date(r.date+'T12:00:00+04:00');if(!Number.isFinite(+dt)||!Number.isFinite(r.low)||!Number.isFinite(r.high))return [];
      const [i,l]=condition(r.symbol),li=el('li'),conditionLabel=el('span');
      conditionLabel.append(icon(i),document.createTextNode(l));
      li.append(time(r.date,day.format(dt)),conditionLabel,el('b',temp(r.low)+' / '+temp(r.high)));return [li];
    });
    $('hours').replaceChildren(...(hours.length?hours:[el('li','Not available')]));
    $('hours').scrollLeft=0;
    $('days').replaceChildren(...(days.length?days:[el('li','Not available')]));
    const run=new Date(payload.modelTime);
    $('model').textContent=payload.modelTime && Number.isFinite(+run)?'Model run: '+day.format(run)+', '+hour.format(run)+' GST.':'';
  }
  async function load(){
    const n=++serial;controller?.abort();controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),11000);
    dataBox.hidden=true;retry.hidden=true;$('model').textContent='';
    $('status').textContent='Loading the '+name()+' forecast…';
    try {
      const r=await fetch('/api/uae-tools/weather?city='+encodeURIComponent(pick.value),{signal:controller.signal});
      if(!r.ok)throw Error('Forecast unavailable');
      const payload=await r.json();if(n!==serial)return;
      render(payload);dataBox.hidden=false;$('status').textContent=name()+' forecast loaded.';
    }catch{
      if(n!==serial)return;
      $('status').textContent='The forecast for '+name()+' is temporarily unavailable.';retry.hidden=false;
    }finally {clearTimeout(timer);}
  }
  const locate=$('locate'), note=$('loc-note'), storageKey='ionicride.weather.city.v1';
  let cityAction=0;
  const display=()=>pick.selectedOptions[0].textContent.trim();
  const ready=(city,message)=>{
    pick.value=city;note.textContent=message;
    pick.dispatchEvent(new Event('wx-city-selected'));load();
  };
  function remember(city){
    try {localStorage.setItem(storageKey,city);}catch{}
    try {const u=new URL(location.href);u.searchParams.set('city',city);history.replaceState(null,'',u);}catch{}
  }
  pick.addEventListener('change',()=>{
    cityAction++;locate.disabled=false;remember(pick.value);
    ready(pick.value,'Your selected city: '+display()+'.');
  });
  locate.addEventListener('click',()=>{
    const n=++cityAction;
    if(!navigator.geolocation){note.textContent='Location is not supported. Choose a city above.';if(dataBox.hidden)load();return;}
    locate.disabled=true;note.textContent='Waiting for your browser’s location…';
    const fail=()=>{if(n!==cityAction)return;locate.disabled=false;note.textContent='Couldn’t use your location. You can choose a city above.';if(dataBox.hidden)load();};
    try {
      navigator.geolocation.getCurrentPosition(({coords})=>{
        if(n!==cityAction)return;
        locate.disabled=false;
        const match=closestCity(coords.latitude,coords.longitude);
        if(!match){note.textContent='You’re not near a supported city. Choose one above.';if(dataBox.hidden)load();return;}
        remember(match);pick.value=match;ready(match,'Closest forecast city: '+display()+'.');
      },fail,{enableHighAccuracy:false,timeout:9000,maximumAge:120000});
    }catch{fail();}
  });
  retry.addEventListener('click',load);
  async function init(){
    const n=cityAction, link=new URLSearchParams(location.search).get('city');
    let saved=null,guess=null;
    try{saved=localStorage.getItem(storageKey);}catch{}
    if(!validCity(link)&&!validCity(saved)) {
      try {
        const r=await fetch('/api/uae-tools/weather-city',{cache:'no-store',signal:AbortSignal.timeout(2000)});
        if(r.ok)guess=(await r.json()).city;
      }catch{}
    }
    if(n!==cityAction)return;
    const {city,via}=initialCity(link,saved,guess);pick.value=city;
    const text={link:'City from this link: ',saved:'Your saved city: ',network:'Suggested from your network: ',default:'Default city: '};
    ready(city,text[via]+display()+'.');
  }
  init();
})();
