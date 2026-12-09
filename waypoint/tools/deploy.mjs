#!/usr/bin/env node
// Dauerhaftes Deploy für WAYPOINT: vite build, dist/ in den KV-Namespace, Worker neu hochladen, Altlasten löschen.
//
// Aufruf (im Ordner waypoint/):  node tools/deploy.mjs [--dry-run] [--skip-build] [--reupload] [--force]
//   --reupload: alle Dateien neu schreiben (sonst nur geänderte, per Hash). --force: Massenlöschung bestätigen.
//
// Zero-Data-Leak: Das Skript enthält weder Schlüssel noch Konto- oder Namespace-IDs.
//  - Konto-ID und Namespace-ID werden zur Laufzeit über die Cloudflare-API ermittelt und nie auf Platte geschrieben.
//  - Das Token kommt nur aus CLOUDFLARE_API_TOKEN. Fehlt es, setzt der Umgebungs-Proxy die Anmeldung selbst ein.
//  - Ausgaben maskieren IDs. Das Token wird nie ausgegeben.
// Optionale Umgebung: CLOUDFLARE_ACCOUNT_ID (nur bei mehreren Konten nötig), WAYPOINT_WORKER, WAYPOINT_KV_TITLE,
// WAYPOINT_KV_BINDING, WAYPOINT_API_BASE (nur https, oder http auf 127.0.0.1 für Tests).

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { makeOcrAssets } from './make-ocr-assets.mjs';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DEFAULTS = {
  worker: 'waypoint',
  kvTitle: 'waypoint',
  binding: 'ASSETS', // muss zu env.ASSETS in worker/worker.js passen
  compat: '2025-01-01',
  api: 'https://api.cloudflare.com/client/v4',
};
// Diese Schlüssel sind Pflicht und liegen ggf. nur im KV (gitignorierte Weltkarte): nie als "alt" löschen.
export const PRESERVE = ['/world-z4.pmtiles'];

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.pmtiles': 'application/octet-stream',
};

export const contentType = (file) => TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
/** Dateipfad relativ zu dist/ -> KV-Schlüssel mit führendem Schrägstrich, wie ihn der Worker erwartet. */
export const kvKey = (rel) => '/' + rel.split(path.sep).join('/');
export const contentHash = (buf) => createHash('sha256').update(buf).digest('hex').slice(0, 16);
/** Upload nötig, wenn der KV-Eintrag keinen passenden Hash und Content-Type trägt. */
export const needsUpload = (have, want) => !(have && have.hash === want.hash && have.ct === want.ct);
export const mask = (id) => (id ? `${String(id).slice(0, 4)}…` : '–');
/** Schlüssel im KV, die weder im neuen Build noch in PRESERVE vorkommen. */
export function staleKeys(existing, fresh, preserve = PRESERVE) {
  const keep = new Set([...fresh, ...preserve]);
  return existing.filter((k) => !keep.has(k)).sort();
}

export function apiBase(raw) {
  const u = new URL(raw);
  const local = u.protocol === 'http:' && (u.hostname === '127.0.0.1' || u.hostname === 'localhost');
  if (u.protocol !== 'https:' && !local) throw new Error('WAYPOINT_API_BASE muss https sein (http nur für 127.0.0.1).');
  return u.origin + u.pathname.replace(/\/$/, '');
}

async function walk(dir, base = dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p, base)));
    else if (e.isFile()) out.push(path.relative(base, p));
  }
  return out.sort();
}

export function makeClient({ base, token, fetchFn = fetch }) {
  const headers = { Authorization: `Bearer ${token || 'proxy-injected'}` };
  async function call(method, url, body, extra = {}) {
    let last;
    for (let i = 0; i < 4; i++) {
      try {
        const res = await fetchFn(base + url, { method, headers: { ...headers, ...extra }, body });
        if (res.status === 429 || res.status >= 500) { last = new Error(`HTTP ${res.status}`); await new Promise((r) => setTimeout(r, 500 * 2 ** i)); continue; }
        const j = await res.json().catch(() => null);
        if (!res.ok || j?.success === false) throw new Error(`${method} ${url.replace(/[0-9a-f]{32}/g, '<id>')}: HTTP ${res.status} ${(j?.errors ?? []).map((e) => e.message).join('; ')}`.trim());
        return j;
      } catch (e) {
        if (String(e.message).startsWith(method)) throw e; // API-Antwort, kein Netzfehler: nicht wiederholen
        last = e; await new Promise((r) => setTimeout(r, 500 * 2 ** i));
      }
    }
    throw new Error(`${method}: ${last?.message ?? 'Netzfehler'}`);
  }
  return {
    json: (m, u, o) => call(m, u, o === undefined ? undefined : JSON.stringify(o), o === undefined ? {} : { 'Content-Type': 'application/json' }),
    form: (m, u, f) => call(m, u, f),
  };
}

export async function findAccount(cf, wanted) {
  const list = (await cf.json('GET', '/accounts?per_page=50')).result ?? [];
  if (wanted) { const a = list.find((x) => x.id === wanted); if (!a) throw new Error('CLOUDFLARE_ACCOUNT_ID nicht unter den erreichbaren Konten.'); return a.id; }
  if (list.length !== 1) throw new Error(`${list.length} Konten sichtbar: CLOUDFLARE_ACCOUNT_ID setzen.`);
  return list[0].id;
}

export async function findNamespace(cf, acc, title) {
  for (let page = 1; ; page++) {
    const j = await cf.json('GET', `/accounts/${acc}/storage/kv/namespaces?per_page=100&page=${page}`);
    const hit = (j.result ?? []).find((n) => n.title === title);
    if (hit) return hit.id;
    if (!j.result?.length || page >= (j.result_info?.total_pages ?? 1)) throw new Error(`KV-Namespace "${title}" nicht gefunden.`);
  }
}

export async function listEntries(cf, acc, ns) {
  const out = new Map();
  let cursor = '';
  do {
    const j = await cf.json('GET', `/accounts/${acc}/storage/kv/namespaces/${ns}/keys?limit=1000${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`);
    for (const k of j.result ?? []) out.set(k.name, k.metadata ?? {});
    cursor = j.result_info?.cursor ?? '';
  } while (cursor);
  return out;
}
export const listKeys = async (cf, acc, ns) => [...(await listEntries(cf, acc, ns)).keys()];

/** Hashbare Assets zuerst, Einstieg (index.html, sw.js, manifest) zuletzt: nie ein Einstieg, der auf fehlende Dateien zeigt. */
export const ENTRY = ['/index.html', '/sw.js', '/manifest.webmanifest'];
export const uploadOrder = (rels) => {
  const rank = (r) => { const i = ENTRY.indexOf(kvKey(r)); return i < 0 ? -1 : i; };
  return [...rels].sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : 1));
};
/** Schutz vor falschem dist/: mehr als die Hälfte des Bestands löschen nur mit --force. */
/** Cloudflare KV erlaubt höchstens 25 MiB je Wert. Liefert die zu großen Dateien. */
export const MAX_VALUE_BYTES = 25 * 1024 * 1024;
/** Dateien über dieser Größe werden in Teile zerlegt (Wertgrenze 25 MiB, Reserve für Metadaten). */
export const CHUNK_BYTES = 24 * 1024 * 1024;
export function splitBytes(bytes, size) {
  const out = [];
  for (let i = 0; i < bytes.byteLength; i += size) out.push(bytes.subarray(i, Math.min(i + size, bytes.byteLength)));
  return out;
}
/** Ersetzt jede Datei über `size` durch `<rel>.part0…` plus `<rel>.parts.json`. Der Client setzt sie mit fetchChunked zusammen. */
export function expandChunks(bodies, size = CHUNK_BYTES) {
  const out = new Map();
  for (const [rel, b] of bodies) {
    if (b.byteLength <= size) { out.set(rel, b); continue; }
    const parts = splitBytes(b, size);
    parts.forEach((p, i) => out.set(`${rel}.part${i}`, p));
    out.set(`${rel}.parts.json`, Buffer.from(JSON.stringify({ size: b.byteLength, parts: parts.length })));
  }
  return out;
}
export const oversize = (sizes) => [...sizes].filter(([, n]) => n > MAX_VALUE_BYTES).map(([name]) => name);

export const tooManyDeletes = (existing, stale) => existing.length >= 4 && stale.length > existing.length / 2;

async function pool(items, n, fn) {
  const q = [...items];
  await Promise.all(Array.from({ length: Math.min(n, q.length) }, async () => { for (let x; (x = q.shift()) !== undefined;) await fn(x); }));
}

export function workerForm(code, binding, nsId, compat) {
  const f = new FormData();
  f.set('metadata', new Blob([JSON.stringify({
    main_module: 'worker.js',
    compatibility_date: compat,
    keep_bindings: ['secret_text', 'plain_text'],
    bindings: [{ type: 'kv_namespace', name: binding, namespace_id: nsId }, { type: 'ai', name: 'AI' }],
  })], { type: 'application/json' }));
  f.set('worker.js', new Blob([code], { type: 'application/javascript+module' }), 'worker.js');
  return f;
}

export async function deploy({ cfg = {}, env = process.env, argv = [], log = console.log, root = ROOT, fetchFn = fetch } = {}) {
  const c = { ...DEFAULTS, ...Object.fromEntries(Object.entries(cfg).filter(([, v]) => v)) };
  const dry = argv.includes('--dry-run');
  const dist = path.join(root, 'dist');

  if (!argv.includes('--skip-build')) {
    log('· vite build');
    makeOcrAssets();
    const r = spawnSync('npx', ['--no-install', 'vite', 'build'], { cwd: root, stdio: 'inherit' });
    if (r.status !== 0) throw new Error('vite build fehlgeschlagen. Abhängigkeiten installiert (npm ci)?');
  }
  if (!existsSync(path.join(dist, 'index.html'))) throw new Error('dist/index.html fehlt.');
  const bodies = expandChunks(new Map(await Promise.all((await walk(dist)).map(async (rel) => [rel, await readFile(path.join(dist, rel))]))));
  const files = [...bodies.keys()];
  const fresh = files.map(kvKey);

  const cf = makeClient({ base: apiBase(env.WAYPOINT_API_BASE || c.api), token: env.CLOUDFLARE_API_TOKEN, fetchFn });
  const acc = await findAccount(cf, env.CLOUDFLARE_ACCOUNT_ID);
  const ns = await findNamespace(cf, acc, c.kvTitle);
  log(`· Konto ${mask(acc)}, Namespace "${c.kvTitle}" ${mask(ns)}, ${files.length} Dateien`);

  const have = await listEntries(cf, acc, ns);
  const existing = [...have.keys()];
  const stale = staleKeys(existing, fresh);
  for (const k of PRESERVE) if (!fresh.includes(k)) log(`! ${k} fehlt in dist/, bleibt im KV unberührt (tools/make-world.sh ausführen, um sie zu erneuern).`);
  if (tooManyDeletes(existing, stale) && !argv.includes('--force')) throw new Error(`${stale.length} von ${existing.length} Schlüsseln würden gelöscht. Falsches dist/? Mit --force bestätigen.`);
  const big = oversize([...bodies].map(([rel, b]) => [rel, b.byteLength]));
  if (big.length) throw new Error(`Zu groß für den Speicher (über 25 MiB): ${big.join(', ')}`);
  const want = (rel) => ({ ct: contentType(rel), hash: contentHash(bodies.get(rel)) });
  const reupload = argv.includes('--reupload');
  const toUpload = files.filter((rel) => reupload || needsUpload(have.get(kvKey(rel)), want(rel)));
  const skipped = files.length - toUpload.length;
  if (dry) {
    log(`· Trockenlauf: ${toUpload.length} Uploads (${skipped} unverändert), Worker "${c.worker}" neu, ${stale.length} Altschlüssel würden gelöscht.`);
    stale.forEach((k) => log(`  - ${k}`));
    return { uploaded: 0, skipped, deleted: 0, dry: true };
  }

  // Reihenfolge: erst neue Assets, dann Worker, dann Altes löschen. Bei Abbruch bleibt die alte App lauffähig.
  const ordered = uploadOrder(toUpload);
  const entries = ordered.filter((r) => ENTRY.includes(kvKey(r)));
  const put = async (rel) => {
    const f = new FormData();
    f.set('value', new Blob([bodies.get(rel)]));
    f.set('metadata', JSON.stringify(want(rel)));
    await cf.form('PUT', `/accounts/${acc}/storage/kv/namespaces/${ns}/values/${encodeURIComponent(kvKey(rel))}`, f);
  };
  await pool(ordered.filter((r) => !entries.includes(r)), 4, put);
  for (const rel of entries) await put(rel);
  const after = new Set(await listKeys(cf, acc, ns));
  const missing = fresh.filter((k) => !after.has(k));
  if (missing.length) throw new Error(`Nachprüfung: ${missing.length} Schlüssel fehlen im KV (${missing.slice(0, 3).join(', ')}).`);
  log(`· ${toUpload.length} Assets hochgeladen, ${skipped} unverändert übersprungen`);

  const code = await readFile(path.join(root, 'worker', 'worker.js'), 'utf8');
  await cf.form('PUT', `/accounts/${acc}/workers/scripts/${encodeURIComponent(c.worker)}`, workerForm(code, c.binding, ns, c.compat));
  log(`· Worker "${c.worker}" hochgeladen`);

  await pool(stale, 4, (k) => cf.json('DELETE', `/accounts/${acc}/storage/kv/namespaces/${ns}/values/${encodeURIComponent(k)}`));
  log(`· ${stale.length} Altschlüssel gelöscht`);
  return { uploaded: toUpload.length, skipped, deleted: stale.length, dry: false };
}

// Node nutzt HTTPS_PROXY nur mit NODE_USE_ENV_PROXY=1. Einmalig neu starten, damit fetch den Umgebungs-Proxy nimmt.
function reexecWithProxy() {
  if (!process.env.HTTPS_PROXY || process.env.NODE_USE_ENV_PROXY || process.env.WAYPOINT_NO_REEXEC) return;
  const r = spawnSync(process.execPath, ['--disable-warning=UNDICI-EHPA', ...process.argv.slice(1)], { stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1' } });
  process.exit(r.status ?? 1);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  reexecWithProxy();
  const env = process.env;
  deploy({
    cfg: { worker: env.WAYPOINT_WORKER, kvTitle: env.WAYPOINT_KV_TITLE, binding: env.WAYPOINT_KV_BINDING },
    argv: process.argv.slice(2),
  }).catch((e) => { console.error('Deploy abgebrochen:', e.message); process.exit(1); });
}
