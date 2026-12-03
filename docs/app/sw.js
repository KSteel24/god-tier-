const VERSION = 'f96ff70970ad';
const CACHE = `calmpulse-${VERSION}`;
const FILES = ["./","./app.js","./assets/lotus-orb.webp","./icons/apple-touch-icon.png","./icons/icon-192.png","./icons/icon-512.png","./index.html","./lib/analysis.js","./lib/bloom.js","./lib/breathing.js","./lib/chart.js","./lib/checkin.js","./lib/greeting.js","./lib/store.js","./manifest.json","./styles.css"];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('calmpulse-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      if (req.mode === 'navigate') return caches.match('./index.html');
      return fetch(req);
    }),
  );
});
