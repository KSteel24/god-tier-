import { parseShared } from '../lib/importer';
import { extractCandidates, parseJsonLd } from '../lib/adapters';
import { checkAdd, guardPlace } from '../lib/guards';
import { decide, type NominatimResult } from '../lib/resolver';
import type { LatLng } from '../map/region';
import { addPlace, type Trip } from './trips';

export interface Found { name: string; lat?: number; lng?: number; confidence: number; decision: 'accept' | 'review'; evidence: string; url?: string }
export interface InboxItem {
  id: string; input: string;
  status: 'queued' | 'fetching' | 'needs_review' | 'saved' | 'failed';
  found: Found[]; manual?: boolean; error?: string; hint?: string; note?: string;
}
export interface SpotHit { name: string; source?: string; evidence?: string }
export interface Meta { title?: string; description?: string; author?: string; ld?: string[]; note?: string }
export interface Deps {
  resolveShort(url: string): Promise<string>;
  fetchMeta(url: string): Promise<Meta>;
  geocode(name: string, city: LatLng, limit?: number): Promise<NominatimResult[]>;
  /** Optional: Namen aus der Beschreibung eines Links über die Cloud-KI. Wirft `Declined`, wenn die Rückfrage abgelehnt wird. */
  spots?(url: string): Promise<(string | SpotHit)[]>;
}

const URL_RE = /https?:\/\/[^\s<>"']+/gi;
const MAX_CANDIDATES = 20;

/** Jede URL einzeln, jede übrige Zeile als Notiz. Eine Namenszeile direkt vor einer reinen URL-Zeile bleibt bei der URL. */
export function splitInput(text: string): string[] {
  // Eine eingefügte Video-Beschreibung mit mehreren Spots bleibt ein Eintrag, sonst würde jede Zeile ein eigener Stopp.
  if (!URL_RE.test(text) && extractCandidates(text).length >= 2) return [text.trim()];
  const out: string[] = [];
  let note: string | null = null;
  const flush = () => { if (note) out.push(note); note = null; };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    const urls = line.match(URL_RE) ?? [];
    if (!urls.length) { flush(); note = line; continue; }
    if (urls.length === 1 && line === urls[0] && note) { out.push(`${note}\n${line}`); note = null; continue; }
    flush();
    out.push(...urls);
  }
  flush();
  return [...new Set(out)];
}

const PLATFORM_TAIL = /\s*[|–—-]\s*(?:TikTok|Google Maps|YouTube|Instagram|Tripadvisor)\b.*$/iu;

/** Beschreibung als Stoppname: ohne Links und Hashtags, erste Zeile, höchstens 60 Zeichen. */
export function hintFromTitle(title: string | undefined): string | undefined {
  const line = (title ?? '').split(/\r?\n/).map((l) => l.replace(URL_RE, ' ').replace(/[#@][\p{L}\p{N}_]+/gu, ' ').replace(PLATFORM_TAIL, '').replace(/\s+/g, ' ').trim()).find(Boolean);
  if (!line) return undefined;
  return line.length > 60 ? line.slice(0, 59).trimEnd() + '…' : line;
}

const done = (item: InboxItem, patch: Partial<InboxItem>): InboxItem => ({ ...item, ...patch });
const isDeclined = (e: unknown) => e instanceof Error && e.name === 'Declined';

async function fromText(text: string, city: LatLng, deps: Deps, found: Found[], url?: string): Promise<void> {
  for (const c of extractCandidates(text).slice(0, MAX_CANDIDATES - found.length)) {
    const r = decide(c.name, city, await deps.geocode(c.name, city));
    if (r.decision !== 'reject' && r.lat !== undefined && r.lng !== undefined)
      found.push({ name: r.name ?? c.name, lat: r.lat, lng: r.lng, confidence: Math.round(r.score * 100) / 100, decision: r.decision, evidence: c.evidence, url });
  }
}

const NO_TEXT_HINT = ' Kopieren Sie die Beschreibung des Videos und fügen Sie sie hier ein, dann suche ich die Spots daraus.';

export async function processItem(item: InboxItem, city: LatLng, deps: Deps): Promise<InboxItem> {
  try {
    let p = parseShared(item.input);
    const hint = item.input.replace(URL_RE, '').trim() || undefined;
    if (p.needsResolve && p.url) {
      const real = await deps.resolveShort(p.url);
      p = { ...parseShared(real), url: real };
      p.name ??= hint;
    }
    if (p.lat !== undefined && p.lng !== undefined) {
      const g = guardPlace(city, { lat: p.lat, lng: p.lng });
      if (!g.ok) return done(item, { status: 'failed', error: `${Math.round(g.km)} km von der Reisestadt entfernt.` });
      return done(item, { status: 'saved', found: [{ name: p.name ?? hint ?? 'Neuer Stopp', lat: p.lat, lng: p.lng, confidence: 1, decision: 'accept', evidence: p.url ?? item.input, url: p.url }] });
    }
    if (p.url && (p.source === 'tiktok' || p.source === 'instagram' || p.source === 'unknown')) {
      const meta = await deps.fetchMeta(p.url);
      const found: Found[] = [];
      for (const l of parseJsonLd(meta.ld ?? [])) {
        if (l.lat !== undefined && l.lng !== undefined && guardPlace(city, { lat: l.lat, lng: l.lng }).ok)
          found.push({ name: l.name, lat: l.lat, lng: l.lng, confidence: 0.9, decision: 'accept', evidence: l.address ?? l.name, url: p.url });
      }
      let note: string | undefined;
      if (deps.spots) {
        try {
          for (const raw of await deps.spots(p.url)) {
            const h: SpotHit = typeof raw === 'string' ? { name: raw } : raw;
            const from = found.length;
            await fromText(`📍 ${h.name}`, city, deps, found, h.source ?? p.url);
            if (h.evidence) for (const f of found.slice(from)) f.evidence = h.evidence;
          }
        } catch (e) { if (!isDeclined(e)) note = `Cloud-KI: ${e instanceof Error && e.message ? e.message : 'nicht erreichbar.'}`; }
      }
      try { await fromText(`${meta.title ?? ''}\n${meta.description ?? ''}`, city, deps, found, p.url); } catch (e) { if (!isDeclined(e)) throw e; }
      const seen = new Set<string>();
      const unique = found.filter((f) => { const k = f.name.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
      if (unique.length) return done(item, { status: 'needs_review', found: unique, ...(note ? { note } : {}) });
      return done(item, { status: 'saved', manual: true, hint: hintFromTitle(meta.title), ...(meta.note || note ? { error: [note, meta.note ? meta.note + NO_TEXT_HINT : ''].filter(Boolean).join(' ') } : {}) });
    }
    if (!p.url && extractCandidates(item.input).length) {
      const found: Found[] = [];
      try { await fromText(item.input, city, deps, found); } catch (e) { if (!isDeclined(e)) throw e; }
      if (found.length) return done(item, { status: 'needs_review', found });
    }
    return done(item, { status: 'saved', manual: true });
  } catch (e) {
    return done(item, { status: 'failed', error: e instanceof Error && e.message ? e.message : 'Abruf fehlgeschlagen.' });
  }
}

export function acceptFound(trip: Trip, item: InboxItem, picks: number[], city: LatLng): Trip {
  let t = trip;
  for (const i of picks) {
    const f = item.found[i];
    if (!f || f.lat === undefined || f.lng === undefined) continue;
    const here = { lat: f.lat, lng: f.lng };
    const existing = t.stops.filter((s): s is typeof s & { lat: number; lng: number } => s.lat !== undefined && s.lng !== undefined);
    if (checkAdd(city, existing, here) !== 'ok') continue;
    t = addPlace(t, { name: f.name, ...here, url: f.url, category: parseShared(f.name).category });
  }
  return t;
}
