import {DAILY_CURRENCY_URL, validateDailyCurrency, validateHtmlSnapshot, dailyConversion} from './daily-currency-core.v1.mjs';

const $ = id => document.getElementById(id);
const names = new Intl.DisplayNames(['en'], {type:'currency'});
const format = (value, min, max = min) => new Intl.NumberFormat('en-AE', {
  minimumFractionDigits:min, maximumFractionDigits:max
}).format(value);
const rate = value => format(value, 0, value < .001 ? 10 : 6);
const gst = value => new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Dubai'}).format(new Date(value)) + ' GST';
const key = 'ionicride-all-currencies-v1';
const url = new URL(location.href);
const asCode = (v, fallback) => /^[A-Z]{3}$/.test(v || '') ? v : fallback;
let from = asCode(url.searchParams.get('from'),'AED'), to = asCode(url.searchParams.get('to'),'PKR');
let active, saved, snapshot, busy = false, lastAttempt = 0;
try { snapshot = validateHtmlSnapshot(JSON.parse($('ir-snapshot')?.textContent || '{}')); } catch {}
function calculate() {
  const input = $('amount');
  const amount = input.value !== '' && input.validity.valid ? Number(input.value) : NaN;
  const result = from === to && Number.isFinite(amount) ? {total: amount, rate: 1} : dailyConversion(amount,from,to,active?.rates);
  $('conversion-label').textContent = Number.isFinite(amount) ? `${format(amount,0,2)} ${from} equals` : 'Enter a valid amount';
  $('conversion-total').textContent = result ? `${format(result.total,2,result.total && result.total < 0.01 ? 8 : 2)} ${to}` : '—';
  $('conversion-rate').textContent = result ? `1 ${from} = ${rate(result.rate)} ${to}` : 'Rate unavailable for this pair';
  $('inverse-rate').textContent = result && from !== to ? `1 ${to} = ${rate(1/result.rate)} ${from}` : '';
  if (active?.fallback) {
    const dates = [...new Set([from,to])].filter(code=>code !== 'AED' && active.dates[code]).map(code=>`${code}: ${active.dates[code]}`);
    $('conversion-date').textContent = result && from !== to ? `Reference observations: ${dates.join(' · ')}` : '';
  }
}
function updateChoices() {
  for (const [id,wanted] of [['from',from],['to',to]]) {
    const select = $(id);
    const codes = [...new Set([...Object.keys(active?.rates ?? {AED:1}),from,to])].sort();
    select.replaceChildren(...codes.map(code=>{
      const option = document.createElement('option');
      option.value=code;
      option.textContent=`${code} — ${names.of(code) || code}${!active?.rates[code] && code !== 'AED' ? ' (rate unavailable)' : ''}`;
      return option;
    }));
    select.value = wanted;
    select.disabled = false;
  }
  $('swap-currencies').disabled = false;
}
function render(data, label) {
  active = data;
  updateChoices();
  $('currency-count').textContent = data ? Object.keys(data.rates).length + ' available' : 'Worldwide';
  $('currency-status').textContent = label;
  $('conversion-date').textContent = data?.updated ? `Provider updated: ${gst(data.updated)}` : '';
  $('next-update').textContent = data?.next ? `${data.stale ? 'Update was due' : 'Next update expected'}: ${gst(data.next)}` : '';
  calculate();
}
function getSaved() {
  try { return validateDailyCurrency(JSON.parse(localStorage.getItem(key)||'null')); } catch { return null; }
}
function fallback(message) {
  const local = getSaved();
  if (local) render(local, (local.stale ? 'Older saved daily rates' : 'Saved daily rates') + message);
  else if (snapshot) render(snapshot, 'Limited fallback: dated Frankfurter rates from this page. Some currencies are unavailable.');
  else render(null,'The daily feed is unavailable and no recent saved rates were found. No estimated rate has been substituted.');
}
async function refresh(force = false) {
  const now=Date.now();
  if (busy || (!force && active && !active.fallback && now < active.next) || (lastAttempt && now-lastAttempt < 3600000)) return;
  busy=true; lastAttempt=now; $('refresh-currency').disabled=true;
  try {
    const r=await fetch(DAILY_CURRENCY_URL,{signal:AbortSignal.timeout(12000),headers:{Accept:'application/json'},credentials:'omit'});
    if (!r.ok) throw new Error('Daily feed unavailable');
    saved=await r.json();
    const data=validateDailyCurrency(saved);
    render(data,data.stale ? 'Daily provider update is overdue; showing its last dated rates.' : 'Latest available daily rates');
    try { localStorage.setItem(key,JSON.stringify(saved)); } catch {}
  } catch { fallback(' · refresh unavailable'); }
  finally { busy=false; $('refresh-currency').disabled=false; }
}
function selections() {
  updateChoices(); calculate();
}
$('all-currency-form').addEventListener('submit',e=>e.preventDefault());
$('amount').addEventListener('input',calculate);
$('from').addEventListener('change',e=>{from=e.target.value; selections();});
$('to').addEventListener('change',e=>{to=e.target.value; selections();});
$('swap-currencies').addEventListener('click',()=>{[from,to]=[to,from]; selections();});
document.querySelectorAll('[data-amount-preset]').forEach(b=>b.addEventListener('click',()=>{$('amount').value=b.dataset.amountPreset; calculate();}));
$('refresh-currency').addEventListener('click',()=>refresh(true));
fallback('');
await refresh();
setInterval(refresh,60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
