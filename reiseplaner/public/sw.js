// Service Worker: cacht nur unveränderliche Assets, nie /api/* und nie Kartenkacheln.
const CACHE = "reiseplaner-static-v1";
// Lokaler Modus (Registrierung mit ?local=1): die App-Shell wird für den Offline-Start gecacht.
const LOCAL = new URL(self.location.href).search.includes("local=1");
const PRECACHE = ["/offline.html", "/icons/icon-192.png", "/icons/icon-512.png", ...(LOCAL ? ["/"] : [])];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      })),
    );
    return;
  }

  if (req.mode === "navigate") {
    if (LOCAL) {
      event.respondWith(
        fetch(req)
          .then((res) => {
            if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put("/", copy)); }
            return res;
          })
          .catch(() => caches.match("/").then((hit) => hit || caches.match("/offline.html"))),
      );
      return;
    }
    event.respondWith(fetch(req).catch(() => caches.match("/offline.html")));
  }
});
