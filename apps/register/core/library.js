import { extractUrls, normalizeUrl, domainOf } from './links.js';
import { autoTags } from './tags.js';

export const TRASH_DAYS = 30;
const DAY = 86400000;

export function empty() { return { app: 'register', v: 1, links: [] }; }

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
    const link = { id, url, domain: domainOf(url), title, tags: autoTags(url, title), fach: 'inbox', createdAt: now, trashedAt: null };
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
export const move = (lib, id, fach) => patch(lib, id, (l) => ({ ...l, fach }));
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

export function exportJson(lib) { return JSON.stringify({ app: 'register', v: 1, links: lib.links }, null, 1); }
const valid = (l) => l && typeof l === 'object' && typeof l.id === 'string' && typeof l.url === 'string' && normalizeUrl(l.url) !== ''
  && typeof l.domain === 'string' && typeof l.title === 'string' && Array.isArray(l.tags)
  && typeof l.fach === 'string' && typeof l.createdAt === 'number';
export function importJson(lib, json) {
  let data;
  try { data = JSON.parse(json); } catch { return lib; }
  if (!data || data.app !== 'register' || !Array.isArray(data.links) || !data.links.every(valid)) return lib;
  const have = new Set(lib.links.map((l) => l.id));
  const add = data.links.filter((l) => !have.has(l.id)).map((l) => ({ ...l, trashedAt: l.trashedAt ?? null }));
  return { ...lib, links: [...lib.links, ...add] };
}
