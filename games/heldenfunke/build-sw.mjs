// Erzeugt sw.js: Dateiliste und Version (SHA-256 über Pfade und Inhalte). Aufruf: node build-sw.mjs
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const SKIP = new Set(['tests', 'node_modules', 'sw.js', 'build-sw.mjs']);

export function buildVersion(files) {
  const h = createHash('sha256');
  for (const path of [...files.keys()].sort()) { h.update(path); h.update('\0'); h.update(files.get(path)); h.update('\0'); }
  return h.digest('hex').slice(0, 12);
}

export function listFiles(root) {
  const out = new Map();
  const walk = (dir) => {
    for (const name of readdirSync(dir).sort()) {
      if (SKIP.has(name) || name.startsWith('.')) continue;
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else out.set(relative(root, full).split(sep).join('/'), new Uint8Array(readFileSync(full)));
    }
  };
  walk(root);
  return out;
}

export function renderWorker(files) {
  const list = ['./', ...[...files.keys()].sort()].map((f) => `  ${JSON.stringify(f)},`).join('\n');
  return `// Automatisch erzeugt von build-sw.mjs. Nicht von Hand ändern.
const VERSION = ${JSON.stringify(buildVersion(files))};
const CACHE = 'heldenfunke-' + VERSION;
const FILES = [
${list}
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
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL('.', import.meta.url));
  writeFileSync(join(root, 'sw.js'), renderWorker(listFiles(root)));
  console.log('sw.js geschrieben');
}
