#!/usr/bin/env python3
"""Lädt Glutwerk als Cloudflare Worker hoch (öffentlich). Nur nach ausdrücklichem Ja.
Zugang: in der Cloud-Sitzung setzt der Proxy den Schlüssel ein, sonst CLOUDFLARE_API_TOKEN."""
import base64, json, os, pathlib, subprocess, tempfile
SRC = pathlib.Path(__file__).resolve().parent
TYPES = {'index.html': 'text/html; charset=utf-8', 'sw.js': 'text/javascript; charset=utf-8',
         'manifest.webmanifest': 'application/manifest+json', 'icon-180.png': 'image/png',
         'icon-192.png': 'image/png', 'icon-512.png': 'image/png'}
files = {'/'+n: [t, base64.b64encode((SRC/n).read_bytes()).decode()] for n,t in TYPES.items()}
worker = '''const F=%s;
const CSP="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
export default {fetch(req){
  if(req.method!=='GET'&&req.method!=='HEAD')return new Response('',{status:405});
  let p=new URL(req.url).pathname;if(p==='/')p='/index.html';
  const f=F[p];if(!f)return new Response('Nicht gefunden',{status:404});
  return new Response(Uint8Array.from(atob(f[1]),c=>c.charCodeAt(0)),{headers:{
    'content-type':f[0],'cache-control':'no-cache','content-security-policy':CSP,
    'x-content-type-options':'nosniff','referrer-policy':'no-referrer','x-robots-tag':'noindex'}});
}};''' % json.dumps(files)

def api(*args):
    token = os.environ.get('CLOUDFLARE_API_TOKEN', 'proxy')
    out = subprocess.run(['curl', '-s', '-H', 'Authorization: Bearer ' + token, *args],
                         capture_output=True, text=True, check=True).stdout
    data = json.loads(out)
    if not data['success']:
        raise SystemExit(data['errors'])
    return data['result']

base = 'https://api.cloudflare.com/client/v4/accounts'
account = api(base)[0]['id']
with tempfile.TemporaryDirectory() as tmp:
    path = pathlib.Path(tmp, 'worker.js')
    path.write_text(worker)
    api('-X', 'PUT', f'{base}/{account}/workers/scripts/glutwerk',
        '-F', 'metadata={"main_module":"worker.js","compatibility_date":"2026-12-01"};type=application/json',
        '-F', f'worker.js=@{path};type=application/javascript+module')
print('hochgeladen')
