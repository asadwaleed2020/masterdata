import { validateRates, convertAmount, transferQuote, parkingEstimate, distanceKm, filterChargers, AIR_SCALE } from './core.mjs';

const $ = id => document.getElementById(id);
const format = (value, digits = 2) => new Intl.NumberFormat('en-AE', {
  minimumFractionDigits: digits, maximumFractionDigits: digits
}).format(value);
const rateFormat = value => format(value, value < 1 ? 6 : 4);
const localDate = value => {
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) ? new Intl.DateTimeFormat('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dubai'
  }).format(parsed) : 'Not supplied';
};
const localTime = value => new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Dubai'
}).format(new Date(value));
const inputNumber = id => {
  const input = $(id);
  return input && input.value !== '' && input.validity.valid ? Number(input.value) : NaN;
};
async function getJson(url, timeout = 10000) {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeout), headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error('Data unavailable');
  return response.json();
}
function node(tag, className, content) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (content !== undefined) element.textContent = content;
  return element;
}

async function currencyTool() {
  const quote = document.body.dataset.currency;
  let current = null, chartRequest = 0, period = 30;
  function calculate() {
    const amount = inputNumber('amount');
    const reverse = $('direction').value === 'reverse';
    const total = current ? convertAmount(amount, current.rate, reverse) : null;
    $('conversion-label').textContent = Number.isFinite(amount) ? `${format(amount)} ${reverse ? quote : 'AED'} equals` : 'Enter a valid amount';
    $('conversion-total').textContent = total === null ? '—' : `${format(total)} ${reverse ? 'AED' : quote}`;
    $('conversion-rate').textContent = current ? `1 ${reverse ? quote : 'AED'} = ${rateFormat(reverse ? 1 / current.rate : current.rate)} ${reverse ? 'AED' : quote}` : 'Reference rate unavailable';
    $('conversion-date').textContent = current ? `Reference observation: ${localDate(current.date)}` : '';
  }
  function render(row, sourceLabel) {
    current = row;
    for (const element of document.querySelectorAll('[data-convert-amount]')) {
      const inverse = element.dataset.inverse === 'true';
      const amount = Number(element.dataset.convertAmount);
      element.textContent = amount === 1 ? rateFormat(inverse ? 1 / row.rate : row.rate)
        : format(convertAmount(amount, row.rate, inverse));
    }
    for (const element of document.querySelectorAll('[data-rate-date]')) element.textContent = localDate(row.date);
    $('currency-status').textContent = `${sourceLabel} · observation ${localDate(row.date)}`;
    calculate();
  }
  async function refresh() {
    $('refresh-currency').disabled = true;
    $('currency-status').textContent = 'Checking latest available reference data…';
    const key = 'ionicride-reference-rates-v2';
    try {
      let data;
      try { data = await getJson('/api/uae-tools/currency'); }
      catch { data = { rates: await getJson('https://api.frankfurter.dev/v2/rates?base=AED&quotes=PKR,INR,PHP') }; }
      const rows = validateRates(data.rates);
      const row = rows.find(value => value.quote === quote);
      if (!row) throw new Error('Pair unavailable');
      render(row, 'Latest available reference');
      try { localStorage.setItem(key, JSON.stringify({ rates: rows, saved: Date.now() })); } catch {}
    } catch {
      let row = null;
      try {
        const cached = JSON.parse(localStorage.getItem(key) || 'null');
        row = validateRates(cached?.rates).find(value => value.quote === quote);
      } catch {}
      if (row) render(row, 'Cached reference');
      else {
        try {
          const snapshot = await getJson('/assets/uae-tools/data/currency-snapshot.json');
          row = validateRates(snapshot.rates).find(value => value.quote === quote);
          if (!row) throw new Error('No snapshot');
          render(row, 'Saved reference snapshot');
        } catch {
          current = null;
          document.querySelectorAll('[data-convert-amount]').forEach(element => element.textContent = '—');
          $('currency-status').textContent = 'Reference data unavailable. Refresh later or enter an actual provider quote below.';
          calculate();
        }
      }
    } finally { $('refresh-currency').disabled = false; }
  }
  function updateQuote() {
    const result = transferQuote(inputNumber('quote-budget'), inputNumber('quote-rate'), inputNumber('quote-fee'), inputNumber('quote-receive'));
    $('quote-total').textContent = result ? `${format(result.received)} ${quote}` : 'Enter your provider’s quote';
    $('quote-effective').textContent = result ? `Effective rate after entered fees: ${rateFormat(result.effectiveRate)} ${quote} per AED` : 'Use the actual rate and fees from your provider. No quote is assumed.';
  }
  async function history() {
    const sequence = ++chartRequest;
    $('history-status').textContent = 'Loading reference-rate observations…';
    $('history-chart').replaceChildren();
    $('history-metrics').hidden = true;
    document.querySelectorAll('[data-period]').forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.period) === period)));
    const end = new Date().toISOString().slice(0, 10);
    const start = new Date(Date.now() - period * 86400000).toISOString().slice(0, 10);
    try {
      let raw;
      try { raw = (await getJson(`/api/uae-tools/currency?quote=${quote}&days=${period}`)).rates; }
      catch { raw = await getJson(`https://api.frankfurter.dev/v2/rates?base=AED&quotes=${quote}&from=${start}&to=${end}`); }
      if (sequence !== chartRequest) return;
      const points = (Array.isArray(raw) ? raw : []).filter(row => row.base === 'AED' && row.quote === quote
        && typeof row.rate === 'number' && Number.isFinite(row.rate) && row.rate > 0
        && /^\d{4}-\d{2}-\d{2}$/.test(row.date || '') && row.date >= start && row.date <= end)
        .sort((a, b) => a.date.localeCompare(b.date));
      if (points.length < 2) throw new Error('Not enough observations');
      const values = points.map(point => point.rate);
      const low = Math.min(...values), high = Math.max(...values), pad = Math.max((high - low) * .15, high * .0002);
      const first = points[0], last = points.at(-1), firstTime = Date.parse(first.date), lastTime = Date.parse(last.date);
      const X = point => 76 + (Date.parse(point.date) - firstTime) / Math.max(1, lastTime - firstTime) * 510;
      const Y = value => 22 + (high + pad - value) / (high - low + 2 * pad) * 160;
      const svg = $('history-chart'), ns = 'http://www.w3.org/2000/svg';
      const draw = (tag, attrs, text) => {
        const element = document.createElementNS(ns, tag);
        Object.entries(attrs).forEach(([key, value]) => element.setAttribute(key, value));
        if (text !== undefined) element.textContent = text;
        svg.append(element);
      };
      for (let i = 0; i < 4; i++) {
        const value = low + (high - low) * i / 3, y = Y(value);
        draw('line', { x1: 76, x2: 586, y1: y, y2: y, stroke: '#dce5de', 'stroke-dasharray': '4 4' });
        draw('text', { x: 0, y: y + 4 }, rateFormat(value));
      }
      const path = points.map((point, i) => `${i ? 'L' : 'M'}${X(point).toFixed(2)} ${Y(point.rate).toFixed(2)}`).join(' ');
      draw('path', { d: `${path} L586 194 L76 194 Z`, fill: '#e9f1eb' });
      draw('path', { d: path, fill: 'none', stroke: '#d94330', 'stroke-width': 3, 'stroke-linejoin': 'round' });
      draw('circle', { cx: X(last), cy: Y(last.rate), r: 4, fill: '#d94330' });
      draw('text', { x: 76, y: 224 }, localDate(first.date));
      draw('text', { x: 586, y: 224, 'text-anchor': 'end' }, localDate(last.date));
      svg.setAttribute('aria-label', `${quote} per AED, from ${first.date} to ${last.date}. Low ${rateFormat(low)}, high ${rateFormat(high)}.`);
      $('history-low').textContent = rateFormat(low); $('history-high').textContent = rateFormat(high);
      $('history-change').textContent = `${((last.rate / first.rate - 1) * 100).toFixed(2)}%`;
      $('history-metrics').hidden = false;
      $('history-status').textContent = `${points.length} daily reference observations · last ${localDate(last.date)}. Lines connect available dates.`;
    } catch {
      if (sequence === chartRequest) $('history-status').textContent = 'History is temporarily unavailable. The converter can still use an available recent reference rate.';
    }
  }
  $('currency-form').addEventListener('submit', event => event.preventDefault());
  $('currency-form').addEventListener('input', calculate);
  document.querySelectorAll('[data-amount-preset]').forEach(button => button.addEventListener('click', () => {
    $('amount').value = button.dataset.amountPreset; calculate();
  }));
  $('quote-form').addEventListener('submit', event => event.preventDefault());
  $('quote-form').addEventListener('input', updateQuote);
  $('refresh-currency').addEventListener('click', () => { refresh(); history(); });
  document.querySelectorAll('[data-period]').forEach(button => button.addEventListener('click', () => { period = Number(button.dataset.period); history(); }));
  try {
    const initial = validateRates([{ base: 'AED', quote, rate: Number(document.body.dataset.initialRate), date: document.body.dataset.initialDate }])[0];
    if (initial) render(initial, 'Saved reference snapshot');
  } catch {}
  updateQuote();
  await Promise.allSettled([refresh(), history()]);
}

function parkingTool() {
  function calculate() {
    const location = $('car-park').value;
    const freeSelect = $('validated-hours');
    if (freeSelect) {
      const four = freeSelect.querySelector('[value="4"]');
      if (four) four.disabled = location === 'murjan';
      if (location === 'murjan' && freeSelect.value === '4') freeSelect.value = '0';
    }
    const result = parkingEstimate({ location, hours: inputNumber('parking-hours'),
      weekend: $('parking-day')?.value === 'weekend', validatedHours: freeSelect ? Number(freeSelect.value) : 0 });
    $('parking-total').textContent = result ? `AED ${format(result.total)}` : 'Enter 1–24 whole hours';
    $('parking-detail').textContent = result ? `${result.freeHours} free hour${result.freeHours === 1 ? '' : 's'} applied${result.capped ? ' · Murjan’s AED 200 cap applied' : ''}. Estimate for one continuous visit.` : 'Only whole-hour examples are supported; partial-hour billing must be confirmed with the operator.';
  }
  $('parking-form').addEventListener('submit', event => event.preventDefault());
  $('parking-form').addEventListener('input', calculate);
  calculate();
}

async function airQualityTool() {
  const city = document.body.dataset.city;
  async function refresh() {
    $('refresh-air').disabled = true;
    $('air-status').textContent = 'Checking city-centre readings…';
    try {
      const data = await getJson(`/api/uae-tools/air-quality?city=${city}`);
      if (data.city !== city || !Number.isInteger(data.current?.index) || data.current.index < 1 || data.current.index > 5
        || !Number.isFinite(data.current.timestamp) || Math.abs(data.current.timestamp * 1000 - Date.now()) > 6 * 3600000) throw new Error('Invalid readings');
      $('air-value').textContent = data.current.index;
      $('air-label').textContent = AIR_SCALE[data.current.index];
      $('air-reading-time').textContent = `Data time: ${localTime(data.current.timestamp * 1000)} GST (UTC+4)`;
      $('air-status').textContent = 'Latest available city-centre model data';
      $('air-unavailable').hidden = true;
      for (const key of ['pm2_5', 'pm10', 'no2', 'o3']) {
        const value = data.current.components?.[key];
        $('pollutant-' + key).textContent = typeof value === 'number' && Number.isFinite(value) && value >= 0 ? format(value, 1) : 'Unavailable';
      }
      document.querySelectorAll('[data-air-index]').forEach(item => {
        const selected = Number(item.dataset.airIndex) === data.current.index;
        item.classList.toggle('active', selected);
        if (selected) item.setAttribute('aria-current', 'true'); else item.removeAttribute('aria-current');
      });
      const forecast = (Array.isArray(data.forecast) ? data.forecast : []).filter(row => Number.isInteger(row.index)
        && row.index >= 1 && row.index <= 5 && Number.isFinite(row.timestamp) && row.timestamp > data.current.timestamp)
        .filter((_, index) => index % 3 === 0).slice(0, 8);
      $('air-forecast').replaceChildren();
      for (const row of forecast) {
        const item = node('div', 'forecast-item');
        item.append(node('span', '', localTime(row.timestamp * 1000)), node('strong', '', row.index), node('span', 'small', AIR_SCALE[row.index]));
        $('air-forecast').append(item);
      }
      $('forecast-status').textContent = forecast.length ? 'Selected forecast times in Gulf Standard Time. Forecasts may change.' : 'Forecast temporarily unavailable; the current reading is shown above.';
    } catch {
      $('air-value').textContent = '—'; $('air-label').textContent = 'Unavailable';
      $('air-reading-time').textContent = 'No current reading to display';
      $('air-status').textContent = 'Current data unavailable'; $('air-unavailable').hidden = false;
      $('air-forecast').replaceChildren(); $('forecast-status').textContent = 'Forecast unavailable.';
      for (const key of ['pm2_5', 'pm10', 'no2', 'o3']) $('pollutant-' + key).textContent = '—';
      document.querySelectorAll('[data-air-index]').forEach(item => { item.classList.remove('active'); item.removeAttribute('aria-current'); });
    } finally { $('refresh-air').disabled = false; }
  }
  $('refresh-air').addEventListener('click', refresh);
  await refresh();
}

async function evTool() {
  let records = [], position = null, selected = null;
  const map = $('ev-map');
  function select(record) {
    selected = record.id;
    document.querySelectorAll('[data-station-id]').forEach(item => item.classList.toggle('is-selected', Number(item.dataset.stationId) === record.id));
    $('map-title').textContent = record.title;
    $('map-description').textContent = `${record.address} · ${record.access}`;
    const box = [record.longitude - .014, record.latitude - .009, record.longitude + .014, record.latitude + .009].join(',');
    map.src = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(box)}&layer=mapnik&marker=${record.latitude},${record.longitude}`;
    map.title = `Map showing ${record.title}`;
    const directions = new URL('https://www.google.com/maps/dir/');
    directions.searchParams.set('api', '1'); directions.searchParams.set('destination', `${record.latitude},${record.longitude}`);
    $('map-directions').href = directions.toString();
    $('map-source').href = record.sourceUrl;
    $('map-updated').textContent = `Record verified: ${localDate(record.verifiedAt)}. Confirm access and operation with the operator.`;
  }
  function render() {
    let matches = filterChargers(records, { search: $('ev-search').value, connector: $('ev-connector').value,
      power: $('ev-power').value, access: $('ev-access').value });
    if (position) matches = [...matches].sort((a, b) => distanceKm(position.latitude, position.longitude, a.latitude, a.longitude)
      - distanceKm(position.latitude, position.longitude, b.latitude, b.longitude));
    else matches = [...matches].sort((a, b) => (Date.parse(b.verifiedAt) || 0) - (Date.parse(a.verifiedAt) || 0));
    $('station-count').textContent = `${matches.length} matching location${matches.length === 1 ? '' : 's'} out of ${records.length} in this directory snapshot${position ? ' · sorted by straight-line distance' : ' · newest source verification first'}.`;
    $('station-list').replaceChildren();
    $('ev-no-results').hidden = matches.length > 0;
    for (const record of matches) {
      const card = node('article', 'station'); card.dataset.stationId = record.id;
      card.append(node('h3', '', record.title), node('p', '', record.address));
      const tags = node('div', 'tags');
      for (const value of [...new Set(record.connections.map(connection => `${connection.type}${connection.powerKw ? ` · ${connection.powerKw} kW` : ''}`))]) tags.append(node('span', 'tag', value));
      card.append(tags, node('p', '', `${record.operator} · ${record.access}`));
      if (record.accessConditions?.length) card.append(node('p', 'small', `Source access caveats: ${record.accessConditions.join('; ')}`));
      if (record.accessComments) card.append(node('p', 'small', `Source note: ${record.accessComments}`));
      card.append(node('p', 'small', `Directory status: ${record.status || 'Not supplied'} · verified ${localDate(record.verifiedAt)}`));
      if (position) card.append(node('p', 'small', `${format(distanceKm(position.latitude, position.longitude, record.latitude, record.longitude), 1)} km away in a straight line`));
      const button = node('button', 'button secondary', 'Show on map'); button.type = 'button';
      button.setAttribute('aria-label', `Show ${record.title} on map`);
      button.addEventListener('click', () => { select(record); if (matchMedia('(max-width:760px)').matches) $('map-title').scrollIntoView({ block: 'start' }); });
      card.append(button); $('station-list').append(card);
    }
    if (matches.length && !matches.some(record => record.id === selected)) select(matches[0]);
    else if (selected) document.querySelector(`[data-station-id="${selected}"]`)?.classList.add('is-selected');
    if (!matches.length) { selected = null; $('map-title').textContent = 'No matching location'; $('map-description').textContent = 'Change the filters or open the official DEWA location map.'; map.removeAttribute('src'); $('map-directions').hidden = true; $('map-source').hidden = true; $('map-updated').textContent = ''; }
    else { $('map-directions').hidden = false; $('map-source').hidden = false; }
  }
  try {
    const data = await getJson('/assets/uae-tools/data/dubai-ev-chargers.json');
    records = data.records.filter(record => Number.isFinite(record.latitude) && Number.isFinite(record.longitude)
      && record.latitude >= 24 && record.latitude <= 26 && record.longitude >= 54 && record.longitude <= 57);
    if (!records.length) throw new Error('No directory');
    const connectors = [...new Set(records.flatMap(record => record.connections.map(connection => connection.type)))].sort();
    for (const type of connectors) { const option = node('option', '', type); option.value = type; $('ev-connector').append(option); }
    const accessTypes = [...new Set(records.map(record => record.access))].sort();
    for (const access of accessTypes) { const option = node('option', '', access); option.value = access; $('ev-access').append(option); }
    $('ev-snapshot-date').textContent = localDate(data.sourceDate);
    ['ev-search', 'ev-connector', 'ev-power', 'ev-access'].forEach(id => $(id).addEventListener('input', render));
    $('reset-ev').addEventListener('click', () => {
      ['ev-search', 'ev-connector', 'ev-power', 'ev-access'].forEach(id => $(id).value = '');
      position = null; $('location-status').textContent = ''; render();
    });
    $('locate-ev').addEventListener('click', () => {
      if (!navigator.geolocation) { $('location-status').textContent = 'Location is unavailable in this browser. Search for an area instead.'; return; }
      $('locate-ev').disabled = true; $('location-status').textContent = 'Waiting for your location permission…';
      navigator.geolocation.getCurrentPosition(value => {
        position = value.coords; $('locate-ev').disabled = false;
        $('location-status').textContent = 'Location used in this browser to sort results. It is not sent to IonicRide.'; render();
      }, () => { $('locate-ev').disabled = false; $('location-status').textContent = 'Location was not available. Search by area or location name instead.'; },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 });
    });
    render();
  } catch {
    $('station-count').textContent = 'The directory could not be loaded. Use DEWA’s official charger map below.';
    $('ev-no-results').hidden = false;
    ['ev-search', 'ev-connector', 'ev-power', 'ev-access', 'locate-ev', 'reset-ev'].forEach(id => $(id).disabled = true);
  }
}

const tool = document.body.dataset.tool;
if (tool === 'currency') currencyTool().catch(() => {});
if (tool === 'parking') parkingTool();
if (tool === 'air-quality') airQualityTool().catch(() => {});
if (tool === 'ev') evTool().catch(() => {});
