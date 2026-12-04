export const TARGET_CURRENCIES = ['PKR', 'INR', 'PHP'];
export const AIR_CITIES = {
  dubai: { name: 'Dubai', latitude: 25.2048, longitude: 55.2708 },
  'abu-dhabi': { name: 'Abu Dhabi', latitude: 24.4539, longitude: 54.3773 }
};
export const US_AQI_BANDS = [
  { id: 'good', min: 0, max: 50, label: 'Good' },
  { id: 'moderate', min: 51, max: 100, label: 'Moderate' },
  { id: 'usg', min: 101, max: 150, label: 'Unhealthy for sensitive groups' },
  { id: 'unhealthy', min: 151, max: 200, label: 'Unhealthy' },
  { id: 'very-unhealthy', min: 201, max: 300, label: 'Very unhealthy' },
  { id: 'hazardous', min: 301, max: 500, label: 'Hazardous' }
];
export function usAqiBand(index) {
  if (!Number.isFinite(index) || index < 0 || index > 500) return null;
  return US_AQI_BANDS.find(band => Math.round(index) <= band.max) || null;
}

export function validateRates(rows, now = Date.now()) {
  if (!Array.isArray(rows)) throw new Error('Invalid reference-rate response');
  const rates = [];
  for (const quote of TARGET_CURRENCIES) {
    const candidates = rows.filter(row => row?.base === 'AED' && row.quote === quote
      && typeof row.rate === 'number' && Number.isFinite(row.rate) && row.rate > 0
      && /^\d{4}-\d{2}-\d{2}$/.test(row.date || '')
      && Number.isFinite(Date.parse(row.date))
      && now - Date.parse(row.date) < 8 * 86400000
      && Date.parse(row.date) < now + 86400000);
    candidates.sort((a, b) => b.date.localeCompare(a.date));
    if (candidates[0]) rates.push({ base: 'AED', quote, date: candidates[0].date, rate: candidates[0].rate });
  }
  if (!rates.length) throw new Error('No recent reference rates');
  return rates;
}

export function convertAmount(amount, rate, reverse = false) {
  if (!Number.isFinite(amount) || amount < 0 || amount > 1e12 || !Number.isFinite(rate) || rate <= 0) return null;
  return reverse ? amount / rate : amount * rate;
}

export function transferQuote(budget, rate, sendingFee, receivingFee) {
  if (![budget, rate, sendingFee, receivingFee].every(Number.isFinite)
    || budget <= 0 || rate <= 0 || sendingFee < 0 || sendingFee >= budget || receivingFee < 0) return null;
  const received = (budget - sendingFee) * rate - receivingFee;
  return received >= 0 ? { received, effectiveRate: received / budget } : null;
}

export function parkingEstimate({ location, hours, weekend = false, validatedHours = 0 }) {
  if (!Number.isInteger(hours) || hours < 1 || hours > 24) return null;
  if (!['marina-mall', 'murjan', 'the-beach'].includes(location)) return null;
  if (location === 'marina-mall') {
    const freeHours = weekend ? 4 : 3;
    return { total: Math.max(0, hours - freeHours) * 20, freeHours, capped: false };
  }
  const allowed = location === 'murjan' ? [0, 3] : [0, 3, 4];
  if (!allowed.includes(validatedHours)) return null;
  const total = Math.max(0, hours - validatedHours) * 20;
  return { total: location === 'murjan' ? Math.min(200, total) : total,
    freeHours: validatedHours, capped: location === 'murjan' && total > 200 };
}

export function validateXweatherAirResponse(data, now = Date.now()) {
  if (data?.success !== true || !Array.isArray(data.response)) throw new Error('Air-quality provider unavailable');
  const rows = [];
  for (const record of data.response) {
    for (const period of Array.isArray(record?.periods) ? record.periods : []) {
      const band = usAqiBand(period.aqi);
      const timestamp = period.timestamp;
      if (!band || period.method !== 'airnow' || !Number.isFinite(timestamp)
        || timestamp * 1000 < now - 4 * 86400000 || timestamp * 1000 > now + 5 * 86400000) continue;
      const pollutants = Array.isArray(period.pollutants) ? period.pollutants : [];
      const components = {};
      for (const [key, type] of [['pm2_5', 'pm2.5'], ['pm10', 'pm10'], ['no2', 'no2'], ['o3', 'o3'], ['so2', 'so2'], ['co', 'co']]) {
        const value = pollutants.find(item => item.type === type)?.valueUGM3;
        components[key] = typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
      }
      rows.push({ timestamp, index: Math.round(period.aqi), categoryId: band.id, label: band.label, components });
    }
  }
  if (!rows.length) throw new Error('No usable US EPA AQI readings');
  return rows.sort((a, b) => a.timestamp - b.timestamp);
}

export function distanceKm(latitude1, longitude1, latitude2, longitude2) {
  if (![latitude1, longitude1, latitude2, longitude2].every(Number.isFinite)) return null;
  const rad = n => n * Math.PI / 180;
  const a = Math.sin(rad(latitude2 - latitude1) / 2) ** 2
    + Math.cos(rad(latitude1)) * Math.cos(rad(latitude2)) * Math.sin(rad(longitude2 - longitude1) / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
}

export function filterChargers(records, { search = '', connector = '', power = '', access = '' } = {}) {
  const query = search.trim().toLocaleLowerCase('en');
  return records.filter(record => {
    const matchesQuery = !query || [record.title, record.address, record.town, record.operator]
      .join(' ').toLocaleLowerCase('en').includes(query);
    return matchesQuery && ((!connector && !power) || record.connections.some(c => (!connector || c.type === connector)
      && (!power || (typeof c.powerKw === 'number' && c.powerKw >= Number(power)))))
      && (!access || record.access === access);
  });
}
