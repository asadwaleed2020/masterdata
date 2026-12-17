(() => {
  "use strict";
  if (window.__ionicrideArticleActions) return;
  const key = "ionicride.saved-guides.v1";
  const actions = document.querySelector(".ir-article-actions");
  const title = document.querySelector(".ir-article-heading h1, h1.ir-article-rollout-title")?.textContent.trim();
  const raw = document.querySelector('link[rel="canonical"]')?.href;
  if (!actions || !title || !raw) return;
  let url;
  try {
    const canonical = new URL(raw);
    if (canonical.origin !== "https://ionicride.com") return;
    url = canonical.origin + canonical.pathname;
  } catch { return; }
  window.__ionicrideArticleActions = true;
  const rtl = /^ar(?:-|$)/i.test(document.documentElement.lang) || document.documentElement.dir === 'rtl';
  function say(en, ar) { return rtl ? ar : en; }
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
  function update(isSaved) {
    if (!save) return;
    save.setAttribute("aria-pressed", String(isSaved));
    const label = isSaved ? (remoteSaved ? say("Saved to your account", "محفوظ في حسابك") : say("Saved on this device", "محفوظ على هذا الجهاز")) : say("Save", "حفظ");
    const text = save.querySelector("[data-ir-save-label]");
    if (text) {
      text.textContent = isSaved ? say("Saved", "محفوظ") : say("Save", "حفظ");
      save.setAttribute("aria-label", label);
    } else save.textContent = label;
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
            show(!exists && !remoteSaved ? say("Saved here. Your synced list may be full.", "تم الحفظ هنا. قد تكون قائمة حسابك ممتلئة.") : exists ? say("Removed from saved guides.", "أُزيل الدليل من المحفوظات.") : say("Saved to your account.", "تم الحفظ في حسابك."));
          } catch { show(say("Updated on this device. Account sync did not finish.", "تم التحديث على هذا الجهاز، وتعذّرت المزامنة مع الحساب.")); }
        } else show(exists ? say("Removed from saved guides.", "أُزيل الدليل من المحفوظات.") : say("Saved on this device.", "تم الحفظ على هذا الجهاز."));
        update(remoteSaved || !exists);
      } catch { show(say("This browser could not save the guide.", "تعذّر حفظ الدليل على هذا المتصفح.")); }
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
      try { await navigator.clipboard.writeText(url); show(say("Link copied.", "تم نسخ الرابط.")); }
      catch { show(say("Could not copy. You can copy the link from the address bar.", "تعذّر النسخ. يمكنك نسخ الرابط من شريط العناوين.")); }
    });
  }
})();