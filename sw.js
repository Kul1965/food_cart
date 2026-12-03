const CACHE = "babita-food-cart-v19";
const ASSETS = ["./", "./index.html", "./chat.html", "./admin.html", "./recipes.html", "./image-utils.js", "./firebase-config.js", "./supabase-config.js", "./manifest.webmanifest"];

const NAV_STYLE = `<style id="babita-shared-navbar-style">body{padding-top:76px!important}.babita-navbar{height:64px;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:0 max(16px,calc((100vw - 1100px)/2));position:fixed;top:0;left:0;right:0;z-index:9999;background:rgba(11,23,20,.97);border-bottom:1px solid #497a64;backdrop-filter:blur(12px);font:14px system-ui,Arial}.babita-navbar a{color:#e5f4ec;text-decoration:none;font-weight:800;padding:9px 11px;border-radius:9px}.babita-navbar a:hover{background:#285b48}.babita-navbar .brand{color:#8de2b9;font-size:16px}.babita-navbar .links{display:flex;gap:4px}@media(max-width:480px){body{padding-top:64px!important}.babita-navbar{height:56px;padding:0 6px;gap:2px}.babita-navbar a{font-size:12px;padding:8px 7px}.babita-navbar .brand{font-size:13px}}</style>`;
const NAV_HTML = `<nav class="babita-navbar" id="babitaSharedNavbar" aria-label="Main navigation"><a class="brand" href="./">🍴 Babita Food Cart</a><div class="links"><a href="./">Menu</a><a href="./recipes.html">Recipes</a><a href="./chat.html">Chat</a><a href="./admin.html">Admin</a></div></nav>`;

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)))));
  self.clients.claim();
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const acceptsHtml = (event.request.headers.get("accept") || "").includes("text/html");
  if (!acceptsHtml) {
    event.respondWith(fetch(event.request).catch(() => caches.match(event.request)));
    return;
  }

  event.respondWith(fetch(event.request).then(async response => {
    if (!response.ok) throw new Error("Page unavailable");
    const pageUrl = new URL(event.request.url);
    const isChatPage = /\/chat\.html$/.test(pageUrl.pathname);
    const html = await response.text();
    let output = html;

    // Chat already has its own navigation. Add shared navigation to the other pages.
    if (!isChatPage && !/id=["']babitaSharedNavbar["']/.test(html)) {
      output = output.replace(/<\/head>/i, NAV_STYLE + "</head>");
      output = output.replace(/<body([^>]*)>/i, `<body$1>${NAV_HTML}`);
    }

    const headers = new Headers(response.headers);
    headers.delete("content-length");
    headers.delete("content-encoding");
    headers.delete("etag");
    headers.set("content-type", "text/html; charset=utf-8");
    const updated = new Response(output, { status: response.status, statusText: response.statusText, headers });
    event.waitUntil(caches.open(CACHE).then(cache => cache.put(event.request, updated.clone())));
    return updated;
  }).catch(async () => {
    const cached = await caches.match(event.request);
    return cached || Response.error();
  }));
});
