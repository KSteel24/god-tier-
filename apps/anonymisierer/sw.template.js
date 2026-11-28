// Service Worker (Vorlage). build.mjs setzt BUILD und ASSETS ein und schreibt sw.js. Nicht von Hand ändern.
const BUILD = '__BUILD__';
const CACHE = 'anonymisierer-' + BUILD;
const ASSETS = __ASSETS__;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('anonymisierer-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Nur eigene GET-Anfragen, zuerst aus dem Zwischenspeicher. Nichts anderes wird je geholt.
// Die Fristenpost liegt im Unterordner und hat einen eigenen Service Worker: Ihre Seiten gehören nie zu dieser App.
const OTHER_APPS = ['./fristenpost/', './sternbild/', './flow/', './cairn/'].map((p) => new URL(p, self.registration.scope).pathname);

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || OTHER_APPS.some((p) => url.pathname.startsWith(p))) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) =>
      hit || fetch(req).catch(() => (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))),
  );
});
