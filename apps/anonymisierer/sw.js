// Service Worker (Vorlage). build.mjs setzt BUILD und ASSETS ein und schreibt sw.js. Nicht von Hand ändern.
const BUILD = '99832c5f129f';
const CACHE = 'anonymisierer-' + BUILD;
const ASSETS = ["./","./index.html","./style.css","./app.js","./core.js","./dom.js","./strings.js","./storage.js","./motion.js","./clip.js","./bus.js","./state.js","./vanish.js","./restore.js","./protect.js","./more.js","./shell.js","./version.js","./manifest.webmanifest","./icon-192.png","./icon-512.png","./apple-touch-icon.png"];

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
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) =>
      hit || fetch(req).catch(() => (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))),
  );
});
