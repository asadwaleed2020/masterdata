self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
const fallback = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>You're offline · IonicRide</title><style>body{font:18px/1.55 system-ui,sans-serif;max-width:36rem;margin:10vh auto;padding:1.25rem;background:#f8f4ec;color:#102335}a{color:#102335}</style><main><p>IonicRide</p><h1>You're offline</h1><p>Connect to the internet to reopen this page. IonicRide does not display old tool results when the network is unavailable.</p><p><a href="/">Go to IonicRide home</a></p></main></html>`;
self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || request.mode !== "navigate" || url.origin !== self.location.origin || /^\/(?:api|auth|cdn-cgi)(?:\/|$)/.test(url.pathname)) return;
  event.respondWith(fetch(request, {cache:"no-store"}).catch(() => new Response(fallback, {status:503, headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}})));
});
