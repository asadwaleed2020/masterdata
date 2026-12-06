(() => {
  const date = document.querySelector('.ir-home-edition-now time');
  const chip = document.querySelector('[data-home-weather]');
  if (!date || !chip) return;
  const narrow = matchMedia('(max-width: 700px)');
  const zone = 'Asia/Dubai';
  const longDate = new Intl.DateTimeFormat('en-GB', { timeZone:zone, weekday:'long', day:'numeric', month:'long', year:'numeric' });
  const shortDate = new Intl.DateTimeFormat('en-GB', { timeZone:zone, day:'numeric', month:'short', year:'numeric' });
  const localDay = new Intl.DateTimeFormat('sv-SE', { timeZone:zone, year:'numeric', month:'2-digit', day:'2-digit' });
  function paintDate() {
    const now = new Date();
    date.dateTime = localDay.format(now);
    date.setAttribute('aria-label', longDate.format(now));
    date.textContent = (narrow.matches ? shortDate : longDate).format(now);
    date.hidden = false;
  }
  const icon = chip.querySelector('[data-wx-path]');
  const temp = chip.querySelector('[data-wx-temp]');
  const feels = chip.querySelector('[data-wx-feels]');
  const city = chip.querySelector('[data-wx-city]');
  const status = chip.querySelector('[data-wx-status]');
  const paths = {
    fallback:'M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
    clear:'M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
    moon:'M20.8 15.5A8.5 8.5 0 0 1 8.5 3.2 9 9 0 1 0 20.8 15.5ZM17.5 3v4M15.5 5h4',
    partly:'M10 3v2M4 6l1.4 1.4M2 11h2m11-4 1.4-1.4M6.4 12a4 4 0 0 1 7.4-2.8M8.8 19h9a3.3 3.3 0 0 0 0-6.6h-.6a4.7 4.7 0 0 0-8.9 1.8 2.5 2.5 0 0 0 .5 4.8Z',
    cloudy:'M6 18h12a3.7 3.7 0 0 0 0-7.4h-.7a5.4 5.4 0 0 0-10.4 1.2H6a3.1 3.1 0 0 0 0 6.2Z',
    rain:'M6 14h12a3.4 3.4 0 0 0 0-6.8h-.7A5 5 0 0 0 7.7 9H6a2.5 2.5 0 0 0 0 5Zm3 3-1 3m5-3-1 3m5-3-1 3',
    storm:'M11 14H6a2.5 2.5 0 0 1 0-5h1.6a5 5 0 0 1 9.7-1.8h.7a3.4 3.4 0 0 1 0 6.8h-2M13 13l-3 5h4l-2 4',
    haze:'M7 9a5 5 0 0 1 10 0M12 2v2M4 5l1.5 1.4M20 5l-1.5 1.4M3 11h18M5 15h14m-9 4h10',
    unreported:'M14 3v12.2a3.8 3.8 0 1 1-4 0V3a2 2 0 0 1 4 0Zm-2 7v7'
  };
  const conditions = {clear:'Clear conditions',partly:'Partly cloudy',cloudy:'Cloudy',rain:'Precipitation',storm:'Thunderstorm',haze:'Reduced visibility'};
  const time = new Intl.DateTimeFormat('en-GB', { timeZone:zone, hour:'2-digit', minute:'2-digit', hourCycle:'h23' });
  const maxAge = 7200000;
  function fallback() {
    city.textContent = 'Dubai weather'; temp.hidden = feels.hidden = true;
    icon.setAttribute('d', paths.fallback);
    status.textContent = '. Open official forecast links.';
    chip.title = 'Dubai weather and official UAE forecasts';
  }
  function isNight(observed) {
    // A compact seasonal sunrise/sunset approximation for Dubai, used only for the icon.
    const day = (Date.UTC(observed.getUTCFullYear(), observed.getUTCMonth(), observed.getUTCDate()) - Date.UTC(observed.getUTCFullYear(), 0, 0))/86400000;
    const solarDeclination = -23.44 * Math.cos(2 * Math.PI * (day + 10) / 365.24) * Math.PI / 180;
    const daylight = Math.acos(-Math.tan(25.25 * Math.PI / 180) * Math.tan(solarDeclination)) * 12 / Math.PI;
    const [h,m] = time.format(observed).split(':').map(Number);
    return Math.abs(h + m/60 - 12.31) > daylight;
  }
  async function refresh() {
    paintDate();
    try {
      const response = await fetch('/api/uae-tools/home-weather', {signal:AbortSignal.timeout(5500)});
      if (!response.ok) throw new Error();
      const w = await response.json();
      const observed = new Date(w.observedAt);
      const age = Date.now() - +observed;
      if (!Number.isInteger(w.temperature) || !(age >= -300000 && age < maxAge)) throw new Error();
      city.textContent = 'Dubai';
      temp.textContent = `${w.temperature}°C`;
      temp.hidden = false;
      feels.hidden = !Number.isInteger(w.feelsLike);
      feels.textContent = feels.hidden ? '' : `Feels like ${w.feelsLike}°C`;
      const name = Object.hasOwn(paths, w.condition) ? w.condition : 'unreported';
      const symbol = name === 'clear' && isNight(observed) ? 'moon' : name;
      icon.setAttribute('d', paths[symbol]);
      const details = [conditions[name], `Dubai International Airport at ${time.format(observed)} GST`, 'Source: NOAA Aviation Weather Center', feels.hidden ? '' : 'Feels like is estimated in shade'].filter(Boolean).join('. ');
      status.textContent = `. ${details}.`;
      chip.title = details;
    } catch { fallback(); }
  }
  narrow.addEventListener('change', paintDate);
  // The common newsroom script sets the original date first using the Dubai timezone.
  refresh();
  setInterval(() => { if (!document.hidden) refresh(); }, 10 * 60 * 1000);
})();
