// Automatisch erzeugt von build-sw.mjs. Nicht von Hand ändern.
const VERSION = "8c21383d70c0";
const CACHE = 'heldenfunke-' + VERSION;
const FILES = [
  "./",
  "icon-180.png",
  "icon-192.png",
  "icon-512.png",
  "icon.svg",
  "index.html",
  "manifest.webmanifest",
  "src/audio.js",
  "src/collide.js",
  "src/combat.js",
  "src/enemies.js",
  "src/floor.js",
  "src/heroes.js",
  "src/input.js",
  "src/items.js",
  "src/main.js",
  "src/menu.js",
  "src/packs/herkules.js",
  "src/patterns.js",
  "src/render.js",
  "src/rng.js",
  "src/room.js",
  "src/sim.js",
  "src/sprites.js",
  "src/store.js",
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('heldenfunke-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request)));
});
