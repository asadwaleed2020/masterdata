(() => {
  'use strict';
  const labels = [...document.querySelectorAll('[data-ir-hijri]')];
  if (!labels.length) return;
  let format;
  try {
    format = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Dubai', calendar: 'islamic-umalqura', numberingSystem: 'latn',
      day: 'numeric', month: 'long', year: 'numeric'
    });
    // Some browsers silently fall back to the Gregorian calendar.
    if (format.resolvedOptions().calendar !== 'islamic-umalqura' || typeof format.formatToParts !== 'function') return;
  } catch { return; }
  const minute = 60000;
  let shown = '';
  function render() {
    const parts = Object.fromEntries(format.formatToParts(new Date()).map(({type,value}) => [type,value]));
    if (!/^\d+$/.test(parts.day) || !/^\d+$/.test(parts.year) || !parts.month) return;
    const short = parts.day+' '+parts.month;
    const full = short+' '+parts.year+' AH';
    if (full === shown) return;
    shown = full;
    for (const label of labels) {
      const time = label.querySelector('[data-ir-hijri-value]');
      if (!time) continue;
      time.textContent = label.dataset.irHijri === 'short' ? short : full;
      label.title = full+' · calculated Umm al-Qura date, UAE civil time';
      label.hidden = false;
    }
  }
  render();
  // Check on minute boundaries (including UAE midnight) and when returning to a tab.
  function schedule() {
    setTimeout(() => { render(); schedule(); }, minute - Date.now()%minute + 30);
  }
  schedule();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
  window.addEventListener('pageshow', render);
})();
