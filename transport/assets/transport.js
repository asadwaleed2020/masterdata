'use strict';
const $=id=>document.getElementById(id),f=$('calc'),n=id=>Number($(id).value),set=(id,v)=>{if($(id))$(id).textContent=v},cash=(id,v)=>set(id,'AED '+Number(v).toLocaleString('en-AE',{minimumFractionDigits:2,maximumFractionDigits:2})),fare={silver:[3,5,7.5],gold:[6,10,15],red:[4,6,8.5],redgold:[8,12,17],concession:[1.5,2.5,3.75]},passes={7:[50,80,110],30:[140,230,350],90:[330,550,830],365:[1060,1770,2670]};
function reset(msg){document.querySelectorAll('.result strong,.result dd').forEach(x=>x.textContent='—');set('status',msg)}
function calc(event){if(!f)return;const complete=()=>{if(event?.isTrusted&&['input','change','submit'].includes(event.type))window.dispatchEvent(new Event('ir:calculator-complete'))};if(![...f.querySelectorAll('input')].every(x=>x.value!==''&&x.validity.valid&&(x.type==='time'||Number.isFinite(Number(x.value))))){reset('Enter valid values within stated limits.');return}const mode=f.dataset.mode;set('status','Estimate using the stated inputs; verify operator terms.');
if(mode==='nol'){const v=fare[$('card').value][n('tier')];cash('total',v);cash('daily',v*n('trips'));cash('period',v*n('trips')*n('days'));complete();return}
if(mode==='pass'){const c=$('card').value,t=n('tier'),p=passes[n('validity')][t]*(c==='gold'?2:c==='concession'?.5:1),a=fare[c][t],s=a*n('trips');cash('total',p);cash('single',s);cash('difference',s-p);set('break',Math.ceil(p/a)+' journeys');complete();return}
if(mode==='salik'){const [h,m]=$('clock').value.split(':').map(Number),time=h*60+m,ram=$('season').value==='ramadan',day=$('day').value,free=ram?time>=120&&time<420:time>=60&&time<360,peak=ram?time>=540&&time<1020:(time>=360&&time<600)||(time>=960&&time<1200),b=day==='special'?n('override'):free?0:day==='sunday'?4:peak?6:4,v=b*n('vat');cash('total',v);cash('base',b);cash('daily',v*n('count'));cash('period',v*n('count')*n('days'));set('status',ram?'Historical Ramadan 2026 timing model; select historical tax basis for actual 2026 Ramadan.':'Normal schedule; exceptions, pairs and special events require verification.');complete();return}
if(mode==='darb'){const a=4*n('peak'),b=4*n('new');cash('total',(a+b)*n('days'));cash('daily',a+b);cash('oldcost',a*n('days'));cash('newcost',b*n('days'));complete();return}
if(mode==='taxi'||mode==='adtaxi'){const ad=mode==='adtaxi',t=$('type').value,base=ad?(t==='day'?5:t==='night'?5.5:20):Number(t),r=ad?1.82:n('rate'),w=ad?.5:n('waitrate'),minimum=ad?(t==='airport'?0:12):n('minimum'),meter=Math.max(minimum,base+n('km')*r+n('wait')*w),extra=n('extra')+(ad?n('book'):0);cash('total',meter+extra);cash('meter',meter);cash('extras',extra);cash('person',(meter+extra)/n('people'));complete();return}
if(mode==='adbus'){const v=Math.min(5,2+.05*n('km'));cash('total',v);cash('daily',v*n('trips'));cash('period',v*n('trips')*n('days'));complete();return}
if(mode==='intercity'){cash('total',n('fare')*n('people')*n('legs'));cash('person',n('fare')*n('legs'));complete();return}
if(mode==='trip'){const fuel=n('km')/n('eff')*n('fuel'),d=fuel+n('toll')+n('parking'),k=n('trips')*n('days'),transit=n('fare')*k;cash('total',d*k);cash('driveday',d*n('trips'));cash('transit',transit);cash('difference',d*k-transit);cash('fuelcost',fuel*k);complete()}}
if(f){f.addEventListener('submit',e=>{e.preventDefault();calc(e)});f.addEventListener('input',calc);f.addEventListener('change',calc);calc()}
// Optional dated UAE fuel reference. Manual inputs remain editable.
const fuelGrade=document.querySelector('[data-fuel-grade]'),fuelInput=document.getElementById('fuel');
if(fuelGrade&&fuelInput){
  const dubaiMonth=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Dubai',year:'numeric',month:'2-digit'}).formatToParts(new Date());
  const part=type=>dubaiMonth.find(p=>p.type===type)?.value;
  if(part('year')!=='2027'||part('month')!=='01'){
    fuelGrade.value='custom';fuelInput.value='';
    const refLabel=fuelGrade.closest('label');
    if(refLabel)refLabel.append(' · reference is for January 2027; enter a current price');
    calc();
  }
  fuelGrade.addEventListener('change',()=>{
    const rate=fuelGrade.selectedOptions[0]?.dataset.rate;
    if(rate){fuelInput.value=rate;fuelInput.dispatchEvent(new Event('input',{bubbles:true}));}
    else fuelInput.focus();
  });
  fuelInput.addEventListener('input',()=>{
    const rate=fuelGrade.selectedOptions[0]?.dataset.rate;
    if(!rate||Number(rate)!==Number(fuelInput.value))fuelGrade.value='custom';
  });
}
