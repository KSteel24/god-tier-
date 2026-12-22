#!/usr/bin/env python3
"""Lädt apps/takt per Cloudflare-Pages-API hoch (Direct Upload, ohne Abhängigkeiten).

Token aus CLOUDFLARE_API_TOKEN; ohne Variable ein Platzhalter (Cloud-Proxy setzt den echten ein).
Veröffentlicht nur die unten genannten Dateien.
"""
import base64, hashlib, json, os, pathlib, sys, urllib.error, urllib.request, uuid

API = "https://api.cloudflare.com/client/v4"
ROOT = pathlib.Path(__file__).resolve().parent.parent / "apps" / "takt"
PROJECT = "takt"
FILES = {
    "index.html": "text/html; charset=utf-8", "app.css": "text/css; charset=utf-8",
    "app.js": "text/javascript; charset=utf-8", "core.js": "text/javascript; charset=utf-8",
    "db.js": "text/javascript; charset=utf-8",
    "native.js": "text/javascript; charset=utf-8", "sw.js": "text/javascript; charset=utf-8",
    "manifest.webmanifest": "application/manifest+json",
    "icons/icon-180.png": "image/png", "icons/icon-512.png": "image/png",
}
FILES.update({f"splash/{p.name}": "image/png" for p in sorted((ROOT / "splash").glob("*.png"))})
HEADERS = {
    "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "X-Frame-Options": "DENY",
    "X-Robots-Tag": "noindex, nofollow", "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Content-Security-Policy": "frame-ancestors 'none'", "Cache-Control": "no-cache",
}
WORKER = """const FILES = __FILES__;
export default {
  fetch(request) {
    let path = new URL(request.url).pathname;
    if (path === '/') path = '/index.html';
    if (!['GET', 'HEAD'].includes(request.method) || !Object.hasOwn(FILES, path))
      return new Response('Not found', { status: 404 });
    const [type, data] = FILES[path];
    const body = Uint8Array.from(atob(data), c => c.charCodeAt(0));
    return new Response(body, { headers: { ...__HEADERS__, 'Content-Type': type } });
  },
};
"""


def call(path, token, data=None, ctype="application/json"):
    req = urllib.request.Request(API + path, data=data, headers={"Authorization": f"Bearer {token}"})
    if data is not None:
        req.add_header("Content-Type", ctype)
    try:
        with urllib.request.urlopen(req, timeout=60) as res:
            body = json.load(res)
    except urllib.error.HTTPError as err:
        sys.exit(f"{path}: HTTP {err.code} {err.read()[:300].decode(errors='replace')}")
    if not body.get("success"):
        sys.exit(f"{path}: {body.get('errors')}")
    return body["result"]


def worker():
    """Alle App-Dateien und Sicherheits-Header in einem Skript (Pages „advanced mode“)."""
    raw = {n: (ROOT / n).read_bytes() for n in FILES}
    # Cache-Name aus dem Inhalt: jede Änderung erreicht die installierte App.
    stamp = hashlib.sha256(b"".join(raw.values())).hexdigest()[:12]
    assert b"const CACHE = 'takt-v4';" in raw["sw.js"], "CACHE-Zeile in sw.js nicht gefunden"
    raw["sw.js"] = raw["sw.js"].replace(b"takt-v4", f"takt-{stamp}".encode())
    files = {"/" + n: [m, base64.b64encode(raw[n]).decode()] for n, m in FILES.items()}
    return WORKER.replace("__FILES__", json.dumps(files)).replace("__HEADERS__", json.dumps(HEADERS))


def main():
    token = os.environ.get("CLOUDFLARE_API_TOKEN", "dummy")
    accounts = call("/accounts", token)
    if len(accounts) != 1:
        sys.exit(f"Erwartet genau 1 Konto, gefunden: {len(accounts)}")
    base = f"/accounts/{accounts[0]['id']}/pages/projects"
    if PROJECT not in [p["name"] for p in call(base, token)]:
        call(base, token, json.dumps({"name": PROJECT, "production_branch": "main"}).encode())
    mark = uuid.uuid4().hex
    parts = [("manifest", None, "{}"), ("branch", None, "main"), ("_worker.js", "_worker.js", worker())]
    body = "".join(
        f'--{mark}\r\nContent-Disposition: form-data; name="{n}"' + (f'; filename="{f}"' if f else "")
        + f"\r\n\r\n{v}\r\n" for n, f, v in parts) + f"--{mark}--\r\n"
    result = call(f"{base}/{PROJECT}/deployments", token, body.encode(), f"multipart/form-data; boundary={mark}")
    project = call(f"{base}/{PROJECT}", token)
    print("Deployment:", result["url"])
    print("Adresse:", "https://" + project["subdomain"])


if __name__ == "__main__":
    main()
