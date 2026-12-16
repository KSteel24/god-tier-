import type { Category } from "./types.ts";

export interface GeoHit {
  lat: number;
  lon: number;
  osmType: string;
  osmId: number;
  address: string;
  name?: string;
  osmCategory?: string;
  osmKind?: string;
}

export interface GeocodeOptions {
  fetchFn?: typeof fetch;
  /** Ortsbezug aus der Bildunterschrift. */
  hint?: string;
  /** Reiseziel der Reise, begrenzt Fehltreffer auf der ganzen Welt. */
  destination?: string;
  minIntervalMs?: number;
  timeoutMs?: number;
}

const ENDPOINT = "https://nominatim.openstreetmap.org/search";
// Generischer Client-Name: keine Kontaktdaten (Zero-Data-Leak).
const USER_AGENT = "reiseplaner-private/1.0";

// Nominatim-Nutzungsrichtlinie: höchstens 1 Anfrage pro Sekunde, daher eine Warteschlange.
let queue: Promise<unknown> = Promise.resolve();
let lastStart = 0;

export function geocode(name: string, opts: GeocodeOptions = {}): Promise<GeoHit | null> {
  const run = async (): Promise<GeoHit | null> => {
    const wait = lastStart + (opts.minIntervalMs ?? 1100) - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastStart = Date.now();
    return query(name, opts);
  };
  const p = queue.then(run, run);
  queue = p.catch(() => undefined);
  return p;
}

async function query(name: string, opts: GeocodeOptions): Promise<GeoHit | null> {
  const parts: string[] = [];
  for (const p of [name, opts.hint, opts.destination]) {
    const t = p?.trim();
    if (t && !parts.some((x) => x.toLowerCase() === t.toLowerCase())) parts.push(t);
  }
  const params = new URLSearchParams({ q: parts.join(", "), format: "jsonv2", limit: "1" });
  const res = await (opts.fetchFn ?? fetch)(`${ENDPOINT}?${params}`, {
    // Browser verbieten das Setzen von User-Agent; dort identifiziert Nominatim über den Referer.
    headers: typeof window === "undefined"
      ? { "User-Agent": USER_AGENT, "Accept-Language": "de,en;q=0.5" }
      : { "Accept-Language": "de,en;q=0.5" },
    signal: AbortSignal.timeout(opts.timeoutMs ?? 8000),
  });
  if (!res.ok) throw new Error(`Nominatim HTTP ${res.status}`);
  const data: unknown = await res.json();
  const first = Array.isArray(data) ? (data[0] as Record<string, unknown> | undefined) : undefined;
  if (!first) return null;
  const lat = Number(first.lat);
  const lon = Number(first.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  if (typeof first.osm_type !== "string" || typeof first.osm_id !== "number") return null;
  return {
    lat,
    lon,
    osmType: first.osm_type,
    osmId: first.osm_id,
    address: String(first.display_name ?? "").slice(0, 200),
    name: typeof first.name === "string" && first.name ? first.name : undefined,
    osmCategory: typeof first.category === "string" ? first.category : undefined,
    osmKind: typeof first.type === "string" ? first.type : undefined,
  };
}

const OSM: Record<string, Record<string, Category>> = {
  amenity: { cafe: "cafe", bar: "bar", pub: "bar", biergarten: "bar", nightclub: "bar", restaurant: "food", fast_food: "food", food_court: "food", ice_cream: "food" },
  tourism: { attraction: "sights", museum: "sights", viewpoint: "sights", gallery: "sights", zoo: "sights", theme_park: "sights", artwork: "sights" },
  leisure: { park: "sights", garden: "sights" },
};

/** Verfeinert die Kategorie anhand des OSM-Objekttyps; null, wenn OSM nichts Passendes liefert. */
export function categoryFromOsm(osmCategory: string, osmKind: string): Category | null {
  if (osmCategory === "historic" || osmCategory === "natural") return "sights";
  return OSM[osmCategory]?.[osmKind] ?? null;
}
