'use strict';
// Offline-Modus: online immer die neueste Fassung, ohne Netz die gespeicherte
const PREFIX = 'loopcrypt-', OLD = 'neongruft-'; // OLD: Speicher unter dem frueheren Namen, wird aufgeraeumt
const CACHE = PREFIX + 'v38';
const FILES = [
  './', './index.html', './style.css', './fight.js', './titans.js', './spriteboss.js', './assets/sprites/hero/shade.png', './assets/sprites/hero/vampire.png', './assets/sprites/hero/cthulhu.png', './assets/sprites/hero/orochi.png', './assets/sprites/hero/anubis.png', './assets/sprites/hero/kunoichi.png', './assets/sprites/hero/raijin.png', './assets/sprites/hero/jackal.png', './assets/sprites/hero/plague.png', './assets/sprites/hero/mecha.png', './assets/sprites/hero/astronaut.png', './assets/sprites/hero/shinigami.png', './assets/sprites/boss/golem.png', './assets/sprites/boss/medusa.png', './assets/sprites/boss/wurm.png', './assets/sprites/boss/pilz.png', './assets/sprites/boss/drache.png', './core.js', './levels.js', './bosses.js', './sprites.js', './heroes.js', './scene.js', './juice.js', './flight.js', './music.js', './show.js', './options.js', './intro.js', './intro-view.js', './game.js', './manifest.webmanifest',
  './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => (k.startsWith(PREFIX) || k.startsWith(OLD)) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
