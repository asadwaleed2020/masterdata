(() => {
  'use strict';
  const form = document.getElementById('ride-filters');
  const results = document.getElementById('ride-grid');
  const count = document.getElementById('ride-count');
  const empty = document.getElementById('ride-empty');
  if (!form || !results || !count || !empty) return;

  const normalize = value => value.toLowerCase().trim().normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const numberOrNull = value => {
    const number = Number(value);
    return Number.isFinite(number) && number > 0 ? number : null;
  };
  const models = Array.from(results.querySelectorAll('.ride-card'), node => {
    const name = node.querySelector('h3')?.textContent?.trim() || '';
    const { type, brand, price, speed, range } = node.dataset;
    return { node, name, search: normalize(`${name} ${brand}`), type, brand,
      price: numberOrNull(price), speed: numberOrNull(speed), range: numberOrNull(range) };
  });
  const inBand = (value, band) => {
    if (!band) return true;
    if (band === 'missing') return value === null;
    if (value === null) return false;
    const [lower, upper] = band.split(':');
    return value >= Number(lower) && (!upper || value < Number(upper));
  };
  const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
  let lastSort;
  const apply = () => {
    const { query, type, brand, price, speed, range, sort } = Object.fromEntries(new FormData(form));
    const parts = normalize(query || '').split(' ').filter(Boolean);
    let shown = 0;
    for (const model of models) {
      const matches = (!type || model.type === type) && (!brand || model.brand === brand)
        && inBand(model.price, price) && inBand(model.speed, speed) && inBand(model.range, range)
        && parts.every(part => model.search.includes(part));
      model.node.hidden = !matches;
      if (matches) shown += 1;
    }
    if (sort !== lastSort) {
      const [key, direction] = sort.split(':');
      models.sort((a, b) => {
        if (key === 'name') return collator.compare(a.name, b.name);
        if (a[key] === null || b[key] === null) {
          if (a[key] === b[key]) return collator.compare(a.name, b.name);
          return a[key] === null ? 1 : -1;
        }
        const diff = direction === 'asc' ? a[key] - b[key] : b[key] - a[key];
        return diff || collator.compare(a.name, b.name);
      });
      results.append(...models.map(model => model.node));
      lastSort = sort;
    }
    count.textContent = `${shown} of ${models.length} models`;
    empty.hidden = shown !== 0;
  };
  form.addEventListener('input', apply);
  form.addEventListener('change', apply);
  // The native control reset can occur after the event's microtask checkpoint.
  form.addEventListener('reset', () => setTimeout(apply, 0));
  form.addEventListener('submit', event => event.preventDefault());
  apply();
  form.hidden = false;
})();
