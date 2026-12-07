export type Source = 'tiktok' | 'instagram' | 'gmaps' | 'apple' | 'text' | 'empty' | 'unknown';
export type Category = 'food' | 'view' | 'culture' | 'night' | 'other';
export interface ParsedShare {
  source: Source;
  category: Category;
  name?: string;
  lat?: number;
  lng?: number;
  needsPlace: boolean;
  needsResolve: boolean;
  url?: string;
  extraUrls: string[];
}

const KEYWORDS: Array<[Category, string[]]> = [
  ['night', ['bar', 'club', 'pub', 'nightlife', 'nachtleben', 'cocktail', 'cocktails', 'disco', 'karaoke', 'lounge', 'biergarten']],
  ['food', ['ramen', 'sushi', 'restaurant', 'café', 'cafe', 'coffee', 'kaffee', 'bäckerei', 'bakery', 'markt', 'market', 'essen', 'food', 'pizza', 'burger', 'izakaya', 'brunch', 'frühstück', 'breakfast', 'dinner', 'lunch', 'mittag', 'abendessen', 'streetfood', 'eis', 'gelato']],
  ['view', ['aussicht', 'aussichtspunkt', 'viewpoint', 'view', 'skyline', 'turm', 'tower', 'panorama', 'sunset', 'sonnenuntergang', 'rooftop', 'berg', 'mountain', 'gipfel', 'peak', 'lookout']],
  ['culture', ['tempel', 'temple', 'schrein', 'shrine', 'museum', 'galerie', 'gallery', 'schloss', 'castle', 'burg', 'kirche', 'church', 'cathedral', 'dom', 'palast', 'palace', 'garten', 'garden', 'altstadt', 'ruine', 'ruins', 'kloster', 'monastery']],
];

const URL_RE = /https?:\/\/[^\s<>"']+/gi;
const NUM = '(-?\\d{1,3}(?:\\.\\d+)?)';

function categorize(text: string): Category {
  const tokens = new Set(text.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean));
  for (const [cat, words] of KEYWORDS) if (words.some((w) => tokens.has(w))) return cat;
  return 'other';
}

function validPair(a: string, b: string): { lat: number; lng: number } | undefined {
  const lat = Number(a), lng = Number(b);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : undefined;
}

function coordsFrom(s: string): { lat: number; lng: number } | undefined {
  const exact = new RegExp(`!3d${NUM}!4d${NUM}`).exec(s);
  if (exact) { const c = validPair(exact[1]!, exact[2]!); if (c) return c; }
  const at = new RegExp(`@${NUM},${NUM}`).exec(s);
  if (at) { const c = validPair(at[1]!, at[2]!); if (c) return c; }
  const q = new RegExp(`[?&](?:q|ll|query|destination|center|coordinate)=${NUM}(?:,|%2C)${NUM}`, 'i').exec(s);
  if (q) { const c = validPair(q[1]!, q[2]!); if (c) return c; }
  return undefined;
}

interface Hit { raw: string; source: Source; short: boolean; lat?: number; lng?: number; name?: string }

function classify(raw: string): Hit {
  let u: URL;
  try { u = new URL(raw); } catch { return { raw, source: 'unknown', short: false }; }
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  const is = (d: string) => host === d || host.endsWith('.' + d);
  if (is('tiktok.com')) return { raw, source: 'tiktok', short: false };
  if (is('instagram.com') || host === 'instagr.am') return { raw, source: 'instagram', short: false };
  if (host === 'maps.app.goo.gl' || (host === 'goo.gl' && u.pathname.startsWith('/maps'))) return { raw, source: 'gmaps', short: true };
  const googleMaps = host.startsWith('maps.google.') || (/^google\.[a-z.]+$/.test(host) && u.pathname.startsWith('/maps'));
  if (googleMaps || host === 'maps.apple.com') {
    const decoded = (() => { try { return decodeURIComponent(raw); } catch { return raw; } })();
    const c = coordsFrom(decoded);
    const place = /\/maps\/place\/([^/@]+)/.exec(u.pathname);
    const name = place ? decodeURIComponent(place[1]!.replace(/\+/g, ' ')) : undefined;
    return { raw, source: host === 'maps.apple.com' ? 'apple' : 'gmaps', short: false, ...c, name };
  }
  return { raw, source: 'unknown', short: false };
}

export function parseShared(input: string): ParsedShare {
  const text = (input ?? '').trim();
  if (!text) return { source: 'empty', category: 'other', needsPlace: false, needsResolve: false, extraUrls: [] };
  const urls = (text.match(URL_RE) ?? []).map((u) => u.replace(/[.,;:!?)\]]+$/, ''));
  if (urls.length === 0) {
    return { source: 'text', category: categorize(text), name: text, needsPlace: true, needsResolve: false, extraUrls: [] };
  }
  const hits = urls.map(classify);
  const chosen = hits.find((h) => h.lat !== undefined) ?? hits.find((h) => h.source !== 'unknown') ?? hits[0]!;
  const hasCoords = chosen.lat !== undefined && chosen.lng !== undefined;
  return {
    source: chosen.source,
    category: categorize(chosen.name ?? ''),
    name: chosen.name,
    lat: chosen.lat,
    lng: chosen.lng,
    needsPlace: !hasCoords,
    needsResolve: chosen.short,
    url: chosen.raw,
    extraUrls: hits.filter((h) => h !== chosen).map((h) => h.raw),
  };
}
