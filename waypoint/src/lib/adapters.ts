export interface Candidate { name: string; evidence: string }
export interface JsonLdPlace { name: string; lat?: number; lng?: number; address?: string }

const MAX_CANDIDATES = 20;
const PIN = /[📍📌]\s*([^📍📌#\n\p{Extended_Pictographic}]+)/gu;
const PICTO = /\p{Extended_Pictographic}[\uFE0F\u200D]*/u;
const MAX_ITEM_WORDS = 4;
const LABEL = /^\s*(?:Ort:|Location:|Adresse:)\s*(.+)$/iu;

// Aufzählungszeile: "1. Name", "2) Name", "1️⃣ Name", "- Name". Nur Großbuchstabe am Anfang, kurz, ohne Aufrufe.
const LIST = /^\s*(?:\d{1,2}[.)]|\d\uFE0F?\u20E3|[-•–*])\s*(\p{Lu}[^\n#|]{1,54})$/u;
const LIST_CUT = /\s[–—-]\s|:\s|\s\|\s/;
const NOT_A_PLACE = /\b(?:follow|folge|folg|kommentar|comment|abonnier|subscribe|speicher|tipp|rabatt|werbung|anzeige|sponsored)|\b(?:link|bio|like|save|dm|code|abo)\b|\b(?:teil|part)\s*\d/iu;
const MAX_LIST_WORDS = 6;

const ITEM = /^\p{Lu}[^\n#|]{1,54}$/u;
const itemOk = (t: string) => ITEM.test(t) && t.split(/\s+/).length <= MAX_ITEM_WORDS && !NOT_A_PLACE.test(t);

const clean = (raw: string) => raw.replace(/https?:\/\/\S+/g, '').replace(/[#@][\p{L}\p{N}_.]+/gu, '').replace(/\s+/g, ' ').trim();

export function extractCandidates(text: string): Candidate[] {
  const out: Candidate[] = [];
  const seen = new Set<string>();
  const add = (raw: string, line: string) => {
    const name = clean(raw);
    const key = name.toLowerCase();
    if (name.length < 2 || name.length > 80 || seen.has(key) || out.length >= MAX_CANDIDATES) return;
    seen.add(key);
    out.push({ name, evidence: line.trim() });
  };
  for (const line of text.split(/\r?\n/)) {
    const label = LABEL.exec(line);
    if (label) add(label[1]!, line);
    for (const m of line.matchAll(PIN)) add(m[1]!, line);
    // Emoji als Aufzählung: "🍜 Ippudo Ramen" oder mehrere Spots in einer Zeile "🍜 A ☕ B".
    const parts = line.split(new RegExp(PICTO.source, 'gu')).slice(1);
    for (const part of parts) {
      const t = clean(part).split(LIST_CUT)[0]!.trim();
      if (itemOk(t)) add(t, line);
    }
    // Komma-Liste nach Doppelpunkt: "Beste Spots in Kyoto: A, B, C"
    const colon = /^[^:\n]{3,60}:\s*(.+)$/u.exec(line);
    if (colon) {
      const items = clean(colon[1]!).split(/\s*(?:,|;|\s\+\s|\s&\s)\s*/);
      if (items.length >= 3 && items.every(itemOk)) items.forEach((i) => add(i, line));
    }
    const li = LIST.exec(line.replace(/\s[#@][\p{L}\p{N}_.]+/gu, '').trim());
    if (li) {
      const head = li[1]!.split(LIST_CUT)[0]!.trim();
      if (head.split(/\s+/).length <= MAX_LIST_WORDS && !NOT_A_PLACE.test(head)) add(head, line);
    }
  }
  return out;
}

const PLACE_TYPES = new Set(['Restaurant', 'TouristAttraction', 'LocalBusiness', 'Museum', 'Place', 'CafeOrCoffeeShop', 'BarOrPub', 'Hotel']);

function address(a: unknown): string | undefined {
  if (typeof a === 'string') return a;
  if (a && typeof a === 'object') {
    const o = a as Record<string, unknown>;
    const parts = [o.streetAddress, o.postalCode, o.addressLocality].filter((x): x is string => typeof x === 'string');
    return parts.length ? parts.join(', ') : undefined;
  }
  return undefined;
}

function walk(node: unknown, out: JsonLdPlace[]): void {
  if (Array.isArray(node)) { node.forEach((n) => walk(n, out)); return; }
  if (!node || typeof node !== 'object') return;
  const o = node as Record<string, unknown>;
  if (Array.isArray(o['@graph'])) walk(o['@graph'], out);
  const types = ([] as unknown[]).concat(o['@type'] ?? []);
  if (typeof o.name === 'string' && types.some((t) => typeof t === 'string' && PLACE_TYPES.has(t))) {
    const geo = o.geo as Record<string, unknown> | undefined;
    const lat = Number(geo?.latitude), lng = Number(geo?.longitude);
    const hasGeo = geo !== undefined && Number.isFinite(lat) && Number.isFinite(lng);
    out.push({ name: o.name, ...(hasGeo ? { lat, lng } : {}), address: address(o.address) });
  }
}

export function parseJsonLd(blocks: string[]): JsonLdPlace[] {
  const out: JsonLdPlace[] = [];
  for (const b of blocks) {
    try { walk(JSON.parse(b), out); } catch { /* kaputtes JSON ignorieren */ }
  }
  return out;
}
