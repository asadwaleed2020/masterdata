export function payout(budget,rate,fee,deduction) {
  if (![budget,rate,fee,deduction].every(Number.isFinite)||budget<=0||rate<=0||fee<0||deduction<0||fee>=budget)return null;
  const net=(budget-fee)*rate-deduction;
  return net<0||!Number.isFinite(net)?null:Math.round((net+Number.EPSILON)*100)/100;
}
const demo={
  PKR:[[74.75,0,0],[75.3,4,0],[75.6,12,0],[75.2,4,50]],
  INR:[[24.95,0,0],[25.14,4,0],[25.33,12,0],[25.2,4,30]],
  PHP:[[17.19,0,0],[17.36,4,0],[17.55,12,0],[17.42,4,25]]
};
const providers=[
  ['Al Ansari Exchange','https://alansariexchange.com/service/remittances/'],
  ['LuLu Money','https://luluexchange.com/currency-converter/'],
  ['Al Fardan Exchange','https://alfardanexchange.com/todays-exchange-rates'],
  ['GCC Exchange','https://ae.gccexchange.com/webtt/faqs'],
  ['du Pay','https://dupay.ae/en'],
  ['etisalat money (e& money)','https://www.eandmoney.com/en/send-abroad.html'],
  ['Taptap Send','https://www.taptapsend.com/en/send-money-to/pakistan']
];
// Observed on official web pages on 8 December 2026. No contract or payout quote implied.
const flags={PKR:'pk',INR:'in',PHP:'ph',BDT:'bd',NPR:'np',LKR:'lk',EGP:'eg',USD:'us',EUR:'eu',GBP:'gb',SAR:'sa',CAD:'ca'};
const board=[
  {badge:'AA',tone:'ansari',rate:{PKR:75.188,INR:25.1256,PHP:17.452,BDT:33.8983,NPR:40.1606,LKR:90.9091,USD:.2717,EUR:.2475,GBP:.207,SAR:1.0101},type:'Indicative bank transfer',source:'https://alansariexchange.com/'},
  {badge:'LU',tone:'lulu',rate:{PKR:75.62,INR:25.22,PHP:17.42,BDT:33.70,NPR:40.27,LKR:90.56,EGP:14.60,USD:.27,EUR:.25,GBP:.21,SAR:1.02,CAD:.36},type:'Published reference rate',source:'https://luluexchange.com/services/money-transfer/'},
  {badge:'AF',tone:'fardan',logo:'al-fardan.webp',rate:{},type:'Check the transfer calculator',source:'https://alfardanexchange.com/todays-exchange-rates'},
  {badge:'GCC',tone:'gcc',logo:'gcc.svg',rate:{PKR:75.2395,INR:25.1408,PHP:17.441,BDT:33.9449,NPR:40.2412,LKR:90.6059,EGP:14.7,USD:.2722,EUR:.2495,GBP:.2082,SAR:1.0132},type:'Indicative exchange table',source:'https://gccexchange.com/uae-currency-exchange-rates'},
  {badge:'DP',tone:'app',rate:{},type:'Get a quote in the app',source:providers[4][1],app:true},
  {badge:'EM',tone:'app',rate:{INR:25.2204,PKR:75.8612,PHP:17.5,BDT:34.0032,EGP:14.7318},fee:{INR:15.75,PKR:15.75,PHP:15.75,BDT:15.75,EGP:15.75},type:'Web estimate · bank deposit',source:providers[5][1],app:true},
  {badge:'TS',tone:'app',rate:{PKR:75.850,INR:25.250,PHP:17.200,BDT:34.000,NPR:40.000,LKR:90.000,EGP:14.670,EUR:.249,GBP:.209,SAR:1.017},fee:{PKR:0,INR:5},type:'Web estimate · payout method not shown',source:providers[6][1],app:true}
];
const num=new Intl.NumberFormat('en-AE',{minimumFractionDigits:2,maximumFractionDigits:2});
const q=document.getElementById('exchange-house-preview');
if(q){
 const $=id=>document.getElementById('rx-'+id);
 const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const budget=$('budget'),country=$('country'),list=$('rows'),summary=$('summary'),sampleBtn=$('sample'),manualBtn=$('manual');
 const working=new Map();
 let manual=true,entries=[];
 const key=()=>country.value+':'+Number(budget.value);
 const total=()=>budget.value.trim()&&budget.validity.valid?Number(budget.value):NaN;
 const money=n=>num.format(n)+' '+country.value;
 function calc(){
   const ranked=[];
   entries.forEach(row=>{
     const vals=manual?row.fields.map(f=>f.value.trim()&&f.validity.valid?Number(f.value):NaN):row.values;
     const net=payout(total(),...vals);
     row.node.dataset.top='false';
     row.output.textContent=net===null?'—':money(net);
     if(net!==null)ranked.push({row,net});
   });
   ranked.sort((a,b)=>b.net-a.net);
   if(!Number.isFinite(total())){summary.textContent='Enter a valid AED budget to compare.';return;}
   if(ranked.length<2){summary.textContent='Enter two or more complete quotes to compare. Enter 0 if the provider confirms there is no fee or deduction.';return;}
   const highest=ranked[0].net;
   const first=ranked.filter(x=>x.net===highest);
   first.forEach(x=>{x.row.node.dataset.top='true'});
   const prefix=manual?'Among your entered quotes: ':'Sample result: ';
   summary.textContent=prefix+(first.length>1?first.map(x=>x.row.name).join(' and ')+' tie at '+money(highest)+'.':
     first[0].row.name+' delivers the most: '+money(highest)+', '+money(highest-ranked[1].net)+' more than the next quote.');
 }
 const toRate=new Intl.NumberFormat('en-AE',{minimumFractionDigits:2,maximumFractionDigits:5});
 let reference;
 function showBenchmark(){
   const code=country.value, note=$('reference');
   const r=reference?.[code];
   note.textContent=r?'Frankfurter reference: '+toRate.format(r.rate)+' '+code+' per AED · '+r.date+' · not a provider quote':reference?'Frankfurter reference unavailable for '+code+'.':'Loading separate Frankfurter reference…';
 }
 async function loadBenchmark(){
   try{
     const r=await fetch('https://api.frankfurter.dev/v2/rates?base=AED&quotes='+Object.keys(flags).join(','),{signal:AbortSignal.timeout(8000)});
     if(!r.ok)throw Error();
     const rows=await r.json();
     reference=Object.fromEntries(rows.filter(x=>x.base==='AED'&&Object.hasOwn(flags,x.quote)&&Number.isFinite(x.rate)&&x.rate>0&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)).map(x=>[x.quote,x]));
   }catch{reference={};}
   showBenchmark();
 }
 function drawFlags(){
   $('flags').replaceChildren(...Array.from(country.options,o=>{
     const click=el('button',undefined,'rx-flag-pick');click.type='button';
     click.setAttribute('aria-pressed',String(o.value===country.value));click.setAttribute('aria-label',o.textContent.trim());
     const img=el('img');img.src='/assets/uae-tools/remit-flags/'+flags[o.value]+'.svg';img.alt='';img.width=22;img.height=16;
     click.append(img,el('span',o.value));
     click.addEventListener('click',()=>{country.value=o.value;country.dispatchEvent(new Event('change'));$('flags').querySelector('[aria-pressed="true"]')?.focus();});
     return click;
   }));
 }
 function drawBoard(){
   const code=country.value;
   $('board-currency').textContent=code+' per AED';drawFlags();showBenchmark();
   $('board-rows').replaceChildren(...board.map((r,i)=>{
     const tr=el('tr'),name=el('th'),rate=el('td'),type=el('td',undefined,'rx-ratetype'),source=el('td');
     name.scope='row';
     const mark=el('span',r.badge,'rx-brand rx-brand-'+r.tone);mark.setAttribute('aria-hidden','true');
     const group=el('span',undefined,'rx-name');
     if(r.logo){
       const img=el('img');img.className='rx-official-mark rx-mark-'+r.tone;img.src='/assets/uae-tools/exchange-marks/'+r.logo;img.alt='';
       img.addEventListener('error',()=>img.replaceWith(mark),{once:true});group.append(img);
     }else{group.append(mark);}
     const identity=el('span');identity.append(el('strong',providers[i][0]),el('small',r.app?'Transfer app':'Exchange house','rx-kind'));group.append(identity);name.append(group);
     const value=r.rate[code],fee=r.fee?.[code];
     type.textContent=Number.isFinite(value)||!r.app?r.type:'No public rate verified';
     if(Number.isFinite(fee))type.append(el('small','AED '+num.format(fee)+' fee at AED 1,000','rx-kind'));
     rate.append(el('strong',Number.isFinite(value)?toRate.format(value):(r.app?'Check in app':'Not verified'),Number.isFinite(value)?'rx-rate':'rx-missing'));
     const link=el('a',r.app&&!Number.isFinite(value)?'Provider site ↗':'Check source ↗','rx-source-link');link.href=r.source;link.target='_blank';link.rel='noopener noreferrer';link.setAttribute('aria-label','Check '+providers[i][0]+' rate source (opens in a new tab)');source.append(link);
     tr.append(name,rate,type,source);return tr;
   }));
 }
 function draw(){
   const code=country.value;
   const context=key();
   const saved=working.get(context)??Array.from(providers,()=>[]);
   const labels=['Quoted '+code+' per AED','Sending fee incl. tax (AED)','Receiving deductions ('+code+')'];
   const display=[code+' per AED','Sending fee (AED)','Receiving deductions'];
   if(!demo[code])manual=true;
   sampleBtn.disabled=!demo[code];
   sampleBtn.title=demo[code]?'':'Samples are for PKR, INR and PHP. Enter real quotes for other currencies.';
   entries=[];
   for(let i=0;i<(manual?providers.length:demo[code].length);i++){
     const name=manual?providers[i][0]:'Sample '+String.fromCharCode(65+i);
     const node=el('li',undefined,'rx-row'),head=el('div',undefined,'rx-head'),data=el('div',undefined,'rx-data');
     head.append(el('h3',name));node.append(head,data);
     const entry={name,node,fields:[],values:demo[code]?.[i]};
     if(manual){
       const a=el('a','Official provider page ↗');a.href=board[i].source;a.target='_blank';a.rel='noopener noreferrer';head.append(a);
       labels.forEach((value,j)=>{
         const label=el('label',value),f=el('input');
         f.type='number';f.min=j===0?'0.000001':'0';f.max='1000000000';f.step=j===0?'any':'0.01';f.inputMode='decimal';
         f.setAttribute('aria-label',name+', '+value);f.value=saved[i][j]??'';
         f.addEventListener('input',()=>{saved[i][j]=f.value;working.set(context,saved);calc();});
         entry.fields.push(f);label.append(f);data.append(label);
       });
     }else{
       display.forEach((title,j)=>{
         const div=el('div'),v=entry.values[j];
         div.append(el('span',title),el('strong',j===0?String(v):j===1?'AED '+num.format(v):money(v)));data.append(div);
       });
     }
     const pay=el('div',undefined,'rx-amount');entry.output=el('strong','—');pay.append(el('span','Recipient gets'),entry.output);data.append(pay);entries.push(entry);
   }
   list.replaceChildren(...entries.map(x=>x.node));
   sampleBtn.setAttribute('aria-pressed',String(!manual));manualBtn.setAttribute('aria-pressed',String(manual));
   $('disclosure').textContent=manual?'No automatic quotes. Open the official provider pages, obtain quotes for this exact budget and destination, then enter the numbers here. Entries stay in this tab.':'Demo only. These fictional quotes do not belong to any provider.';
   calc();
 }
 sampleBtn.addEventListener('click',()=>{manual=false;draw();});
 manualBtn.addEventListener('click',()=>{manual=true;draw();});
 country.addEventListener('change',()=>{drawBoard();draw();});
 budget.addEventListener('input',()=>{if(manual)draw();else calc();});
 drawBoard();draw();loadBenchmark();
}
