(() => {
  "use strict";
  const hub = document.querySelector(".ir-shopping-hub");
  if (!hub) return;
  const search = hub.querySelector("#guide-search");
  const clearSearch = hub.querySelector("#shop-clear-search");
  const count = hub.querySelector("#guide-count");
  const empty = hub.querySelector("#no-results");
  const reset = hub.querySelector("#shop-reset");
  const results = hub.querySelector("#all-guides");
  const categories = [...hub.querySelectorAll("[data-category]")];
  const collections = [...hub.querySelectorAll("#guides .collection")];
  const normalize = (value) => value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^\p{L}\p{N}]+/gu," ").trim();
  const entries = collections.map(section => ({
    section,
    cards: [...section.querySelectorAll(".card")].map(card => ({
      card,
      text: normalize([section.querySelector("h2").textContent, card.dataset.search || "", card.querySelector("h3").textContent, card.querySelector("p").textContent].join(" "))
    }))
  }));
  const total = entries.reduce((n, entry) => n + entry.cards.length, 0);
  let category = "all";
  const categoryFromHash = () => {
    const id = location.hash.slice(1);
    return entries.some(entry => entry.section.id === id) ? id : "all";
  };
  const apply = () => {
    const tokens = normalize(search.value).split(/\s+/).filter(Boolean);
    let visible = 0;
    for (const entry of entries) {
      let shown = 0;
      const inCategory = category === "all" || entry.section.id === category;
      for (const { card, text } of entry.cards) {
        const match = inCategory && tokens.every(token => text.includes(token));
        card.hidden = !match;
        if (match) shown++;
      }
      entry.section.hidden = shown === 0;
      entry.section.querySelector(".count").textContent = shown + (shown === 1 ? " guide" : " guides");
      visible += shown;
    }
    for (const link of categories) {
      if (link.dataset.category === category) link.setAttribute("aria-current","true");
      else link.removeAttribute("aria-current");
    }
    count.textContent = visible === total ? total + " guides" : "Showing " + visible + " of " + total + " guides";
    clearSearch.hidden = search.value.length === 0;
    reset.hidden = !search.value && category === "all";
    empty.hidden = visible !== 0;
  };
  const navigate = (id, scroll = true) => {
    category = id;
    const hash = id === "all" ? "#all-guides" : "#" + id;
    if (location.hash !== hash) history.pushState(null, "", hash);
    apply();
    if (scroll && results.getBoundingClientRect().top < 0) results.scrollIntoView({block:"start"});
  };
  for (const link of categories) link.addEventListener("click", event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    navigate(link.dataset.category);
  });
  const resetAll = () => {
    search.value = "";
    navigate("all");
    search.focus({preventScroll:true});
  };
  search.addEventListener("input", apply);
  clearSearch.addEventListener("click", () => { search.value = ""; apply(); search.focus(); });
  reset.addEventListener("click", resetAll);
  hub.querySelector("#shop-empty-reset").addEventListener("click", resetAll);
  window.addEventListener("popstate", () => {category = categoryFromHash(); apply();});
  window.addEventListener("hashchange", () => {
    if (location.hash === "#hosting") return;
    category = categoryFromHash();
    apply();
  });
  category = categoryFromHash();
  apply();
  for (const img of hub.querySelectorAll(".shop-media img")) {
    const fallback = () => {
      img.hidden = true;
      img.parentElement.querySelector("[data-image-fallback]").hidden = false;
    };
    img.addEventListener("error", fallback, {once:true});
    if (img.complete && img.naturalWidth === 0) fallback();
  }
})();
