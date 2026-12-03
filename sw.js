const CACHE = "babita-food-cart-v9";
const ASSETS = ["./", "./index.html", "./chat.html", "./firebase-config.js", "./manifest.webmanifest"];
const THEME_STYLE = `
<style id="food-cart-mint-cards">
  :root { --cream:#0b1714 !important; --text:#e5f4ec !important; --card:#285b48 !important; --border:#497a64 !important; --mint-pale:#d7f2e4 !important; --shadow:0 12px 28px rgba(0,0,0,.24),0 4px 8px rgba(0,0,0,.16),inset 0 1px 0 rgba(255,255,255,.13) !important; }
  body { background:radial-gradient(circle at top,#183b30 0,#0b1714 43%,#0b1714 100%) !important; color:#e5f4ec !important; }
  [data-theme="dark"] { --cream:#0b1714 !important; --text:#e5f4ec !important; --card:#285b48 !important; --border:#497a64 !important; --mint-pale:#d7f2e4 !important; }
  [data-theme="dark"] body { background:radial-gradient(circle at top,#183b30 0,#0b1714 43%,#0b1714 100%) !important; color:#e5f4ec !important; }
  [data-theme="light"] { --cream:#edf8f2 !important; --text:#17352b !important; --card:#c9eedb !important; --border:#9bd2b5 !important; --mint-pale:#e1f6e9 !important; }
  [data-theme="light"] body { background:radial-gradient(circle at top,#c4e8d4 0,#edf8f2 48%,#edf8f2 100%) !important; color:#17352b !important; }
  header { background:linear-gradient(135deg,#83c9a9,#5bad8a) !important; color:#103326 !important; }
  [data-theme="dark"] header { background:linear-gradient(135deg,#205d4b,#14382e) !important; color:#effff6 !important; }
  .item,.panel,.order { background:linear-gradient(145deg,#34745b,#285b48) !important; border-color:#497a64 !important; color:#effff6 !important; box-shadow:0 13px 26px rgba(0,0,0,.25),0 5px 9px rgba(0,0,0,.17),inset 0 1px 0 rgba(255,255,255,.12) !important; }
  [data-theme="light"] .item,[data-theme="light"] .panel,[data-theme="light"] .order { background:linear-gradient(145deg,#dcf6e7,#bfe6d0) !important; border-color:#9bd2b5 !important; color:#17352b !important; box-shadow:0 13px 26px rgba(45,130,103,.16),0 5px 9px rgba(45,130,103,.10),inset 0 1px 0 rgba(255,255,255,.8) !important; }
  h2,.price,.total { color:#8de2b9 !important; }
  [data-theme="light"] h2,[data-theme="light"] .price,[data-theme="light"] .total { color:#238c70 !important; }
  input,textarea,select { background:#10251c !important; color:#e5f4ec !important; border-color:#497a64 !important; }
  [data-theme="light"] input,[data-theme="light"] textarea,[data-theme="light"] select { background:#f7fffa !important; color:#17352b !important; border-color:#9bd2b5 !important; }
  .secondary { background:#d7f2e4 !important; color:#174b39 !important; }
  .cart-row { border-color:#497a64 !important; }
  [data-theme="light"] .cart-row { border-color:#9bd2b5 !important; }
</style>`;
const CHAT_NAV_STYLE = `
<style id="chat-dashboard-style">
  .nav .dashboard-link{display:inline-flex;align-items:center;gap:6px;background:linear-gradient(145deg,#79ddb4,#358e70)!important;color:#082116!important;border:1px solid #8de2b9!important;box-shadow:0 5px 14px rgba(61,187,142,.22);font-weight:800}
  .nav .dashboard-link:hover{background:linear-gradient(145deg,#8de7bf,#299b73)!important;color:#082116!important;transform:translateY(-1px)}
  @media(max-width:760px){.nav .dashboard-link{padding:8px 9px!important}}
</style>`;
const CHAT_NAV_SCRIPT = `<script>(()=>{document.addEventListener('DOMContentLoaded',()=>{const nav=document.querySelector('.nav');if(!nav||nav.querySelector('.dashboard-link'))return;const link=document.createElement('a');link.className='dashboard-link';link.href='./';link.setAttribute('aria-label','Return to dashboard');link.innerHTML='‹ Return to Dashboard';nav.insertBefore(link,nav.firstChild);});})();</script>`;
const DARK_BOOT = `<script>(()=>{if(!localStorage.getItem('babitaDarkUpgradeV1')){localStorage.setItem('babitaTheme','dark');localStorage.setItem('babitaDarkUpgradeV1','1')}})();</script>`;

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
    event.respondWith(fetch(event.request).then(response => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE).then(cache => cache.put(event.request, copy));
      }
      return response;
    }).catch(() => caches.match(event.request)));
    return;
  }
  event.respondWith(fetch(event.request).catch(() => caches.match(event.request).then(cached => cached || caches.match("./index.html"))).then(async response => {
    if (!response) return response;
    const html = await response.text();
    const isChat = new URL(event.request.url).pathname.endsWith("/chat.html");
    let output = isChat ? html : html.replace("</head>", `${DARK_BOOT}${THEME_STYLE}</head>`);
    if (isChat) output = output.replace("</head>", `${CHAT_NAV_STYLE}</head>`).replace("</body>", `${CHAT_NAV_SCRIPT}</body>`);
    return new Response(output, {status: response.status, statusText: response.statusText, headers: new Headers(response.headers)});
  }));
});
