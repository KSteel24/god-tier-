import { extractUrls, normalizeUrl, domainOf } from './links.js';
import { autoTags } from './tags.js';
import { fachByDomain } from './domains.js';

export const TRASH_DAYS = 30;
const DAY = 86400000;

export function empty() { return { app: 'register', v: 1, links: [], rules: {} }; }

// Tag -> Fach. Gelernte Domain-Regeln (aus manuellem Verschieben) schlagen die Tags.
const TAG_FACH = { kochen: 'kochen', reisen: 'reisen', code: 'code', kaufen: 'kaufen', news: 'lesen', lernen: 'lesen', video: 'video', gesundheit: 'gesundheit' };
function fachFor(lib, domain, tags) {
  const r = lib.rules || {};
  if (Object.hasOwn(r, domain) && typeof r[domain] === 'string') return r[domain];
  const byDom = fachByDomain(domain);
  if (byDom) return byDom;
  for (const t of tags) if (Object.hasOwn(TAG_FACH, t)) return TAG_FACH[t];
  return 'inbox';
}

function hash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}
function titleFromUrl(url) {
  try {
    const seg = decodeURIComponent(new URL(url).pathname.split('/').filter(Boolean).pop() || '');
    const t = seg.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[-_+]+/g, ' ').trim();
    if (t) return t[0].toUpperCase() + t.slice(1);
  } catch { /* fällt auf Domain zurück */ }
  return domainOf(url);
}
const fold = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function addFromText(lib, text, now, meta = {}) {
  const urls = [...new Set(extractUrls(text).map(normalizeUrl).filter(Boolean))];
  const links = lib.links.slice();
  const added = [];
  for (const url of urls) {
    const id = hash(url);
    const i = links.findIndex((l) => l.id === id);
    if (i >= 0) {
      if (links[i].trashedAt != null) links[i] = { ...links[i], trashedAt: null };
      continue;
    }
    const title = (urls.length === 1 && meta.title) || titleFromUrl(url);
    const domain = domainOf(url);
    const tags = autoTags(url, title);
    const link = { id, url, domain, title, tags, fach: fachFor(lib, domain, tags), createdAt: now, trashedAt: null };
    links.push(link);
    added.push(link);
  }
  return { lib: { ...lib, links }, added };
}

const patch = (lib, id, fn) => {
  if (!lib.links.some((l) => l.id === id)) return lib;
  return { ...lib, links: lib.links.map((l) => (l.id === id ? fn(l) : l)) };
};
export const remove = (lib, id, now) => patch(lib, id, (l) => ({ ...l, trashedAt: now }));
export const restore = (lib, id) => patch(lib, id, (l) => ({ ...l, trashedAt: null }));
export const touch = (lib, id, now) => patch(lib, id, (l) => ({ ...l, opens: (l.opens || 0) + 1, openedAt: now }));
export function rename(lib, id, title) {
  const t = String(title).trim().slice(0, 200);
  return t ? patch(lib, id, (l) => ({ ...l, title: t })) : lib;
}
export function move(lib, id, fach) {
  const l = lib.links.find((x) => x.id === id);
  if (!l) return lib;
  const rules = { ...(lib.rules || {}) };
  if (fach === 'inbox') delete rules[l.domain]; else rules[l.domain] = fach;
  return { ...patch(lib, id, (x) => ({ ...x, fach })), rules };
}
export function domainGroups(lib) {
  const m = new Map();
  for (const l of lib.links) if (l.fach === 'inbox' && l.trashedAt == null) m.set(l.domain, (m.get(l.domain) || 0) + 1);
  return [...m].map(([domain, count]) => ({ domain, count })).sort((a, b) => b.count - a.count || a.domain.localeCompare(b.domain));
}
export function moveDomain(lib, domain, fach) {
  const f = String(fach).trim();
  if (!f || f === 'inbox') return { lib, moved: 0 };
  let moved = 0;
  const links = lib.links.map((l) => { if (l.domain === domain && l.fach === 'inbox' && l.trashedAt == null) { moved++; return { ...l, fach: f }; } return l; });
  if (!moved) return { lib, moved: 0 };
  return { lib: { ...lib, links, rules: { ...(lib.rules || {}), [domain]: f } }, moved };
}
export function domainLabel(domain) {
  const p = String(domain).toLowerCase().split('.').filter(Boolean);
  if (p.length <= 1) return p[0] || 'inbox';
  const n = p.length;
  const label = n >= 3 && p[n - 1].length === 2 && p[n - 2].length <= 3 ? p[n - 3] : p[n - 2];
  return label.replace(/[^a-z0-9äöüß-]/g, '') || 'inbox';
}
export function autoGroup(lib, min = 3) {
  let r = { lib, moved: 0 }, moved = 0, groups = 0;
  for (const g of domainGroups(lib)) {
    if (g.count < min) break;
    const f = domainLabel(g.domain);
    if (f === 'inbox') continue;
    r = moveDomain(r.lib, g.domain, f);
    if (r.moved) { moved += r.moved; groups++; }
  }
  return { lib: r.lib, moved, groups };
}
export function sortInbox(lib) {
  let moved = 0;
  const links = lib.links.map((l) => {
    if (l.fach !== 'inbox' || l.trashedAt != null) return l;
    const fach = fachFor(lib, l.domain, l.tags);
    if (fach === 'inbox') return l;
    moved++;
    return { ...l, fach };
  });
  return { lib: { ...lib, links }, moved };
}
export function purge(lib, now) {
  return { ...lib, links: lib.links.filter((l) => l.trashedAt == null || now - l.trashedAt < TRASH_DAYS * DAY) };
}

const active = (lib) => lib.links.filter((l) => l.trashedAt == null).sort((a, b) => b.createdAt - a.createdAt);

export function search(lib, query) {
  const terms = fold(query).split(/\s+/).filter(Boolean);
  return active(lib).filter((l) => {
    const hay = fold(`${l.title} ${l.domain} ${l.url} ${l.fach} ${l.tags.join(' ')}`);
    return terms.every((t) => hay.includes(t));
  });
}
export function byFach(lib) {
  const out = {};
  for (const l of active(lib)) (out[l.fach] ||= []).push(l);
  return out;
}

export function exportJson(lib) { return JSON.stringify({ app: 'register', v: 1, links: lib.links, rules: lib.rules || {} }, null, 1); }
const valid = (l) => l && typeof l === 'object' && typeof l.id === 'string' && typeof l.url === 'string' && normalizeUrl(l.url) !== ''
  && typeof l.domain === 'string' && typeof l.title === 'string' && Array.isArray(l.tags)
  && typeof l.fach === 'string' && typeof l.createdAt === 'number';
export function importJson(lib, json) {
  let data;
  try { data = JSON.parse(json); } catch { return lib; }
  if (!data || data.app !== 'register' || !Array.isArray(data.links) || !data.links.every(valid)) return lib;
  const have = new Set(lib.links.map((l) => l.id));
  const add = data.links.filter((l) => !have.has(l.id)).map((l) => ({ ...l, trashedAt: l.trashedAt ?? null }));
  const rules = { ...(lib.rules || {}) };
  if (data.rules && typeof data.rules === 'object') for (const [k, v] of Object.entries(data.rules)) if (typeof v === 'string' && k !== '__proto__' && !Object.hasOwn(rules, k)) rules[k] = v;
  return { ...lib, links: [...lib.links, ...add], rules };
}
