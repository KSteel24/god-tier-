// Cloudflare-Worker: liefert die App aus dem KV-Speicher ASSETS aus und beantwortet /api/resolve und /api/meta.
// Er protokolliert keine URLs, setzt keine Cookies und gibt nur Ziel-URL oder Metadaten zurück.

const MAX_BYTES = 512 * 1024;
const TIMEOUT_MS = 5000;
const MAX_HOPS = 5;
const SHORTENERS = new Set(['maps.app.goo.gl', 'goo.gl']);
const TIKTOK = new Set(['tiktok.com', 'www.tiktok.com', 'vm.tiktok.com', 'vt.tiktok.com']);

export function isSafeUrl(u) {
  let url;
  try { url = new URL(u); } catch { return false; }
  const h = url.hostname.toLowerCase();
  if (url.protocol !== 'https:' || url.port !== '') return false;
  if (h.startsWith('[') || h.includes(':') || /^\d+(\.\d+){3}$/.test(h)) return false;
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') || !h.includes('.')) return false;
  return true;
}

function isMapsTarget(u) {
  try {
    const x = new URL(u);
    const h = x.hostname.toLowerCase();
    if (/^maps\.google\.[a-z.]+$/.test(h)) return true;
    return /^(www\.)?google\.[a-z.]+$/.test(h) && x.pathname.startsWith('/maps');
  } catch { return false; }
}

const attr = (tag, name) => new RegExp(`${name}\\s*=\\s*"([^"]*)"`, 'i').exec(tag)?.[1];
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

export function extractMeta(html) {
  const metas = html.match(/<meta\b[^>]*>/gi) ?? [];
  const og = (p) => { for (const m of metas) if (attr(m, 'property') === p) { const c = attr(m, 'content'); if (c !== undefined) return decode(c); } };
  const title = og('og:title') ?? (/<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1] ? decode(/<title[^>]*>([^<]*)<\/title>/i.exec(html)[1].trim()) : undefined);
  const ld = [];
  const re = /<script\b[^>]*type\s*=\s*"application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html)) && ld.length < 5) if (m[1].length <= 64 * 1024) ld.push(m[1].trim());
  return { title, description: og('og:description'), ld };
}

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const bad = (msg) => json(400, { error: msg });

async function readLimited(res) {
  if (!res.body) return (await res.text()).slice(0, MAX_BYTES);
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let out = '', n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.byteLength;
    out += dec.decode(value, { stream: true });
    if (n >= MAX_BYTES) { await reader.cancel(); break; }
  }
  return out;
}

const opts = (extra) => ({ credentials: 'omit', signal: AbortSignal.timeout(TIMEOUT_MS), headers: { Accept: 'text/html,application/json', 'User-Agent': 'Mozilla/5.0 (compatible; WaypointLinkReader)' }, ...extra });

async function resolve(url, fetchFn) {
  if (!isSafeUrl(url) || !(SHORTENERS.has(new URL(url).hostname) || isMapsTarget(url))) return bad('Kein Google-Maps-Link.');
  let cur = url;
  for (let i = 0; i < MAX_HOPS; i++) {
    if (isMapsTarget(cur)) return json(200, { url: cur });
    const res = await fetchFn(cur, opts({ redirect: 'manual' }));
    const loc = res.headers.get('location');
    if (res.status < 300 || res.status >= 400 || !loc) return bad('Link nicht auflösbar.');
    cur = new URL(loc, cur).href;
    if (!isSafeUrl(cur) || !(SHORTENERS.has(new URL(cur).hostname) || isMapsTarget(cur))) return bad('Ziel ist kein Google-Maps-Link.');
  }
  return bad('Zu viele Weiterleitungen.');
}

const BROWSER_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const unescapeJson = (t) => { try { return JSON.parse('"' + t + '"'); } catch { return t; } };

// Erst oEmbed, dann die Seite selbst (og-Tags oder "desc" im eingebetteten JSON). Bleibt beides leer, sagt die Antwort warum.
async function tiktokMeta(url, fetchFn) {
  let title, author, description, upstream = [];
  try {
    const res = await fetchFn('https://www.tiktok.com/oembed?url=' + encodeURIComponent(url), opts({ headers: { Accept: 'application/json', 'User-Agent': BROWSER_UA } }));
    upstream.push('oEmbed ' + res.status);
    if (res.ok) { const j = JSON.parse(await readLimited(res)); title = typeof j.title === 'string' && j.title ? j.title : undefined; author = j.author_name; }
  } catch { upstream.push('oEmbed Fehler'); }
  if (!title) {
    try {
      const res = await fetchFn(url, opts({ redirect: 'follow', headers: { Accept: 'text/html', 'User-Agent': BROWSER_UA } }));
      upstream.push('Seite ' + res.status);
      if (res.ok && (!res.url || isSafeUrl(res.url))) {
        const html = await readLimited(res);
        const m = extractMeta(html);
        title = m.title; description = m.description;
        const d = /"desc"\s*:\s*"((?:[^"\\]|\\.){1,2000})"/.exec(html);
        if (d) { const text = unescapeJson(d[1]); description = description ? description + '\n' + text : text; title = title ?? text.split('\n')[0]; }
      }
    } catch { upstream.push('Seite Fehler'); }
  }
  const body = { title, author, description, ld: [] };
  if (!title && !description) body.note = 'TikTok hat keine Beschreibung geliefert (' + upstream.join(', ') + ').';
  return json(200, body);
}

async function meta(url, fetchFn) {
  if (!isSafeUrl(url)) return bad('Unsichere Adresse.');
  const host = new URL(url).hostname.toLowerCase();
  if (TIKTOK.has(host)) return tiktokMeta(url, fetchFn);
  const res = await fetchFn(url, opts({ redirect: 'follow' }));
  if (!res.ok) return bad('Seite nicht abrufbar.');
  if (res.url && !isSafeUrl(res.url)) return bad('Unsichere Weiterleitung.');
  return json(200, extractMeta(await readLimited(res)));
}

export async function handleApi(req, fetchFn) {
  const u = new URL(req.url);
  if (!u.pathname.startsWith('/api/')) return null;
  if (req.method !== 'GET') return json(405, { error: 'Nur GET.' });
  const target = u.searchParams.get('url') ?? '';
  try {
    if (u.pathname === '/api/resolve') return await resolve(target, fetchFn);
    if (u.pathname === '/api/meta') return await meta(target, fetchFn);
    return json(404, { error: 'Unbekannt.' });
  } catch {
    return bad('Abruf fehlgeschlagen.');
  }
}

async function serveAsset(req, env) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, { status: 405 });
  const u = new URL(req.url);
  const key = u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname);
  const { value, metadata } = await env.ASSETS.getWithMetadata(key, { type: 'arrayBuffer', cacheTtl: 300 });
  if (!value) return new Response('Nicht gefunden', { status: 404 });
  const fresh = key === '/index.html' || key === '/sw.js';
  const h = {
    'Content-Type': metadata?.ct || 'application/octet-stream',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Accept-Ranges': 'bytes',
    'Cache-Control': fresh ? 'no-cache' : 'public, max-age=31536000, immutable',
  };
  const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range') || '');
  if (m) {
    const start = Number(m[1]);
    const end = m[2] ? Math.min(Number(m[2]), value.byteLength - 1) : value.byteLength - 1;
    if (start >= value.byteLength || start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${value.byteLength}` } });
    return new Response(value.slice(start, end + 1), { status: 206, headers: { ...h, 'Content-Range': `bytes ${start}-${end}/${value.byteLength}` } });
  }
  return new Response(req.method === 'HEAD' ? null : value, { headers: h });
}

export default {
  async fetch(req, env) {
    return (await handleApi(req, fetch)) ?? serveAsset(req, env);
  },
};
