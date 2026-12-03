const CACHE = "babita-food-cart-v6";
const ASSETS = ["./", "./index.html", "./manifest.webmanifest"];
const DARKER_MINT_STYLE = `
  <style id="darker-mint-background">
    body {
      background: radial-gradient(circle at top, #b9e2d0 0, #e0f1e8 40%, #e0f1e8 100%) !important;
    }
    [data-theme="dark"] body {
      background: radial-gradient(circle at top, #173b30 0, #0d1d18 42%, #0d1d18 100%) !important;
    }
    header {
      background: linear-gradient(135deg, #8bcdb2, #68b99a) !important;
    }
    [data-theme="dark"] header {
      background: linear-gradient(135deg, #205d4b, #14382e) !important;
    }
  </style>`;

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const acceptsHtml = (event.request.headers.get("accept") || "").includes("text/html");
  if (!acceptsHtml) {
    event.respondWith(
      fetch(event.request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put(event.request, copy));
        }
        return response;
      }).catch(() => caches.match(event.request))
    );
    return;
  }
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request).then(cached => cached || caches.match("./index.html")))
      .then(async response => {
        if (!response) return response;
        const html = await response.text();
        const themedHtml = html.includes("</head>")
          ? html.replace("</head>", `${DARKER_MINT_STYLE}</head>`)
          : html;
        return new Response(themedHtml, {
          status: response.status,
          statusText: response.statusText,
          headers: new Headers(response.headers)
        });
      })
  );
});
