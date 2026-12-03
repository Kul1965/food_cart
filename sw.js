const CACHE = "babita-food-cart-v16";
const ASSETS = ["./", "./index.html", "./chat.html", "./admin.html", "./image-utils.js", "./firebase-config.js", "./supabase-config.js", "./manifest.webmanifest"];

const NAV_STYLE = `<style id="babita-shared-navbar">body{padding-top:68px!important}.babita-navbar{height:68px;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:0 max(18px,calc((100vw - 1100px)/2));position:fixed;top:0;left:0;right:0;z-index:1000;background:rgba(11,23,20,.96);border-bottom:1px solid #497a64;backdrop-filter:blur(12px)}.nav-brand,.nav-links a{display:flex;align-items:center;text-decoration:none;color:#e5f4ec}.nav-brand{gap:9px;font-weight:900}.nav-logo{width:36px;height:36px;border-radius:12px;display:grid;place-items:center;background:#8de2b9;color:#17352b}.nav-links{display:flex;gap:8px}.nav-links a{font-size:13px;font-weight:800;padding:9px 11px;border-radius:10px}.nav-links a:hover{background:#285b48}@media(max-width:480px){body{padding-top:60px!important}.babita-navbar{height:60px;padding:0 10px}.nav-links a{padding:8px 6px;font-size:12px}.nav-brand-text{display:none}}</style>`;
const NAV_HTML = `<nav class="babita-navbar" id="babitaSharedNavbar" aria-label="Main navigation"><a class="nav-brand" href="./"><span class="nav-logo">🍴</span><span class="nav-brand-text">Babita Food Cart</span></a><div class="nav-links"><a href="./">Menu</a><a href="./chat.html">Chat</a><a href="./admin.html">Admin</a></div></nav>`;
const NAV_SCRIPT = `<script>(()=>{document.addEventListener('DOMContentLoaded',()=>{if(document.getElementById('babitaSharedNavbar'))return;document.head.insertAdjacentHTML('beforeend',${JSON.stringify(NAV_STYLE)});document.body.insertAdjacentHTML('afterbegin',${JSON.stringify(NAV_HTML)})})})();</script>`;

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
    const copy = response.clone();
    const text = await response.text();
    const headMatch = /<\/head>/i.test(text);
    const bodyMatch = /<\/body>/i.test(text);
    const withNavbar = (headMatch ? text.replace(/<\/head>/i, NAV_SCRIPT + "</head>") : text + NAV_SCRIPT)
      .replace(/<\/body>/i, "</body>");
    const injected = new Response(withNavbar, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers
    });
    caches.open(CACHE).then(cache => cache.put(event.request, copy));
    return injected;
  }).catch(() => caches.match(event.request)));
});
