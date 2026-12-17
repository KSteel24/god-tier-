import type { Category } from "./types.ts";

export interface Candidate {
  name: string;
  category: Category;
  /** Ortsbezug aus der Bildunterschrift (z. B. Stadt), wird dem Geocoding als Kontext mitgegeben. */
  hint?: string;
  lat?: number;
  lon?: number;
}

export const MAX_CANDIDATES = 10;
export const MAX_NAME = 120;

type Scored = Exclude<Category, "other">;
// Reihenfolge = Vorrang bei Gleichstand.
export const KEYWORDS: Record<Scored, string[]> = {
  cafe: ["café", "cafe", "coffee", "kaffee", "espresso", "bakery", "bäckerei", "konditorei", "matcha", "latte", "roastery", "rösterei"],
  bar: ["bar", "cocktail", "cocktails", "pub", "rooftop", "brewery", "brauerei", "speakeasy", "weinbar", "biergarten", "drinks", "lounge"],
  food: ["restaurant", "pizza", "pizzeria", "ramen", "sushi", "burger", "food", "foodie", "essen", "dinner", "lunch", "brunch", "tapas", "trattoria", "bistro", "streetfood", "kebab", "taco", "tacos", "pasta", "imbiss", "frühstück", "breakfast"],
  sights: ["sightseeing", "museum", "castle", "castelo", "schloss", "burg", "tempel", "temple", "church", "kirche", "viewpoint", "miradouro", "aussicht", "strand", "beach", "park", "sehenswürdigkeit", "landmark", "tower", "turm", "garden", "garten", "waterfall", "wasserfall", "hike", "wandern"],
};
const ORDER: Scored[] = ["cafe", "bar", "food", "sights"];

const PIN = /[📍📌]\uFE0F?[ \t]*([^\n]+)/gu;
const LABEL = /^[ \t]*(?:ort|location|adresse|address|where|wo)[ \t]*[:：][ \t]*(.+)$/gimu;
const URL_RE = /https?:\/\/\S+/gi;

const tokens = (s: string): string[] => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
const hashtags = (s: string): string[] => [...s.toLowerCase().matchAll(/#([\p{L}\p{N}_]+)/gu)].map((m) => m[1]);

const matches = (word: string, cat: Scored): boolean =>
  KEYWORDS[cat].includes(word) || (word.endsWith("s") && KEYWORDS[cat].includes(word.slice(0, -1)));

function categorize(name: string, fullText: string): Category {
  const tags = hashtags(fullText);
  const nameTokens = tokens(name);
  const textTokens = tokens(fullText);
  let best: Category = "other";
  let bestScore = 0;
  for (const cat of ORDER) {
    let score = 0;
    for (const t of nameTokens) if (matches(t, cat)) score += 3;
    for (const t of tags) if (matches(t, cat)) score += 3;
    for (const t of textTokens) if (matches(t, cat)) score += 1;
    if (score > bestScore) { best = cat; bestScore = score; }
  }
  return best;
}

function cleanName(raw: string): string {
  const n = raw
    .replace(URL_RE, " ")
    .replace(/#[\p{L}\p{N}_]+/gu, " ")
    .replace(/\p{Extended_Pictographic}|\uFE0F/gu, " ")
    .replace(/\s+/g, " ")
    .replace(/^["'„“”«»‚‘’\s.:;!?\-–—]+|["'„“”«»‚‘’\s.:;!?\-–—]+$/g, "")
    .trim();
  return n.slice(0, MAX_NAME).trim();
}

const valid = (n: string): boolean => n.length >= 2 && /\p{L}/u.test(n);

function fromPinLine(line: string): { name: string; hint?: string } | null {
  const cleaned = line.replace(URL_RE, " ").replace(/#[\p{L}\p{N}_]+/gu, " ");
  const [first, ...rest] = cleaned.split(/\s*(?:,|\||·|–|—| - )\s*/);
  const name = cleanName(first ?? "");
  if (!valid(name)) return null;
  const hint = rest.map((p) => cleanName(p)).filter(Boolean).join(", ");
  return hint ? { name, hint } : { name };
}

const num = (s: string | undefined): number | undefined => {
  const v = Number(s);
  return s !== undefined && Number.isFinite(v) && Math.abs(v) <= 180 ? v : undefined;
};

function decode(s: string): string {
  try { return decodeURIComponent(s.replace(/\+/g, " ")); } catch { return s; }
}

function fromMapLink(raw: string): { name: string; lat?: number; lon?: number } | null {
  let u: URL;
  try { u = new URL(raw); } catch { return null; }
  const host = u.hostname.toLowerCase();
  if (/(^|\.)google\.[a-z.]+$/.test(host) && u.pathname.startsWith("/maps")) {
    const place = /\/maps\/(?:place|search)\/([^/@]+)/.exec(u.pathname)?.[1];
    const name = place ? decode(place) : u.searchParams.get("q") ?? u.searchParams.get("query") ?? "";
    const pin = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/.exec(raw) ?? /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec(u.pathname);
    const cleaned = cleanName(name);
    if (!valid(cleaned) || /^-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?$/.test(cleaned)) return null;
    return { name: cleaned, lat: num(pin?.[1]), lon: num(pin?.[2]) };
  }
  if (host === "maps.apple.com" || host === "maps.apple") {
    const name = cleanName(u.searchParams.get("q") ?? u.searchParams.get("name") ?? u.searchParams.get("address") ?? "");
    if (!valid(name)) return null;
    const [lat, lon] = (u.searchParams.get("ll") ?? u.searchParams.get("coordinate") ?? "").split(",");
    return { name, lat: num(lat), lon: num(lon) };
  }
  return null;
}

/** Regelbasierte Ortserkennung ohne Netz und ohne KI: Kartenlinks, Pin-Zeilen, Kurztext. */
export function extractCandidates(
  input: { url?: string; text?: string },
  opts: { bare?: boolean } = {},
): Candidate[] {
  const text = (input.text ?? "").trim();
  const urls = [input.url ?? "", ...(text.match(URL_RE) ?? [])].filter(Boolean);
  const found: { name: string; hint?: string; lat?: number; lon?: number; ctx?: string }[] = [];

  for (const u of urls) {
    const hit = fromMapLink(u);
    if (hit) found.push(hit);
  }
  for (const re of [PIN, LABEL]) {
    for (const m of text.matchAll(re)) {
      const hit = fromPinLine(m[1]);
      // Eigene Hashtags der Zeile gelten für diese Zeile, sonst der ganze Text.
      if (hit) found.push(hashtags(m[1]).length > 0 ? { ...hit, ctx: m[1] } : hit);
    }
  }
  // Kurztext als Ortsname nur ohne Link: Share-Texte ("Schau dir das an") sind keine Orte.
  if (found.length === 0 && opts.bare !== false && urls.length === 0) {
    const bare = text.replace(URL_RE, " ").replace(/#[\p{L}\p{N}_]+/gu, " ").replace(/[ \t]+/g, " ").trim();
    if (bare.length >= 2 && bare.length <= 80 && !bare.includes("\n") && bare.split(" ").length <= 8 && !/[.!?]$/.test(bare)) {
      const name = cleanName(bare);
      if (valid(name)) found.push({ name });
    }
  }

  const seen = new Set<string>();
  const out: Candidate[] = [];
  for (const f of found) {
    const key = f.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const { ctx, ...rest } = f;
    out.push({ ...rest, category: categorize(f.name, ctx ?? text) });
    if (out.length === MAX_CANDIDATES) break;
  }
  return out;
}
