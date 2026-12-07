export interface Candidate { name: string; evidence: string }
export interface JsonLdPlace { name: string; lat?: number; lng?: number; address?: string }

const MAX_CANDIDATES = 8;
const PIN = /📍\s*([^📍#\n]+)/gu;
const LABEL = /^\s*(?:Ort:|Location:|Adresse:)\s*(.+)$/iu;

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
