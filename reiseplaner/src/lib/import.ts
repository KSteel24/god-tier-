import { extractCandidates, MAX_CANDIDATES, type Candidate } from "./extract.ts";
import { categoryFromOsm, type GeoHit } from "./geocode.ts";
import { pageMeta } from "./page-meta.ts";
import type { Store } from "./store.ts";
import type { Trip } from "./types.ts";

export interface ImportDeps {
  store: Store;
  geocode: (name: string, o: { hint?: string; destination?: string }) => Promise<GeoHit | null>;
  fetchPage: (url: string) => Promise<string>;
  /** null = kein lokales LLM konfiguriert. */
  llm: ((i: { text?: string; imageBase64?: string }) => Promise<Candidate[]>) | null;
}

export interface ImportResult { status: number; body: object }

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_URL = 2048;
const MAX_TEXT = 20_000;
const DEFAULT_TRIP = "Meine Reise";

type Parsed = { url?: string; text?: string; image?: string; tripId?: number };
type Fail = { status: number; error: string };

const fail = (status: number, error: string): Fail => ({ status, error });
const empty = (v: unknown): boolean => v === undefined || v === null || v === "";

function parse(payload: unknown): Parsed | Fail {
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) return fail(400, "JSON-Objekt erwartet.");
  const p = payload as Record<string, unknown>;
  const out: Parsed = {};

  for (const [key, max] of [["url", MAX_URL], ["text", MAX_TEXT]] as const) {
    if (empty(p[key])) continue;
    const v = p[key];
    if (typeof v !== "string") return fail(400, `${key} muss ein String sein.`);
    if (v.length > max) return fail(400, `${key} ist zu lang.`);
    if (v.trim()) out[key] = v.trim();
  }

  if (!empty(p.tripId)) {
    const v = p.tripId;
    const n = typeof v === "number" ? v : typeof v === "string" && /^\d+$/.test(v.trim()) ? Number(v) : NaN;
    if (!Number.isSafeInteger(n) || n < 1) return fail(400, "tripId muss eine positive Ganzzahl sein.");
    out.tripId = n;
  }

  if (!empty(p.imageBase64)) {
    if (typeof p.imageBase64 !== "string") return fail(400, "imageBase64 muss ein String sein.");
    // Kurzbefehle liefern Base64 oft mit Zeilenumbrüchen, manche Clients mit Data-URI-Präfix.
    const b64 = p.imageBase64.replace(/^data:[^,]*,/, "").replace(/\s+/g, "");
    if (b64.length > Math.ceil((MAX_IMAGE_BYTES * 4) / 3) + 4) return fail(413, "Bild ist größer als 8 MB.");
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(b64)) return fail(400, "imageBase64 ist kein gültiges Base64.");
    const bytes = Buffer.byteLength(b64, "base64");
    if (bytes > MAX_IMAGE_BYTES) return fail(413, "Bild ist größer als 8 MB.");
    const head = Buffer.from(b64.slice(0, 16), "base64");
    const png = head.length >= 4 && head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
    const jpg = head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!png && !jpg) return fail(400, "Nur PNG oder JPEG. HEIC im Kurzbefehl zuerst in JPEG umwandeln.");
    out.image = b64;
  }

  if (!out.url && !out.text && !out.image) return fail(400, "url, text oder imageBase64 erforderlich.");
  return out;
}

const httpUrl = (s: string | undefined): string | null => {
  if (!s) return null;
  try {
    const u = new URL(s);
    return u.protocol === "http:" || u.protocol === "https:" ? s : null;
  } catch {
    return null;
  }
};

async function resolveTrip(store: Store, tripId: number | undefined): Promise<Trip | null> {
  if (tripId !== undefined) return store.getTrip(tripId);
  return (await store.getLatestTrip()) ?? store.createTrip(DEFAULT_TRIP);
}

function merge(a: Candidate[], b: Candidate[]): Candidate[] {
  const seen = new Set(a.map((c) => c.name.toLowerCase()));
  const out = [...a];
  for (const c of b) {
    if (out.length >= MAX_CANDIDATES) break;
    if (!seen.has(c.name.toLowerCase())) { seen.add(c.name.toLowerCase()); out.push(c); }
  }
  return out;
}

export async function runImport(payload: unknown, deps: ImportDeps): Promise<ImportResult> {
  const p = parse(payload);
  if ("error" in p) return { status: p.status, body: { error: p.error } };

  const trip = await resolveTrip(deps.store, p.tripId);
  if (!trip) return { status: 404, body: { error: "Reise nicht gefunden." } };

  const sourceUrl = httpUrl(p.url);
  let candidates = extractCandidates({ url: p.url, text: p.text });

  // Link nur abrufen, wenn Text und Kartenlink nichts ergeben haben (so wenig Fremdkontakt wie nötig).
  if (candidates.length === 0 && sourceUrl) {
    try {
      const meta = pageMeta(await deps.fetchPage(sourceUrl));
      if (meta) candidates = extractCandidates({ text: meta }, { bare: false });
    } catch { /* Abruf ist best effort */ }
  }

  let imageIgnored = false;
  let llmFailed = false;
  if (p.image && !deps.llm) {
    if (candidates.length === 0) {
      return { status: 422, body: { error: "Screenshots brauchen ein lokales LLM (LLM_BASE_URL und LLM_MODEL). Sende stattdessen Text oder Link." } };
    }
    imageIgnored = true;
  } else if (deps.llm && (p.image || (candidates.length === 0 && p.text))) {
    try {
      candidates = merge(candidates, await deps.llm({ text: p.text, imageBase64: p.image }));
    } catch {
      llmFailed = true;
    }
  }
  if (candidates.length === 0) {
    return llmFailed
      ? { status: 502, body: { error: "Das lokale LLM ist nicht erreichbar oder lieferte keine gültige Antwort." } }
      : { status: 422, body: { error: "Kein Ort erkannt." } };
  }

  const spots: object[] = [];
  const skipped: { name: string; reason: string }[] = [];
  for (const c of candidates) {
    let lat = c.lat;
    let lon = c.lon;
    let hit: GeoHit | null = null;
    if (lat === undefined || lon === undefined) {
      try {
        const o: { hint?: string; destination?: string } = {};
        if (c.hint) o.hint = c.hint;
        if (trip.destination) o.destination = trip.destination;
        hit = await deps.geocode(c.name, o);
      } catch {
        skipped.push({ name: c.name, reason: "Geocoding fehlgeschlagen" });
        continue;
      }
      if (!hit) { skipped.push({ name: c.name, reason: "nicht gefunden" }); continue; }
      lat = hit.lat;
      lon = hit.lon;
    }
    const category =
      c.category === "other" && hit?.osmCategory && hit.osmKind
        ? (categoryFromOsm(hit.osmCategory, hit.osmKind) ?? "other")
        : c.category;
    const { spot, duplicate } = await deps.store.insertSpot({
      tripId: trip.id, name: c.name, category, lat, lon,
      address: hit?.address ?? null, osmType: hit?.osmType ?? null, osmId: hit?.osmId ?? null, sourceUrl,
    });
    spots.push({
      id: spot.id, name: spot.name, category: spot.category, lat: spot.lat, lon: spot.lon,
      address: spot.address, sourceUrl: spot.sourceUrl, duplicate,
    });
  }

  if (spots.length === 0) {
    return { status: 422, body: { error: "Kein Ort auf der Karte gefunden.", skipped } };
  }
  const names = (spots as { name: string }[]).map((s) => s.name).join(", ");
  return {
    status: 200,
    body: {
      ok: true, tripId: trip.id, tripName: trip.name, spots, skipped,
      ...(imageIgnored ? { imageIgnored: true } : {}),
      message: `${spots.length} ${spots.length === 1 ? "Ort" : "Orte"} in „${trip.name}“: ${names}`,
    },
  };
}
