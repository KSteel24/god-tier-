// Reise sichern und wiederherstellen: Datei lokal oder per Teilen-Menü (AirDrop). Der Import prüft streng und baut alles neu auf.
import { isDuplicate } from '../lib/guards';
import type { Category } from '../lib/importer';
import type { Pace } from '../lib/planner';
import { MAX_FILE, MAX_NOTE, mimeFor, sanitizeName, type DocRecord } from '../lib/documents';
import type { PlanSettings, Stop, Trip } from './trips';

export const MAX_BYTES = 24_000_000;
export const MAX_DOCS = 40;
const MAX_EXPORT_FILE = 12 * 1024 * 1024;
const MAX_STOPS = 200;
const CATEGORIES: Category[] = ['food', 'view', 'culture', 'night', 'other'];
const PACES: Pace[] = ['gemuetlich', 'normal', 'zuegig'];

const rec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

const validDay = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 14;

function cleanPlan(p: unknown): Partial<PlanSettings> {
  const out: Partial<PlanSettings> = {};
  if (!rec(p)) return out;
  if (PACES.includes(p.pace as Pace)) out.pace = p.pace as Pace;
  if (num(p.startMin) && Number.isInteger(p.startMin) && p.startMin >= 0 && p.startMin < 1440) out.startMin = p.startMin;
  if (typeof p.lunch === 'boolean') out.lunch = p.lunch;
  if (validDay(p.days)) out.days = p.days;
  if (typeof p.dateISO === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.dateISO)) out.dateISO = p.dateISO;
  return out;
}

export function exportBundle(trip: Trip, now = new Date()): string {
  const stops = trip.stops.map((s) => ({
    name: s.name, category: s.category, lat: s.lat, lng: s.lng, url: s.url, done: s.done,
    durationMin: s.durationMin, openHours: s.openHours, pinned: s.pinned, day: s.day,
  }));
  return JSON.stringify({ format: 'waypoint-trip', version: 1, exportedAt: now.toISOString(), cityId: trip.cityId, stops, plan: cleanPlan(trip.plan) }, null, 2);
}

function toBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** Export mit Dokumenten: Notizen immer, Dateien bis 12 MB und innerhalb der Gesamtgrenze. Der Rest wird gezählt. */
export async function exportWithDocs(trip: Trip, docs: DocRecord[], now = new Date()): Promise<{ json: string; omitted: number }> {
  const base = JSON.parse(exportBundle(trip, now)) as Record<string, unknown>;
  const documents: unknown[] = [];
  let omitted = 0, budget = MAX_BYTES - 1_000_000;
  for (const d of docs) {
    if (documents.length >= MAX_DOCS) { omitted++; continue; }
    if (d.kind === 'note') { documents.push({ kind: 'note', name: d.name, text: d.text ?? '' }); budget -= (d.text ?? '').length; continue; }
    const size = Math.max(d.size, d.blob?.size ?? 0);
    if (!d.blob || size > MAX_EXPORT_FILE || Math.ceil(size / 3) * 4 > budget) { omitted++; continue; }
    documents.push({ kind: 'file', name: d.name, mime: d.mime, data: toBase64(new Uint8Array(await d.blob.arrayBuffer())) });
    budget -= Math.ceil(size / 3) * 4;
  }
  if (documents.length) base.documents = documents;
  return { json: JSON.stringify(base, null, 2), omitted };
}

export function bundleFileName(cityName: string): string {
  const slug = cityName.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return `waypoint-${slug || 'reise'}.json`;
}

export interface ImportedTrip { cityId: string; stops: Stop[]; plan: Partial<PlanSettings> }
export type ImportedDoc = { kind: 'file'; name: string; mime: string; blob: Blob } | { kind: 'note'; name: string; text: string };
export type ParseResult = { ok: true; trip: ImportedTrip; dropped: number; docs: ImportedDoc[]; droppedDocs: number } | { ok: false; error: string };

function cleanStop(raw: unknown): Stop | null {
  if (!rec(raw) || typeof raw.name !== 'string') return null;
  const name = raw.name.trim().slice(0, 120);
  if (!name) return null;
  const hasLat = raw.lat !== undefined && raw.lat !== null, hasLng = raw.lng !== undefined && raw.lng !== null;
  if (hasLat !== hasLng) return null;
  const s: Stop = { id: crypto.randomUUID(), name, category: CATEGORIES.includes(raw.category as Category) ? (raw.category as Category) : 'other', done: raw.done === true };
  if (hasLat) {
    if (!num(raw.lat) || !num(raw.lng) || Math.abs(raw.lat) > 90 || Math.abs(raw.lng) > 180) return null;
    s.lat = raw.lat; s.lng = raw.lng;
  }
  if (typeof raw.url === 'string' && raw.url.length <= 500) {
    try { const u = new URL(raw.url); if (u.protocol === 'https:' || u.protocol === 'http:') s.url = u.href; } catch { /* kein gültiger Link */ }
  }
  if (num(raw.durationMin) && raw.durationMin > 0) s.durationMin = Math.min(600, Math.round(raw.durationMin));
  if (typeof raw.openHours === 'string' && raw.openHours.trim()) s.openHours = raw.openHours.trim().slice(0, 120);
  if (raw.pinned === true) s.pinned = true;
  if (validDay(raw.day)) s.day = raw.day;
  return s;
}

function cleanDoc(raw: unknown): ImportedDoc | null {
  if (!rec(raw) || typeof raw.name !== 'string') return null;
  const name = sanitizeName(raw.name);
  if (raw.kind === 'note') {
    if (typeof raw.text !== 'string' || !raw.text.trim() || !raw.name.trim()) return null;
    return { kind: 'note', name, text: raw.text.slice(0, MAX_NOTE) };
  }
  if (raw.kind !== 'file' || typeof raw.mime !== 'string' || typeof raw.data !== 'string') return null;
  const mime = mimeFor(name, raw.mime);
  if (!mime || raw.data.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(raw.data) || (raw.data.length / 4) * 3 > MAX_FILE + 3) return null;
  let bin: string;
  try { bin = atob(raw.data); } catch { return null; }
  if (bin.length > MAX_FILE) return null;
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { kind: 'file', name, mime, blob: new Blob([bytes], { type: mime }) };
}

export function parseBundle(text: string, knownCity: (id: string) => boolean): ParseResult {
  if (text.length > MAX_BYTES) return { ok: false, error: 'Datei zu groß.' };
  let j: unknown;
  try { j = JSON.parse(text); } catch { return { ok: false, error: 'Keine gültige Datei.' }; }
  if (!rec(j) || j.format !== 'waypoint-trip') return { ok: false, error: 'Keine WAYPOINT-Reise.' };
  if (j.version !== 1) return { ok: false, error: 'Version nicht unterstützt.' };
  if (typeof j.cityId !== 'string' || !knownCity(j.cityId)) return { ok: false, error: 'Reiseziel unbekannt.' };
  if (!Array.isArray(j.stops)) return { ok: false, error: 'Keine Stopps in der Datei.' };
  if (j.stops.length > MAX_STOPS) return { ok: false, error: `Zu viele Stopps (mehr als ${MAX_STOPS}).` };
  const stops = j.stops.map(cleanStop);
  const good = stops.filter((s): s is Stop => s !== null);
  const rawDocs = Array.isArray(j.documents) ? j.documents : [];
  const cleaned = rawDocs.slice(0, MAX_DOCS).map(cleanDoc);
  const docs = cleaned.filter((d): d is ImportedDoc => d !== null);
  const droppedDocs = rawDocs.length - docs.length;
  return { ok: true, trip: { cityId: j.cityId, stops: good, plan: cleanPlan(j.plan) }, dropped: stops.length - good.length, docs, droppedDocs };
}

export function mergeImported(trips: Trip[], incoming: ImportedTrip, genId: () => string = () => crypto.randomUUID()): { trips: Trip[]; added: number; skipped: number } {
  const existing = trips.find((t) => t.cityId === incoming.cityId);
  const acc: Stop[] = [...(existing?.stops ?? [])];
  let added = 0, skipped = 0;
  for (const s of incoming.stops) {
    const placed = acc.filter((x): x is Stop & { lat: number; lng: number } => x.lat !== undefined && x.lng !== undefined);
    const dup = s.lat !== undefined && s.lng !== undefined
      ? isDuplicate(placed, { lat: s.lat, lng: s.lng })
      : acc.some((x) => x.lat === undefined && x.name.toLowerCase() === s.name.toLowerCase());
    if (dup) skipped++; else { acc.push(s); added++; }
  }
  const need = Math.max(1, ...acc.map((x) => x.day ?? 1));
  const grown = existing && need > (existing.plan?.days ?? 1) ? { ...existing, stops: acc, plan: { ...existing.plan, days: need } } : existing ? { ...existing, stops: acc } : undefined;
  const merged: Trip = grown ?? { id: genId(), cityId: incoming.cityId, stops: acc, plan: incoming.plan };
  return { trips: existing ? trips.map((t) => (t === existing ? merged : t)) : [...trips, merged], added, skipped };
}

export interface ShareDeps {
  canShare?: (d: { files: File[] }) => boolean;
  share?: (d: ShareData) => Promise<void>;
  download: (f: File) => void;
}

export async function shareOrDownload(file: File, deps: ShareDeps, cityName: string): Promise<'shared' | 'cancelled' | 'downloaded'> {
  if (deps.canShare?.({ files: [file] }) && deps.share) {
    try {
      await deps.share({ title: `WAYPOINT · ${cityName}`, text: `Tagesroute ${cityName}`, files: [file] });
      return 'shared';
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return 'cancelled';
    }
  }
  deps.download(file);
  return 'downloaded';
}
