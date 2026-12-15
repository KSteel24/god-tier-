/* Nota Service Worker: Hülle offline. Bei jeder Auslieferung CACHE erhöhen, dann räumt "activate" den alten Cache ab. */
const CACHE = "nota-v8";
const FILES = [
  "./", "index.html", "boot.js", "style.css", "app.js", "store.js", "cover-svg.js", "haptics.js",
  "core/notes.js", "core/library.js", "core/cover.js", "core/ablage.js", "core/gesture.js", "core/remind.js",
  "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png", "maskable-512.png", "apple-touch-icon.png",
];

self.addEventListener("install", (e) => {
  // Kein skipWaiting: eine neue Version wartet, bis die Seite "LADEN" bestätigt (SKIP_WAITING).
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("nota-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (e) => {
  if (e.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req).catch(() => (req.mode === "navigate" ? caches.match("index.html") : Response.error()));
    }),
  );
});
