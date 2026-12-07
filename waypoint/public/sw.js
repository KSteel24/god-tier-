// Cached nur den eigenen Ursprung. Fremdhosts gehen nie durch diesen Worker.
const CACHE = 'waypoint-v2';
const SHELL = ['/', '/manifest.webmanifest', '/icon.svg', '/apple-touch-icon.png', '/icon-192.png', '/icon-512.png', '/world-z4.pmtiles'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

async function ranged(req, res) {
  const m = /bytes=(\d+)-(\d*)/.exec(req.headers.get('range') || '');
  const buf = await res.arrayBuffer();
  const start = Number(m[1]);
  const end = m[2] ? Math.min(Number(m[2]), buf.byteLength - 1) : buf.byteLength - 1;
  return new Response(buf.slice(start, end + 1), { status: 206, headers: {
    'Content-Type': 'application/octet-stream', 'Content-Range': `bytes ${start}-${end}/${buf.byteLength}`, 'Content-Length': String(end - start + 1) } });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/') || url.pathname === '/version.json') return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = req.mode === 'navigate' ? '/' : url.pathname + url.search;
    let hit = await cache.match(key);
    if (hit && !url.pathname.endsWith('.pmtiles')) {
      // Alt sofort zeigen, im Hintergrund erneuern: das nächste Öffnen hat die neue Fassung.
      e.waitUntil(fetch(req).then((r) => (r.ok && r.status === 200 ? cache.put(key, r) : undefined)).catch(() => {}));
    }
    if (!hit) {
      try {
        const res = await fetch(req.headers.has('range') ? new Request(req.url) : req);
        if (res.ok && res.status === 200) cache.put(key, res.clone());
        hit = res;
      } catch { return hit || Response.error(); }
    }
    return req.headers.has('range') && /^bytes=/.test(req.headers.get('range')) && hit.status === 200 ? ranged(req, hit.clone()) : hit;
  })());
});

// Auf Wunsch der Seite (Update-Hinweis): neue Startseite und ihre Dateien frisch ins Netz holen und cachen, dann antworten.
self.addEventListener('message', (e) => {
  if (!e.data || e.data.type !== 'REFRESH_SHELL') return;
  const port = e.ports && e.ports[0];
  e.waitUntil((async () => {
    try {
      const cache = await caches.open(CACHE);
      const res = await fetch('/', { cache: 'reload' });
      if (res.ok && res.status === 200) {
        const html = await res.clone().text();
        await cache.put('/', res);
        const assets = [...new Set(html.match(/\/assets\/[A-Za-z0-9._-]+/g) || [])];
        await Promise.all(assets.map(async (a) => {
          if (await cache.match(a)) return;
          const r = await fetch(a);
          if (r.ok && r.status === 200) await cache.put(a, r);
        }));
      }
    } catch { /* offline oder Fehler: die Seite lädt nach der Frist trotzdem neu */ }
    if (port) port.postMessage('done');
  })());
});
