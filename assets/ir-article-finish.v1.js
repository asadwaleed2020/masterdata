(() => {
  "use strict";
  const key = "ionicride.saved-guides.v1";
  const actions = document.querySelector(".ir-article-actions");
  const title = document.querySelector(".ir-article-heading h1")?.textContent.trim();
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
  function update(isSaved) {
    if (!save) return;
    save.setAttribute("aria-pressed", String(isSaved));
    save.textContent = isSaved ? "Saved on this device" : "Save";
  }
  if (save) {
    try { update(read().some(x => x.url === url)); save.hidden = false; }
    catch { /* Keep Save hidden when browser storage is disabled. */ }
    save.addEventListener("click", () => {
      try {
        const items = read();
        const exists = items.some(x => x.url === url);
        const next = exists ? items.filter(x => x.url !== url) : [...items, {url,title}];
        localStorage.setItem(key, JSON.stringify(next));
        update(!exists);
        show(exists ? "Removed from saved guides." : "Saved on this device.");
      } catch { show("This browser could not save the guide."); }
    });
    window.addEventListener("storage", (event) => {
      if (event.key !== key && event.key !== null) return;
      try { update(read().some(x => x.url === url)); } catch {}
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