import './uae-tools/home-weather.v2.mjs';
const strip=document.querySelector('.ir-uae-strip');
const fmt={timeZone:'Asia/Dubai',day:'numeric',month:'short',year:'numeric'};
const civil=new Intl.DateTimeFormat('en-GB',fmt);
const lunar=new Intl.DateTimeFormat('en-GB',{...fmt,calendar:'islamic-umalqura'});
function refresh(){
 const now=new Date();
 strip.querySelector('time').textContent=civil.format(now);
 if(lunar.resolvedOptions().calendar==='islamic-umalqura')
  strip.querySelector(':scope > span').textContent=lunar.format(now);
}
refresh();
setInterval(refresh,60000);
