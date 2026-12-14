#!/usr/bin/env python3
"""Baut aus apps/register ein einzelnes Cloudflare-Worker-Modul (kostenlos, workers.dev).
Aufruf: python3 -B deploy/build-worker.py <ausgabe.js>
Hochladen (Token wird vom Proxy eingesetzt, hier nie im Klartext):
  curl -X PUT https://api.cloudflare.com/client/v4/accounts/<ACCOUNT>/workers/scripts/register \
    -H "Authorization: Bearer <TOKEN>" -F 'metadata={"main_module":"worker.js","compatibility_date":"2026-12-01"};type=application/json' \
    -F 'worker.js=@<ausgabe.js>;type=application/javascript+module'
"""
import base64, json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKIP = {'tests', 'deploy', 'README.md', '_headers'}
CT = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
      '.webmanifest': 'application/manifest+json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png'}
files = {}
for d, dirs, fs in os.walk(ROOT):
    dirs[:] = [x for x in dirs if x not in SKIP]
    for f in fs:
        if f in SKIP: continue
        p = os.path.join(d, f)
        files['/' + os.path.relpath(p, ROOT)] = {'t': CT[os.path.splitext(f)[1]], 'b': base64.b64encode(open(p, 'rb').read()).decode()}
TEMPLATE = r'''const FILES = __FILES__;
const SEC = {
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin', 'X-Robots-Tag': 'noindex, nofollow', 'Strict-Transport-Security': 'max-age=31536000'
};
const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
export default {
  async fetch(req) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Method Not Allowed', { status: 405, headers: SEC });
    let p = new URL(req.url).pathname; if (p === '/') p = '/index.html';
    const f = FILES[p];
    if (!f) return new Response('Nicht gefunden', { status: 404, headers: SEC });
    const nc = p === '/index.html' || p === '/sw.js';
    return new Response(req.method === 'HEAD' ? null : bytes(f.b), { headers: { ...SEC, 'Content-Type': f.t, 'Cache-Control': nc ? 'no-cache' : 'public, max-age=3600' } });
  }
};
'''
open(sys.argv[1], 'w').write(TEMPLATE.replace('__FILES__', json.dumps(files)))
print(len(files), 'Dateien')
