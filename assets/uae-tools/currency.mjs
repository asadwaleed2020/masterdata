import { DAILY_CURRENCY_URL, validateDailyCurrency, dailyConversion } from './currency-core.mjs';

const $ = id => document.getElementById(id);
const names = new Intl.DisplayNames(['en'], { type: 'currency' });
const number = (value, digits = 2) => new Intl.NumberFormat('en-AE', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
const precise = value => number(value, value < .01 ? 8 : value < 1 ? 6 : 4);
const date = timestamp => new Intl.DateTimeFormat('en-GB', {day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Dubai'}).format(new Date(timestamp)) + ' GST (UTC+4)';
const currencyName = code => { try { return names.of(code) || code; } catch { return code; } };
const key = 'ionicride-all-currencies-v1';
let data = null, raw = null, codes = [], busy = false, attempted = 0;
const requested = new URL(location.href).searchParams;
let selectedFrom = requested.get('from') || 'AED', selectedTo = requested.get('to') || 'USD';
function calculate() {
  const input = $('amount');
  const amount = input.value !== '' && input.validity.valid ? Number(input.value) : NaN;
  const from = $('currency-from').value, to = $('currency-to').value;
  const result = dailyConversion(amount, from, to, data?.rates);
  $('conversion-label').textContent = Number.isFinite(amount) ? `${number(amount)} ${from} equals` : 'Enter a valid amount';
  $('conversion-total').textContent = result ? `${number(result.total)} ${to}` : '—';
  $('conversion-rate').textContent = result ? `1 ${from} = ${precise(result.rate)} ${to}` : 'Daily rate unavailable';
  $('inverse-rate').textContent = result ? `1 ${to} = ${precise(1 / result.rate)} ${from}` : '';
}
function table() {
  const search = $('currency-search').value.trim().toLocaleLowerCase('en');
  const from = $('currency-from').value;
  $('table-base').textContent = from;
  const rows = document.createDocumentFragment();
  let matches = 0;
  for (const code of codes.filter(code => `${code} ${currencyName(code)}`.toLocaleLowerCase('en').includes(search))) {
    const rate = data.rates[code] / data.rates[from];
    const row = document.createElement('tr');
    for (const value of [`${code} — ${currencyName(code)}`, precise(rate), precise(1 / rate)]) {
      const cell = document.createElement('td'); cell.textContent = value; row.append(cell);
    }
    rows.append(row); matches++;
  }
  $('currency-table').replaceChildren(rows);
  $('table-status').textContent = matches ? `${matches} currencies · rates per 1 ${from} · updated ${date(data.updated)}` : 'No currency matches your search.';
}
function selections() {
  if (!data) return;
  const from = $('currency-from').value, to = $('currency-to').value;
  const url = new URL(location.href); url.searchParams.set('from', from); url.searchParams.set('to', to);
  history.replaceState(null, '', url.pathname + url.search + url.hash);
  calculate(); table();
}
function render(value, label) {
  const previousFrom = data ? $('currency-from').value : selectedFrom;
  const previousTo = data ? $('currency-to').value : selectedTo;
  data = value;
  codes = Object.keys(data.rates).sort();
  for (const id of ['currency-from', 'currency-to']) {
    const select = $(id); select.replaceChildren();
    for (const code of codes) { const option = document.createElement('option'); option.value = code; option.textContent = `${code} — ${currencyName(code)}`; select.append(option); }
    select.disabled = false;
  }
  $('currency-from').value = codes.includes(previousFrom) ? previousFrom : 'AED';
  $('currency-to').value = codes.includes(previousTo) ? previousTo : 'USD';
  $('currency-count').textContent = codes.length;
  $('conversion-date').textContent = `Rate updated: ${date(data.updated)}`;
  $('next-update').textContent = `${data.stale ? 'Next update was expected' : 'Next provider update expected'}: ${date(data.next)}`;
  $('currency-status').textContent = `${data.stale ? 'Older saved rate — update unavailable' : label} · daily reference data`;
  $('currency-status').classList.toggle('is-stale', data.stale);
  $('swap-currencies').disabled = false;
  selections();
}
async function refresh(force = false) {
  if (busy) return;
  if (!force && data && Date.now() < data.next) return;
  // The source changes once a day; avoid bursts from repeated clicks or focus events.
  if (Date.now() - attempted < 60000) return;
  busy = true; attempted = Date.now(); $('refresh-currency').disabled = true;
  $('currency-status').textContent = 'Checking the latest daily exchange rates…';
  try {
    const response = await fetch(DAILY_CURRENCY_URL, {signal:AbortSignal.timeout(12000),headers:{Accept:'application/json'},credentials:'omit'});
    if (!response.ok) throw new Error('Feed unavailable');
    const latest = await response.json(), value = validateDailyCurrency(latest);
    raw = latest;
    render(value, 'Latest available daily feed');
    try { localStorage.setItem(key, JSON.stringify(latest)); } catch {}
  } catch {
    try {
      const saved = raw || JSON.parse(localStorage.getItem(key) || 'null');
      render(validateDailyCurrency(saved), 'Saved daily feed — refresh unavailable');
    } catch {
      data = null;
      $('conversion-total').textContent = '—'; $('conversion-rate').textContent = 'Daily rate unavailable'; $('inverse-rate').textContent = '';
      $('conversion-date').textContent = ''; $('next-update').textContent = '';
      $('currency-status').textContent = 'The daily feed is unavailable. Try again shortly; no example rate is substituted.';
      $('currency-table').replaceChildren(); $('table-status').textContent = 'Rates unavailable.';
      $('currency-count').textContent = 'Supported';
    }
  } finally { busy = false; $('refresh-currency').disabled = false; }
}
$('all-currency-form').addEventListener('submit', event => event.preventDefault());
$('amount').addEventListener('input', calculate);
for (const id of ['currency-from', 'currency-to']) $(id).addEventListener('change', selections);
$('currency-search').addEventListener('input', () => { if (data) table(); });
$('swap-currencies').addEventListener('click', () => {
  const from = $('currency-from').value; $('currency-from').value = $('currency-to').value; $('currency-to').value = from; selections();
});
document.querySelectorAll('[data-amount-preset]').forEach(button => button.addEventListener('click', () => {$('amount').value=button.dataset.amountPreset;calculate();}));
$('refresh-currency').addEventListener('click', () => refresh(true));
try { raw = JSON.parse(localStorage.getItem(key) || 'null'); render(validateDailyCurrency(raw), 'Saved daily feed'); } catch { raw = null; }
await refresh();
setInterval(() => refresh(), 60000);
document.addEventListener('visibilitychange', () => {if (!document.hidden) refresh();});
