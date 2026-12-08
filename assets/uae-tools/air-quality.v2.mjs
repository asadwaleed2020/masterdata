import { US_AQI_BANDS, usAqiBand } from './core.mjs';

const $ = id => document.getElementById(id);
const format = (value, digits = 2) => new Intl.NumberFormat('en-AE', {
  minimumFractionDigits: digits, maximumFractionDigits: digits
}).format(value);
const localTime = value => new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Dubai'
}).format(new Date(value));
async function getJson(url, timeout = 28000) {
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

async function airQualityTool() {
  const city = document.body.dataset.city;
  async function refresh() {
    $('refresh-air').disabled = true;
    $('air-status').textContent = 'Checking city-centre readings…';
    try {
      const data = await getJson(`/api/uae-tools/air-quality?city=${city}`);
      const categorical = data.source === 'WeatherAPI.com' && data.scale === 'us-epa-category';
      const band = categorical ? (Number.isInteger(data.current?.category) && US_AQI_BANDS[data.current.category-1]) :
        (data.source === 'Vaisala Xweather' && data.scale === 'us-epa-aqi' && usAqiBand(data.current?.index));
      if (data.city !== city || !band
        || !Number.isFinite(data.current.timestamp) || Math.abs(data.current.timestamp * 1000 - Date.now()) > 6 * 3600000) throw new Error('Invalid readings');
      $('air-value').textContent = categorical ? data.current.category : data.current.index;
      $('air-scale').textContent = categorical ? 'US EPA category · 1–6 (not an AQI score)' : 'US EPA AQI · 0–500';
      $('air-label').textContent = band.label;
      $('air-reading-time').textContent = `Data time: ${localTime(data.current.timestamp * 1000)} GST (UTC+4)`;
      $('air-status').textContent = 'Latest available city-centre data · ' + data.source;
      $('air-unavailable').hidden = true;
      for (const key of ['pm2_5', 'pm10', 'no2', 'o3']) {
        const value = data.current.components?.[key];
        $('pollutant-' + key).textContent = typeof value === 'number' && Number.isFinite(value) && value >= 0 ? format(value, 1) : 'Unavailable';
      }
      document.querySelectorAll('[data-aqi-band]').forEach(item => {
        const selected = item.dataset.aqiBand === band.id;
        item.classList.toggle('active', selected);
        if (selected) item.setAttribute('aria-current', 'true'); else item.removeAttribute('aria-current');
      });
      const forecast = (!categorical && Array.isArray(data.forecast) ? data.forecast : []).filter(row => usAqiBand(row.index)
        && Number.isFinite(row.timestamp) && row.timestamp > data.current.timestamp)
        .filter((_, index) => index % 3 === 0).slice(0, 8);
      $('air-forecast').replaceChildren();
      for (const row of forecast) {
        const item = node('div', 'forecast-item');
        item.append(node('span', '', localTime(row.timestamp * 1000)), node('strong', '', row.index), node('span', 'small', usAqiBand(row.index).label));
        $('air-forecast').append(item);
      }
      $('forecast-status').textContent = forecast.length ? 'Selected forecast times in Gulf Standard Time. Forecasts may change.' : categorical ? 'The current source does not provide a forecast here.' : 'Forecast temporarily unavailable; the current reading is shown above.';
    } catch {
      $('air-value').textContent = '—'; $('air-scale').textContent = 'US EPA air-quality scale'; $('air-label').textContent = 'Unavailable';
      $('air-reading-time').textContent = 'No current reading to display';
      $('air-status').textContent = 'Current data unavailable'; $('air-unavailable').hidden = false;
      $('air-forecast').replaceChildren(); $('forecast-status').textContent = 'Forecast unavailable.';
      for (const key of ['pm2_5', 'pm10', 'no2', 'o3']) $('pollutant-' + key).textContent = '—';
      document.querySelectorAll('[data-aqi-band]').forEach(item => { item.classList.remove('active'); item.removeAttribute('aria-current'); });
    } finally { $('refresh-air').disabled = false; }
  }
  $('refresh-air').addEventListener('click', refresh);
  await refresh();
}

airQualityTool();
