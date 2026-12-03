const CACHE = "babita-food-cart-v18";
const ASSETS = ["./", "./index.html", "./chat.html", "./admin.html", "./recipes.html", "./image-utils.js", "./supabase-config.js", "./manifest.webmanifest"];
const NAV_HTML = `<nav class="babita-navbar" id="babitaSharedNavbar"><a href="./">🍴 Babita</a><a href="./recipes.html">Recipes</a><a href="./chat.html">Chat</a><a href="./admin.html">Admin</a></nav>`;

self.addEventListener("install", e => {e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)));self.skipWaiting()});
self.addEventListener("activate", e => {e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))));self.clients.claim()});
self.addEventListener("fetch", e => {
  if(e.request.method!=="GET")return;
  if((e.request.headers.get("accept")||"").includes("text/html")){e.respondWith(fetch(e.request).then(r=>{if(r.ok)caches.open(CACHE).then(c=>c.put(e.request,r.clone()));return r}).catch(()=>caches.match(e.request)));}
  else e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)));
});
