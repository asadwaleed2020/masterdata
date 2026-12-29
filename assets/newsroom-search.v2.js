(() => {
  const input = document.getElementById('ir-search-q'), results = document.getElementById('ir-search-results'), status = document.getElementById('ir-search-status');
  if (!input || !results || !status) return;
  const q = (new URLSearchParams(location.search).get('q') || '').trim().slice(0,100);
  input.value = q;
  if (!q) return;
  status.textContent = 'Searching…';
  const load = async path => {const r = await fetch(path);return r.ok ? r.json() : [];};
  const normalize = value => String(value || '').normalize('NFKC').toLocaleLowerCase().replace(/[\u064b-\u065f\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/[’']/g,'').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  // Current canonical inventory covers every sitemap route. The older index is an emergency partial fallback only.
  let partial = false;
  load('/assets/newsroom-search.v2.json?rev=20261229-phase4').catch(() => []).then(async primary => {
    if (Array.isArray(primary) && primary.length) return primary;
    partial = true;
    return await load('/search-index.json');
  }).then(items => {
    if (!Array.isArray(items) || !items.length) {status.textContent='Search is unavailable. Browse UAE Tools from the menu.';return;}
    const phrase = normalize(q);
    if (!phrase) {status.textContent='Enter a word or number to search.';return;}
    const words = [...new Set(phrase.split(/\s+/))];
    const key = value => {try {return decodeURI(value).replace(/\/+$/, '') || '/';} catch {return value.replace(/\/+$/, '') || '/';}};
    const compact = [...new Map(items.slice().reverse().filter(p => p && typeof p.url === 'string' && /^\/(?!\/)/.test(p.url) && typeof p.title === 'string').map(x => [key(x.url),x])).values()];
    const ranked = compact.map(p => {
      const title = normalize(p.title), desc = normalize(p.description), body = normalize(p.text), keywords = normalize(p.keywords);
      let slug=''; try { slug=normalize(decodeURIComponent(p.url)); } catch {}
      const fields=[title,slug,keywords,desc,body];
      if (!words.every(word => fields.some(field => field.includes(word)))) return null;
      const exact = (field, term) => (' '+field+' ').includes(' '+term+' ');
      const direct = title===phrase ? 50 : title.startsWith(phrase+' ') ? 35 : exact(title,phrase) ? 22 : 0;
      const slugBoost = slug===phrase || slug.endsWith(' '+phrase) ? 22 : exact(slug,phrase) ? 14 : 0;
      const keywordsBoost = exact(keywords,phrase) ? 16 : 0;
      return [p,direct+slugBoost+keywordsBoost+words.reduce((score,w)=>score+(exact(title,w)?7:0)+(exact(slug,w)?4:0)+(exact(keywords,w)?4:0)+(desc.includes(w)?2:0)+(body.includes(w)?1:0),0)];
    }).filter(Boolean).sort((a,b)=>b[1]-a[1]).slice(0,40);
    status.textContent=(ranked.length?ranked.length+' results':'No matching guides. Try a shorter search.')+(partial?' (Limited fallback search; some pages may be missing.)':'');
    for (const [p] of ranked) {
      const article = document.createElement('article'), h = document.createElement('h2'), a = document.createElement('a'), d = document.createElement('p');
      a.href = p.url;a.textContent=p.title;h.append(a);d.textContent=p.description||'';article.append(h,d);results.append(article);
    }
  }).catch(()=>{status.textContent='Search is unavailable. Browse UAE Tools from the menu.';});
})();
