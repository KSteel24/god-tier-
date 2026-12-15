#!/usr/bin/env python3
"""Baut aus apps/nota ein einzelnes Cloudflare-Worker-Modul (Free-Plan, workers.dev).

Aufruf:  python3 -B deploy/build-worker.py worker.js   (Dateiname muss "worker.js" heißen, passend zu main_module)
Die Sicherheits-Header kommen aus ../_headers (Block "/*"), damit es nur eine Quelle gibt.
Hochladen (der Token wird vom Proxy eingesetzt, nie im Klartext hier):
  curl -X PUT https://api.cloudflare.com/client/v4/accounts/<ACCOUNT>/workers/scripts/nota \
    -F 'metadata={"main_module":"worker.js","compatibility_date":"2026-12-01"};type=application/json' \
    -F 'worker.js=@worker.js;type=application/javascript+module'
  curl -X POST .../accounts/<ACCOUNT>/workers/scripts/nota/subdomain -d '{"enabled":true,"previews_enabled":false}'
Danach in sw.js die Cache-Nummer erhöhen, damit Geräte die neue Version holen.
"""
import base64
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKIP_DIRS = {"tests", "deploy", "tools", "node_modules", ".git"}
SKIP_FILES = {"README.md", "_headers", "package.json", ".DS_Store"}
TYPES = {
    ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
    ".webmanifest": "application/manifest+json; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png",
}


def security_headers():
    """Liest den Block '/*' aus _headers: eingerückte Zeilen 'Name: Wert'."""
    headers, inside = {}, False
    for line in open(os.path.join(ROOT, "_headers"), encoding="utf-8").read().splitlines():
        if not line.strip():
            continue
        if not line.startswith((" ", "\t")):
            inside = line.strip() == "/*"
            continue
        if inside and ":" in line:
            name, value = line.strip().split(":", 1)
            headers[name.strip()] = value.strip()
    if "Content-Security-Policy" not in headers:
        sys.exit("_headers: Block /* ohne Content-Security-Policy")
    headers["Strict-Transport-Security"] = "max-age=31536000"
    return headers


def collect(skip=None):
    files = {}
    for folder, dirs, names in os.walk(ROOT):
        dirs[:] = sorted(d for d in dirs if d not in SKIP_DIRS)
        for name in sorted(names):
            if name in SKIP_FILES:
                continue
            ext = os.path.splitext(name)[1]
            if ext not in TYPES:
                sys.exit(f"Unbekannter Dateityp, bitte erlauben oder ausschließen: {name}")
            path = os.path.join(folder, name)
            if skip and os.path.realpath(path) == skip:
                continue
            key = "/" + os.path.relpath(path, ROOT).replace(os.sep, "/")
            files[key] = {"t": TYPES[ext], "b": base64.b64encode(open(path, "rb").read()).decode()}
    return files


TEMPLATE = r"""const FILES = __FILES__;
const SEC = __SEC__;
const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
export default {
  async fetch(req) {
    if (req.method !== "GET" && req.method !== "HEAD") return new Response("Method Not Allowed", { status: 405, headers: SEC });
    let p = new URL(req.url).pathname;
    if (p === "/") p = "/index.html";
    if (!Object.hasOwn(FILES, p)) return new Response("Nicht gefunden", { status: 404, headers: SEC });
    const f = FILES[p];
    // no-cache überall: der Vorab-Cache des Service Workers darf nie veraltete Dateien aus dem HTTP-Cache ziehen.
    return new Response(req.method === "HEAD" ? null : bytes(f.b), { headers: { ...SEC, "Content-Type": f.t, "Cache-Control": "no-cache" } });
  },
};
"""

if len(sys.argv) != 2:
    sys.exit(__doc__)
files = collect(os.path.realpath(sys.argv[1]))
out = TEMPLATE.replace("__FILES__", json.dumps(files, sort_keys=True)).replace("__SEC__", json.dumps(security_headers()))
open(sys.argv[1], "w", encoding="utf-8").write(out)
print(len(files), "Dateien,", len(out), "Bytes")
