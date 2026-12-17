(() => {
  "use strict";
  const visitedKey = "ionicride.install.eligible.v1";
  const dismissedKey = "ionicride.install.dismissed.v1";
  const standalone = () => window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const isAppleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const inAppBrowser = /Instagram|FBAN|FBAV|TikTok|Snapchat/.test(navigator.userAgent);
  const invite = document.querySelector("[data-ir-install-invite]");
  const status = document.querySelector("[data-ir-install-status]");
  const installHelp = document.querySelector("[data-ir-install-help]");
  const buttons = [...document.querySelectorAll("[data-ir-install]")];
  let deferredPrompt;
  let attempting = false;
  let installed = false;
  function storage(key, value) {
    try {
      if (value !== undefined) localStorage.setItem(key, value);
      return localStorage.getItem(key);
    } catch (_) { return null; }
  }
  function update() {
    const active = standalone() || installed;
    const visit = Number(storage(visitedKey));
    const dismissed = Number(storage(dismissedKey));
    if (invite) invite.hidden = active || inAppBrowser || !visit ||
      Date.now() - visit > 30 * 86400000 || Date.now() - dismissed < 30 * 86400000 ||
      !(deferredPrompt || isAppleMobile);
    for (const button of buttons) button.hidden = active;
    if (!installHelp || !status) return;
    status.textContent = active ? "IonicRide is open as a web app."
      : deferredPrompt ? "Your browser is ready to install IonicRide."
      : isAppleMobile ? "On iPhone or iPad, follow the Safari steps below."
      : "If your browser offers installation, use its menu or the button below.";
    installHelp.hidden = false;
    const native = installHelp.querySelector("[data-ir-install-native]");
    if (native) native.hidden = !deferredPrompt || active;
  }
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    deferredPrompt = event;
    update();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = undefined;
    installed = true;
    storage(dismissedKey, String(Date.now()));
    update();
  });
  window.matchMedia("(display-mode: standalone)").addEventListener?.("change", update);
  invite?.querySelector("[data-ir-install-dismiss]")?.addEventListener("click", () => {
    storage(dismissedKey, String(Date.now()));
    invite.hidden = true;
  });
  for (const button of buttons) button.addEventListener("click", async function (event) {
    if (!deferredPrompt || standalone() || installed) return;
    event.preventDefault();
    if (attempting) return;
    const prompt = deferredPrompt;
    deferredPrompt = undefined;
    attempting = true;
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      storage(dismissedKey, String(Date.now()));
      if (choice?.outcome === "accepted") installed = true;
    } catch (_) {
      if (button.tagName === "A") window.location.assign("/install/");
      else status && (status.textContent = "Use your browser’s installation menu below.");
    } finally { attempting = false; update(); }
  });
  document.querySelector("#tools")?.addEventListener("click", event => {
    if (event.target.closest?.("a.tool")) storage(visitedKey, String(Date.now()));
  });
  update();
  if (window.isSecureContext && "serviceWorker" in navigator) navigator.serviceWorker.register("/ir-offline-sw.js", {updateViaCache:"none"}).catch(() => {});
})();
