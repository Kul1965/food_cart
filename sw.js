const CACHE = "babita-food-cart-v15";
const ASSETS = ["./", "./index.html", "./chat.html", "./admin.html", "./image-utils.js", "./firebase-config.js", "./supabase-config.js", "./manifest.webmanifest"];

self.addEventListener("install", event => { event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS))); self.skipWaiting(); });
self.addEventListener("activate", event => { event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))); self.clients.claim(); });
self.addEventListener("fetch", event => { if (event.request.method !== "GET") return; const html = (event.request.headers.get("accept") || "").includes("text/html"); if (!html) { event.respondWith(fetch(event.request).catch(() => caches.match(event.request))); return; } event.respondWith(fetch(event.request).then(response => { if (response.ok) caches.open(CACHE).then(cache => cache.put(event.request, response.clone())); return response; }).catch(() => caches.match(event.request).then(cached => cached || new Response("Offline", { headers: { "Content-Type": "text/plain" } })))); });
