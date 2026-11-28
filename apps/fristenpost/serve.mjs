// Kleiner lokaler Webserver für Entwicklung und Tests. Nur 127.0.0.1, nur Lesen, kein Verzeichnis außerhalb.
// Aufruf: node serve.mjs [Port]   (Standard 8080), dann http://localhost:8080 öffnen.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.json': 'application/json' };
const root = dirname(fileURLToPath(import.meta.url));

export function startServer(port = 0) {
  const server = createServer(async (req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const file = normalize(join(root, path === '/' ? 'index.html' : path));
      if (!file.startsWith(root + sep) || /(^|[\\/])(test|node_modules|\.)/.test(file.slice(root.length)) || file.endsWith('.template.js')) { res.writeHead(404).end('nicht gefunden'); return; }
      const body = await readFile(file);
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' }).end(body);
    } catch { res.writeHead(404).end('nicht gefunden'); }
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const s = await startServer(Number(process.argv[2]) || 8080);
  console.log(`läuft auf http://localhost:${s.address().port}`);
}
