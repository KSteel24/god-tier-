// Service Worker: cacht nur unveränderliche Assets, nie /api/* und nie Kartenkacheln.
const CACHE = "reiseplaner-static-v1";
// Basispfad aus dem Registrierungsbereich (leer bei Betrieb an der Wurzel, sonst z. B. "/god-tier-").
const BASE = new URL(self.registration.scope).pathname.replace(/\/$/, "");
// Lokaler Modus (Registrierung mit ?local=1): die App-Shell wird für den Offline-Start gecacht.
const LOCAL = new URL(self.location.href).search.includes("local=1");
const PRECACHE = [BASE + "/offline.html", BASE + "/icons/icon-192.png", BASE + "/icons/icon-512.png", ...(LOCAL ? [BASE + "/"] : [])];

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
  if (url.origin !== self.location.origin || url.pathname.startsWith(BASE + "/api/")) return;

  if (url.pathname.startsWith(BASE + "/_next/static/") || url.pathname.startsWith(BASE + "/icons/")) {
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
            if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(BASE + "/", copy)); }
            return res;
          })
          .catch(() => caches.match(BASE + "/").then((hit) => hit || caches.match(BASE + "/offline.html"))),
      );
      return;
    }
    event.respondWith(fetch(req).catch(() => caches.match(BASE + "/offline.html")));
  }
});
