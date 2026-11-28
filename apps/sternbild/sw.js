// Service Worker (Vorlage). build.mjs setzt BUILD und ASSETS ein und schreibt sw.js. Nicht von Hand ändern.
const BUILD = 'dc9d7f918429';
const CACHE = 'sternbild-' + BUILD;
const ASSETS = ["./","./index.html","./style.css","./app.js","./atlas.js","./bus.js","./cele.js","./confirm.js","./dates.js","./detail.js","./dom.js","./edit.js","./feedback.js","./files.js","./habits.js","./ical.js","./moon.js","./more.js","./motion.js","./settings.js","./share.js","./shell.js","./sky.js","./skyfx.js","./sound.js","./starview.js","./state.js","./storage.js","./strings.js","./today.js","./version.js","./manifest.webmanifest","./icon-192.png","./icon-512.png","./apple-touch-icon.png"];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('sternbild-') && k !== CACHE).map((k) => caches.delete(k))))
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
