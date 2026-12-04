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
