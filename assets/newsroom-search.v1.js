(() => {
  const input = document.getElementById('ir-search-q'), results = document.getElementById('ir-search-results'), status = document.getElementById('ir-search-status');
  if (!input || !results || !status) return;
  const q = (new URLSearchParams(location.search).get('q') || '').trim().slice(0,100);
  input.value = q;
  if (!q) return;
  status.textContent = 'Searching…';
  const load = async path => {const r = await fetch(path);return r.ok ? r.json() : [];};
  Promise.allSettled([load('/assets/newsroom-search.v1.json'),load('/search-index.json')]).then(raw => {
    const items = raw.flatMap(x => x.status === 'fulfilled' && Array.isArray(x.value) ? x.value : []);
    if (!items.length) {status.textContent='Search is unavailable. Browse UAE Tools from the menu.';return;}
    const words = q.toLocaleLowerCase().split(/\s+/);
    const compact = [...new Map(items.reverse().filter(p => p && typeof p.url === 'string' && /^\/(?!\/)/.test(p.url) && typeof p.title === 'string').map(x => [x.url,x])).values()];
    const ranked = compact.map(p => {
      const title = p.title.toLocaleLowerCase(), desc = String(p.description||'').toLocaleLowerCase(), text = String(p.text||'').toLocaleLowerCase();
      if (!words.every(w => (title+' '+desc+' '+text).includes(w))) return null;
      return [p,(title.includes(q.toLocaleLowerCase())?11:0)+words.reduce((s,w)=>s+(title.includes(w)?5:0)+(desc.includes(w)?2:0)+(text.includes(w)?1:0),0)];
    }).filter(Boolean).sort((a,b)=>b[1]-a[1]).slice(0,40);
    status.textContent=ranked.length?ranked.length+' results':'No matching guides. Try a shorter search.';
    for (const [p] of ranked) {
      const article = document.createElement('article'), h = document.createElement('h2'), a = document.createElement('a'), d = document.createElement('p');
      a.href = p.url;a.textContent=p.title;h.append(a);d.textContent=p.description||'';article.append(h,d);results.append(article);
    }
  }).catch(()=>{status.textContent='Search is unavailable. Browse UAE Tools from the menu.';});
})();
