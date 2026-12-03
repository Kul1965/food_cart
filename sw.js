const CACHE = "babita-food-cart-v7";
const ASSETS = ["./", "./index.html", "./chat.html", "./firebase-config.js", "./manifest.webmanifest"];
const DARK_NAV_STYLE = `
<style id="food-cart-dark-navigation">
  :root { --cream:#0b1714 !important; --text:#e5f4ec !important; --card:#13231e !important; --border:#294638 !important; --mint-pale:#17382d !important; }
  body { background:radial-gradient(circle at top,#173b30 0,#0b1714 43%,#0b1714 100%) !important; color:#e5f4ec !important; }
  [data-theme="dark"] body { background:radial-gradient(circle at top,#173b30 0,#0b1714 43%,#0b1714 100%) !important; }
  header { background:linear-gradient(135deg,#205d4b,#14382e) !important; color:#effff6 !important; }
  .item,.panel,.order { background:#13231e !important; border-color:#294638 !important; color:#e5f4ec !important; }
  h2,.price,.total { color:#8de2b9 !important; }
  input,textarea,select { background:#0d1d18 !important; color:#e5f4ec !important; border-color:#315547 !important; }
  .secondary { background:#17382d !important; color:#c8f2dc !important; }
  .cart-row { border-color:#294638 !important; }
  .food-cart-chat-link { position:fixed;right:18px;bottom:18px;z-index:99999;padding:13px 18px;border-radius:999px;background:linear-gradient(145deg,#7ce2b4,#36ad7e);color:#082116!important;font:bold 14px Arial,sans-serif;text-decoration:none!important;box-shadow:0 8px 22px #0008,0 4px 0 #267f67; }
  .food-cart-chat-link:hover { transform:translateY(-2px); }
  @media(max-width:480px){.food-cart-chat-link{right:12px;bottom:78px;padding:11px 14px}}
</style>`;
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
      if (response.ok) { const copy=response.clone(); caches.open(CACHE).then(cache=>cache.put(event.request,copy)); }
      return response;
    }).catch(()=>caches.match(event.request)));
    return;
  }
  event.respondWith(fetch(event.request).catch(()=>caches.match(event.request).then(cached=>cached||caches.match("./index.html"))).then(async response=>{
    if(!response)return response;
    const html=await response.text();
    const isChat=new URL(event.request.url).pathname.endsWith("/chat.html");
    let output=html;
    if(!isChat){
      output=output.replace("</head>",`${DARK_BOOT}${DARK_NAV_STYLE}</head>`);
      const chatLink='<a class="food-cart-chat-link" href="./chat.html" aria-label="Chat with Babita support">💬 Chat with us</a>';
      if(output.includes("</body>"))output=output.replace("</body>",`${chatLink}</body>`);
    }
    return new Response(output,{status:response.status,statusText:response.statusText,headers:new Headers(response.headers)});
  }));
});
