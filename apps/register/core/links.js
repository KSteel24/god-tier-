const URL_RE = /https?:\/\/[^\s<>"'`]+/gi;
const TRAIL = /[.,;:!?)\]}>'"]+$/;
const TRACKING = /^(utm_[a-z0-9_]+|fbclid|gclid|mc_eid|igshid|ref_src)$/i;

export function normalizeUrl(url) {
  let u;
  try { u = new URL(String(url).trim()); } catch { return ''; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
  u.hash = '';
  for (const k of [...u.searchParams.keys()]) if (TRACKING.test(k)) u.searchParams.delete(k);
  let s = u.toString();
  s = s.replace(/\?$/, '');
  if (u.pathname.length > 1 && u.pathname.endsWith('/')) s = s.replace(u.pathname, u.pathname.slice(0, -1));
  else if (u.pathname === '/' && !u.search) s = s.replace(/\/$/, '');
  return s;
}

export function extractUrls(text) {
  const out = [];
  for (const m of String(text).matchAll(URL_RE)) {
    let raw = m[0];
    while (TRAIL.test(raw)) raw = raw.replace(TRAIL, '');
    if (raw.startsWith('(')) raw = raw.slice(1);
    const clean = raw;
    if (/^https?:\/\/[^/]+\.[^/]+/i.test(clean) || /^https?:\/\/localhost/i.test(clean)) out.push(clean);
  }
  return out;
}

export function domainOf(url) {
  try { return new URL(url).hostname.replace(/^www\./i, ''); } catch { return ''; }
}
