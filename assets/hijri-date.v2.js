(() => {
  'use strict';
  const labels = [...document.querySelectorAll('[data-ir-hijri]')];
  if (!labels.length) return;
  let format;
  try {
    format = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Dubai', calendar: 'islamic-umalqura', numberingSystem: 'latn',
      day: 'numeric', month: 'numeric', year: 'numeric'
    });
    // Some browsers silently fall back to the Gregorian calendar.
    if (format.resolvedOptions().calendar !== 'islamic-umalqura' || typeof format.formatToParts !== 'function') return;
  } catch { return; }
  const months = [
    ['Muharram','محرم'], ['Safar','صفر'], ['Rabi al-Awwal','ربيع الأول'],
    ['Rabi al-Akhir','ربيع الآخر'], ['Jumada al-Ula','جمادى الأولى'],
    ['Jumada al-Akhirah','جمادى الآخرة'], ['Rajab','رجب'], ['Shaban','شعبان'],
    ['Ramadan','رمضان'], ['Shawwal','شوال'], ['Dhul Qadah','ذو القعدة'], ['Dhul Hijjah','ذو الحجة']
  ];
  const arabicNumber = value => value.replace(/[0-9]/g, n => '٠١٢٣٤٥٦٧٨٩'[Number(n)]);
  const minute = 60000;
  let shown = '';
  function render() {
    const parts = Object.fromEntries(format.formatToParts(new Date()).map(({type,value}) => [type,value]));
    if (!/^\d+$/.test(parts.day) || !/^\d+$/.test(parts.year) || !/^\d+$/.test(parts.month)) return;
    const month = months[Number(parts.month)-1];
    if (!month) return;
    const [englishMonth, arabicMonth] = month;
    const short = Number(parts.day)+' '+englishMonth;
    const arabicShort = arabicNumber(String(Number(parts.day)))+' '+arabicMonth;
    const arabicFull = arabicShort+' '+arabicNumber(parts.year)+' هـ';
    const full = short+' '+parts.year+' AH';
    if (full === shown) return;
    shown = full;
    for (const label of labels) {
      const time = label.querySelector('[data-ir-hijri-value]');
      if (!time) continue;
      const compact = label.dataset.irHijri === 'short';
      const arabic = label.querySelector('[data-ir-hijri-ar]');
      time.textContent = compact ? short : full;
      if (arabic) arabic.textContent = compact ? arabicShort : arabicFull;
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
