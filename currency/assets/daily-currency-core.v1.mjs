export const DAILY_CURRENCY_URL = 'https://open.er-api.com/v6/latest/AED';

export function validateDailyCurrency(data, now = Date.now()) {
  if (data?.result !== 'success' || data.base_code !== 'AED' || !data.rates || typeof data.rates !== 'object' || Array.isArray(data.rates)) throw new Error('Invalid daily feed');
  const updated = data.time_last_update_unix * 1000;
  const next = data.time_next_update_unix * 1000;
  if (!Number.isFinite(updated) || !Number.isFinite(next) || updated > now + 300000
    || now - updated > 48 * 3600000 || next <= updated || next - updated > 3 * 86400000 || data.rates.AED !== 1) throw new Error('Outdated or invalid daily feed');
  const rates = Object.create(null);
  for (const [code, rate] of Object.entries(data.rates)) {
    if (/^[A-Z]{3}$/.test(code) && typeof rate === 'number' && Number.isFinite(rate) && rate > 0) rates[code] = rate;
  }
  if (Object.keys(rates).length < 2) throw new Error('No usable currency pairs');
  return { rates, updated, next, stale: now >= next || now - updated > 30 * 3600000 };
}

export function dailyConversion(amount, from, to, rates) {
  if (!Number.isFinite(amount) || amount < 0 || amount > 1e12 || !rates
    || !Object.hasOwn(rates, from) || !Object.hasOwn(rates, to)) return null;
  const rate = rates[to] / rates[from];
  const total = amount * rate;
  return Number.isFinite(total) ? { total, rate } : null;
}

export function validateHtmlSnapshot(data, now = Date.now()) {
  if (!Array.isArray(data?.fx)) throw new Error('No dated snapshot');
  const rates = Object.assign(Object.create(null), {AED: 1}), dates = Object.create(null);
  for (const row of data.fx) {
    if (row?.base !== 'AED' || row.quote === 'AED' || !/^[A-Z]{3}$/.test(row.quote) || !/^\d{4}-\d{2}-\d{2}$/.test(row.date)) continue;
    const when = Date.parse(row.date + 'T00:00:00Z');
    if (!Number.isFinite(when) || when > now + 86400000 || now - when > 7 * 86400000 || typeof row.rate !== 'number' || !Number.isFinite(row.rate) || row.rate <= 0) continue;
    if (!dates[row.quote] || row.date >= dates[row.quote]) {
      rates[row.quote] = row.rate;
      dates[row.quote] = row.date;
    }
  }
  if (Object.keys(rates).length < 2) throw new Error('No recent snapshot');
  return {rates, dates, updated: 0, next: 0, stale: true, fallback: true};
}
