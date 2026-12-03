const VERSION = 'ba1620d20bb2';
const CACHE = `calmpulse-${VERSION}`;
const FILES = ["./","./app.js","./assets/lotus-orb.webp","./icons/apple-touch-icon.png","./icons/icon-192.png","./icons/icon-512.png","./index.html","./lib/analysis.js","./lib/bloom.js","./lib/breathing.js","./lib/chart.js","./lib/checkin.js","./lib/dimmer.js","./lib/greeting.js","./lib/modes.js","./lib/noise.js","./lib/sparks.js","./lib/store.js","./lib/vault.js","./manifest.json","./styles.css"];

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
    (async () => {
      // Nur der Speicher der eigenen Version: ältere Stände dürfen nie in die neue App einlaufen.
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      try {
        return await fetch(req);
      } catch (err) {
        if (req.mode === 'navigate') {
          const home = await cache.match('./index.html');
          if (home) return home;
        }
        throw err;
      }
    })(),
  );
});
