(() => {
  "use strict";
  const key = "ionicride.saved-guides.v1";
  const actions = document.querySelector(".ir-article-actions");
  const title = document.querySelector(".ir-article-heading h1, h1.ir-article-rollout-title, main h1")?.textContent.trim();
  const raw = document.querySelector('link[rel="canonical"]')?.href;
  if (!actions || !title || !raw) return;
  let url;
  try {
    const canonical = new URL(raw);
    if (canonical.origin !== "https://ionicride.com") return;
    url = canonical.origin + canonical.pathname;
  } catch { return; }
  const save = actions.querySelector("[data-ir-save]");
  const copy = actions.querySelector("[data-ir-copy]");
  const status = actions.querySelector("[data-ir-status]");
  const show = (message) => { if (status) status.textContent = message; };
  function read() {
    const raw = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(raw) ? raw.filter(x => x && typeof x.url === "string" && typeof x.title === "string") : [];
  }
  let sync = false, remoteSaved = false;
  const path = new URL(url).pathname;
  async function loadSynced() {
    try {
      const state = await fetch('/api/reader/session', {cache:'no-store'}).then(r=>r.json());
      if (!state.signedIn) return;
      const res = await fetch('/api/reader/saved', {cache:'no-store'});
      if (!res.ok) return;
      const data = await res.json();
      sync = true;
      remoteSaved = data.items.some(i=>i.url===path);
      update(remoteSaved || read().some(x=>x.url===url));
    } catch { /* Device-local saves still work. */ }
  }
  const arabic = /^ar(?:-|$)/i.test(document.documentElement.lang) || document.documentElement.dir === "rtl";
  const saveLabel = arabic ? "حفظ في آيونيك رايد" : "Save to IonicRide";
  function update(isSaved) {
    if (!save) return;
    save.setAttribute("aria-pressed", String(isSaved));
    const label = isSaved ? (remoteSaved ? "Saved to your account" : "Saved on this device") : saveLabel;
    const target = save.querySelector("[data-ir-save-label]");
    if (target) { target.textContent = isSaved ? "Saved" : saveLabel; save.setAttribute("aria-label",label); }
    else save.textContent = label;
  }
  if (save) {
    try { update(read().some(x => x.url === url)); save.hidden = false; }
    catch { /* Keep Save hidden when browser storage is disabled. */ }
    void loadSynced();
    save.addEventListener("click", async () => {
      save.disabled = true;
      try {
        const items = read();
        const exists = remoteSaved || items.some(x => x.url === url);
        const next = exists ? items.filter(x => x.url !== url) : [...items, {url,title}];
        localStorage.setItem(key, JSON.stringify(next));
        if (sync) {
          try {
            const res = await fetch('/api/reader/saved', {method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({url,title,saved:!exists})});
            if (!res.ok) throw Error();
            const latest = await fetch('/api/reader/saved',{cache:'no-store'});
            if (!latest.ok) throw Error();
            remoteSaved = (await latest.json()).items.some(i=>i.url===path);
            show(!exists && !remoteSaved ? "Saved here. Your synced list may be full." : exists ? "Removed from saved guides." : "Saved to your account.");
          } catch { show("Updated on this device. Account sync did not finish."); }
        } else show(exists ? "Removed from saved guides." : "Saved on this device.");
        update(remoteSaved || !exists);
      } catch { show("This browser could not save the guide."); }
      finally { save.disabled = false; }
    });
    window.addEventListener("storage", (event) => {
      if (event.key !== key && event.key !== null) return;
      try { update(remoteSaved || read().some(x => x.url === url)); } catch {}
    });
  }
  if (copy && navigator.clipboard?.writeText) {
    copy.hidden = false;
    copy.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(url); show("Link copied."); }
      catch { show("Could not copy. You can copy the link from the address bar."); }
    });
  }
})();