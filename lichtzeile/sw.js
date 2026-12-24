// Netz zuerst (Updates kommen an), sonst Cache (offline)
const CACHE = 'lichtzeile-5';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'core.js', 'db.js', 'manifest.webmanifest',
  'fonts/courier-prime.woff2', 'fonts/courier-prime-ext.woff2', 'icons/180.png', 'icons/192.png', 'icons/512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('lichtzeile-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((res) => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy))); }
    return res;
  }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || (await caches.match('index.html'))));
});
