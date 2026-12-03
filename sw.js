const CACHE = "babita-food-cart-v11";
const ASSETS = ["./", "./index.html", "./chat.html", "./firebase-config.js", "./manifest.webmanifest"];

const SHARED_NAV_STYLE = `
<style id="babita-shared-navbar">
  body { padding-top:68px !important; }
  .babita-navbar { height:68px; display:flex; align-items:center; justify-content:space-between; gap:16px; padding:0 max(18px,calc((100vw - 1100px)/2)); position:fixed; top:0; left:0; right:0; z-index:99998; box-sizing:border-box; background:rgba(11,23,20,.96); border-bottom:1px solid #315347; backdrop-filter:blur(16px); color:#e5f4ec; box-shadow:0 8px 24px rgba(0,0,0,.20); font-family:Arial,sans-serif; }
  .babita-navbar .nav-brand { display:flex; align-items:center; gap:9px; color:#effff6; text-decoration:none; font-size:18px; font-weight:800; white-space:nowrap; }
  .babita-navbar .nav-logo { width:38px; height:38px; display:grid; place-items:center; border-radius:12px; background:linear-gradient(145deg,#79ddb4,#358e70); color:#082116; box-shadow:0 5px 14px rgba(61,187,142,.25); }
  .babita-navbar .nav-links { display:flex; align-items:center; gap:7px; }
  .babita-navbar .nav-links a { display:inline-flex; align-items:center; justify-content:center; min-height:38px; padding:8px 12px; border-radius:11px; color:#b4cbbf; text-decoration:none; font-weight:750; white-space:nowrap; }
  .babita-navbar .nav-links a:hover,.babita-navbar .nav-links a.active { background:#17382d; color:#8de2b9; box-shadow:inset 0 0 0 1px #3d6655; }
  .babita-navbar .nav-links a.dashboard { background:linear-gradient(145deg,#79ddb4,#358e70); color:#082116; box-shadow:0 5px 14px rgba(61,187,142,.20); }
  @media(max-width:650px){ body{padding-top:60px!important}.babita-navbar{height:60px;padding:0 10px}.babita-navbar .nav-brand{font-size:14px}.babita-navbar .nav-logo{width:34px;height:34px}.babita-navbar .nav-links{gap:2px}.babita-navbar .nav-links a{min-height:34px;padding:7px 8px;font-size:12px}.babita-navbar .nav-brand-text{display:none} }
</style>`;

const SHARED_NAV_HTML = `
<nav class="babita-navbar" id="babitaSharedNavbar" aria-label="Main navigation">
  <a class="nav-brand" href="./"><span class="nav-logo">🍴</span><span class="nav-brand-text">Babita Food Cart</span></a>
  <div class="nav-links"><a class="dashboard" href="./">Dashboard</a><a class="menu-link" href="./#menu">Menu</a><a class="chat-link" href="./chat.html">Chat</a></div>
</nav>`;

const SHARED_NAV_SCRIPT = `<script>(()=>{document.addEventListener('DOMContentLoaded',()=>{if(document.getElementById('babitaSharedNavbar'))return;document.body.insertAdjacentHTML('afterbegin',${JSON.stringify(SHARED_NAV_HTML)});const path=location.pathname.toLowerCase();document.querySelectorAll('.babita-navbar .nav-links a').forEach(a=>a.classList.remove('active'));if(path.endsWith('/chat.html'))document.querySelector('.babita-navbar .chat-link')?.classList.add('active');else if(location.hash==='#menu')document.querySelector('.babita-navbar .menu-link')?.classList.add('active');else document.querySelector('.babita-navbar .dashboard')?.classList.add('active');window.addEventListener('hashchange',()=>{document.querySelectorAll('.babita-navbar .nav-links a').forEach(a=>a.classList.remove('active'));if(location.hash==='#menu')document.querySelector('.babita-navbar .menu-link')?.classList.add('active');else document.querySelector('.babita-navbar .dashboard')?.classList.add('active')});});})();</script>`;

const PAGE_THEME_STYLE = `
<style id="babita-page-theme">
  :root { --cream:#0b1714 !important; --text:#e5f4ec !important; --card:#285b48 !important; --border:#497a64 !important; --mint-pale:#d7f2e4 !important; }
  body { background:radial-gradient(circle at top,#183b30 0,#0b1714 43%,#0b1714 100%) !important; color:#e5f4ec !important; }
  header:not(.topbar){ background:linear-gradient(135deg,#205d4b,#14382e) !important; color:#effff6 !important; }
  .item,.panel,.order{ background:linear-gradient(145deg,#34745b,#285b48)!important;border-color:#497a64!important;color:#effff6!important;box-shadow:0 13px 26px rgba(0,0,0,.25),0 5px 9px rgba(0,0,0,.17),inset 0 1px 0 rgba(255,255,255,.12)!important; }
  h2,.price,.total{color:#8de2b9!important}
  input,textarea,select{background:#10251c!important;color:#e5f4ec!important;border-color:#497a64!important}
  .secondary{background:#d7f2e4!important;color:#174b39!important}
  .cart-row{border-color:#497a64!important}
</style>`;

const CHAT_CLEAN_STYLE = `
<style id="chat-single-navbar">
  body.chat-page-clean .topbar { display:none !important; }
  body.chat-page-clean { padding-top:68px !important; }
  body.chat-page-clean .layout { margin-top:18px !important; height:calc(100vh - 104px) !important; }
  @media(max-width:650px){ body.chat-page-clean{padding-top:60px!important}.layout{height:calc(100dvh - 78px)!important;margin-top:8px!important} }
</style>`;

const CHAT_CLEAN_SCRIPT = `<script>document.documentElement.classList.add('chat-page-clean');document.addEventListener('DOMContentLoaded',()=>document.body.classList.add('chat-page-clean'));</script>`;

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
    const url = new URL(event.request.url);
    const html = await response.text();
    const isChat = url.pathname.endsWith("/chat.html");
    let output = html;

    if (!output.includes('id="babita-shared-navbar"')) {
      output = output.replace("</head>", `${SHARED_NAV_STYLE}${PAGE_THEME_STYLE}${isChat ? CHAT_CLEAN_STYLE : ""}</head>`);
      output = output.replace("</body>", `${isChat ? CHAT_CLEAN_SCRIPT : ""}${SHARED_NAV_SCRIPT}</body>`);
    }

    return new Response(output, { status: response.status, statusText: response.statusText, headers: new Headers(response.headers) });
  }));
});
