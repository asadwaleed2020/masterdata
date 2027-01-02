(() => {
  const dialog = document.getElementById('ir-news-menu');
  const toggles = [...document.querySelectorAll('[data-news-menu]')];
  if (dialog && typeof dialog.showModal === 'function') {
    document.documentElement.classList.add('ir-news-enhanced');
    let launcher;
    for (const toggle of toggles) toggle.addEventListener('click', () => {
      if (dialog.open) return;
      launcher = toggle;
      dialog.showModal();
      toggles.forEach(e => e.setAttribute('aria-expanded','true'));
      dialog.querySelector('[data-news-close]')?.focus();
    });
    dialog.querySelector('[data-news-close]')?.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      if (event.target.closest('a[href]')) {
        launcher = null;
        dialog.close();
        return;
      }
      if (event.target !== dialog) return;
      const b = dialog.getBoundingClientRect();
      if (event.clientX < b.left || event.clientX > b.right || event.clientY < b.top || event.clientY > b.bottom) dialog.close();
    });
    dialog.addEventListener('close', () => {
      toggles.forEach(e => e.setAttribute('aria-expanded','false'));
      if (launcher && document.contains(launcher)) launcher.focus();
    });
  }
  const stamp = document.querySelector('[data-news-date]');
  if (stamp) {
    const now = new Date();
    stamp.dateTime = new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Dubai',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
    stamp.textContent = new Intl.DateTimeFormat('en-GB', {timeZone:'Asia/Dubai',weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(now);
    stamp.hidden = false;
  }
  const preferred = [...document.querySelectorAll('.ir-news-primary a')]
    .filter(e => location.pathname.startsWith(e.getAttribute('href')))
    .sort((a,b)=>b.pathname.length-a.pathname.length)[0];
  if (preferred) preferred.setAttribute('aria-current',preferred.pathname===location.pathname?'page':'location');


  // Google Search favorites is an opt-in link, not an embedded Google service.
  const favoriteUrl = 'https://www.google.com/preferences/favorites?q=ionicride.com';
  const decorateFavorite = link => {
    link.classList.add('ir-google-favorite');
    link.href = favoriteUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.setAttribute('aria-label', 'Add IonicRide to your Google Search favorites (opens in a new tab)');
    link.textContent = 'Add to favorites on Google';
    return link;
  };
  document.querySelectorAll('a.ir-google-favorite').forEach(decorateFavorite);
  const main = document.querySelector('main, #main');
  const byline = main?.querySelector('.byline');
  if (byline && main.querySelector('h1') && !main.querySelector('.ir-google-article-favorite')) {
    const link = decorateFavorite(document.createElement('a'));
    link.classList.add('ir-google-article-favorite');
    const share = byline.nextElementSibling;
    if (share?.matches('.share')) {
      share.classList.add('ir-google-share-row');
      share.prepend(link);
    } else {
      byline.insertAdjacentElement('afterend', link);
    }
  }
  const footerIntro = document.querySelector('.ir-news-footer .ir-news-footgrid > div:first-child');
  if (footerIntro && !footerIntro.querySelector('.ir-google-favorite')) {
    footerIntro.append(decorateFavorite(document.createElement('a')));
  }
})();
