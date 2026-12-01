// Service worker: permite jugar sin conexión. Sube la versión al cambiar archivos.
const CACHE = 'servicio091-v6';
const FILES = ['./', 'index.html', 'style.css', 'js/core.js', 'js/world.js', 'js/entities.js', 'js/encounter.js', 'js/cases.js', 'js/uip.js', 'vendor/three.min.js', 'js/render3d.js', 'js/geo.js', 'js/story.js', 'js/main.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request).then((m) => m || caches.match('index.html'))));
});
