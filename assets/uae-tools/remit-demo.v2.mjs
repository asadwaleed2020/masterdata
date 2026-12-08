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
  ['GCC Exchange','https://ae.gccexchange.com/webtt/faqs']
];
// Public calculator observations, 8 December 2026, UAE. These are not all-in quotes.
const board=[
  {badge:'AA',tone:'ansari',rate:{PKR:75.188,INR:25.1256,PHP:17.452},type:'Indicative bank transfer',source:'https://alansariexchange.com/'},
  {badge:'LU',tone:'lulu',rate:{PKR:75.62,INR:25.22,PHP:17.42},type:'Published reference rate',source:'https://luluexchange.com/services/money-transfer/'},
  {badge:'AF',tone:'fardan',rate:{},type:'Check the transfer calculator',source:'https://alfardanexchange.com/todays-exchange-rates'},
  {badge:'GCC',tone:'gcc',rate:{},type:'Check the online quote',source:'https://ae.gccexchange.com/'}
];
const num=new Intl.NumberFormat('en-AE',{minimumFractionDigits:2,maximumFractionDigits:2});
const q=document.getElementById('exchange-house-preview');
if(q){
 const $=id=>document.getElementById('rx-'+id);
 const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const budget=$('budget'),country=$('country'),list=$('rows'),summary=$('summary'),sampleBtn=$('sample'),manualBtn=$('manual');
 const working=new Map();
 let manual=false,entries=[];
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
 const toRate=new Intl.NumberFormat('en-AE',{minimumFractionDigits:2,maximumFractionDigits:4});
 function drawBoard(){
   const code=country.value;
   $('board-currency').textContent=code+' per AED';
   $('board-rows').replaceChildren(...board.map((r,i)=>{
     const tr=el('tr'),name=el('th'),rate=el('td'),type=el('td',r.type,'rx-ratetype'),source=el('td');
     name.scope='row';
     const mark=el('span',r.badge,'rx-brand rx-brand-'+r.tone);mark.setAttribute('aria-hidden','true');
     const group=el('span',undefined,'rx-name');group.append(mark,el('strong',providers[i][0]));name.append(group);
     const value=r.rate[code];
     rate.append(el('strong',Number.isFinite(value)?toRate.format(value):'Not verified',Number.isFinite(value)?'rx-rate':'rx-missing'));
     const link=el('a','Check source ↗','rx-source-link');link.href=r.source;link.target='_blank';link.rel='noopener noreferrer';link.setAttribute('aria-label','Check '+providers[i][0]+' rate source (opens in a new tab)');source.append(link);
     tr.append(name,rate,type,source);return tr;
   }));
 }
 function draw(){
   const code=country.value;
   const context=key();
   const saved=working.get(context)??[[],[],[],[]];
   const labels=['Quoted '+code+' per AED','Sending fee incl. tax (AED)','Receiving deductions ('+code+')'];
   const display=[code+' per AED','Sending fee (AED)','Receiving deductions'];
   entries=[];
   for(let i=0;i<4;i++){
     const name=manual?providers[i][0]:'Sample '+String.fromCharCode(65+i);
     const node=el('li',undefined,'rx-row'),head=el('div',undefined,'rx-head'),data=el('div',undefined,'rx-data');
     head.append(el('h3',name));node.append(head,data);
     const entry={name,node,fields:[],values:demo[code][i]};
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
   $('disclosure').textContent=manual?'No automatic quotes. Open the official provider pages, obtain quotes for this exact budget and destination, then enter the numbers here. Entries stay in this tab.':'Demo only. These fictional quotes do not belong to any exchange house.';
   calc();
 }
 sampleBtn.addEventListener('click',()=>{manual=false;draw();});
 manualBtn.addEventListener('click',()=>{manual=true;draw();});
 country.addEventListener('change',()=>{drawBoard();draw();});
 budget.addEventListener('input',()=>{if(manual)draw();else calc();});
 drawBoard();draw();
}
