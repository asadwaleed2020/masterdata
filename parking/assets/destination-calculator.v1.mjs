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

if (typeof document !== 'undefined') {
  const $ = id => document.getElementById(id);
  const form = $('parking-form');
  if (form) {
    const currency = new Intl.NumberFormat('en-AE',{style:'currency',currency:'AED'});
    function update() {
      const carPark = $('car-park').value;
      const free = $('validated-hours');
      if (free) {
        free.querySelector('[value="4"]').disabled = carPark === 'murjan';
        if (carPark === 'murjan' && free.value === '4') free.value = '0';
      }
      const hours = $('parking-hours');
      const result = parkingEstimate({location:carPark,hours: hours.value !== '' && hours.validity.valid ? Number(hours.value) : NaN,weekend:$('parking-day')?.value==='weekend',validatedHours:free ? Number(free.value) : 0});
      $('parking-total').textContent = result ? currency.format(result.total) : 'Enter 1–24 whole hours';
      $('parking-detail').textContent = result ? `${result.freeHours} free hour${result.freeHours===1?'':'s'} applied${result.capped?' · Murjan’s AED 200 cap applied':''}. Estimate for one continuous visit.` : 'Only whole-hour examples are supported. Check the operator’s terms for partial hours.';
    }
    form.addEventListener('submit',e=>e.preventDefault());
    form.addEventListener('input',update);
    update();
  }
}
