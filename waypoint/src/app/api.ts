import { createDetailGate } from '../map/detailGate';
import { nominatimUrl, type NominatimResult } from '../lib/resolver';
import type { Deps, Meta, SpotHit } from './inbox';
import type { LatLng } from '../map/region';

const NOMINATIM_GAP_MS = 1100; // Nutzungsregel von Nominatim: höchstens 1 Anfrage pro Sekunde

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', headers: { Accept: 'application/json' } });
  const j = (await r.json().catch(() => ({}))) as { error?: string };
  if (!r.ok) throw new Error(j.error ?? 'Abruf fehlgeschlagen.');
  return j as T;
}

export interface CloudOption {
  /** Schalter in der App (Standard aus). */
  enabled(): boolean;
  /** Rückfrage vor jeder Nutzung; sagt, was das Gerät verlässt und wohin. */
  ask(): Promise<boolean>;
  /** Stadtname der Reise, mehr geht nicht mit. */
  city(): string;
}

/** Netzzugriffe der Inbox. Die Ortssuche läuft erst nach Bestätigung durch `ask`, die Cloud-KI nur mit Schalter und Zusage. */
export function apiDeps(ask: () => Promise<boolean>, cloud?: CloudOption): Deps {
  const gate = createDetailGate(ask);
  let last = 0;
  return {
    resolveShort: async (url) => (await getJson<{ url: string }>('/api/resolve?url=' + encodeURIComponent(url))).url,
    fetchMeta: (url) => getJson<Meta>('/api/meta?url=' + encodeURIComponent(url)),
    ...(cloud ? {
      async spots(url: string): Promise<SpotHit[]> {
        if (!cloud.enabled()) return [];
        if (!(await cloud.ask())) { const e = new Error('Cloud-KI abgelehnt.'); e.name = 'Declined'; throw e; }
        const r = await fetch('/api/spots', {
          method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ url, city: cloud.city() }),
        });
        const j = (await r.json().catch(() => ({}))) as { error?: string; spots?: { name?: unknown; source?: unknown; evidence?: unknown }[] };
        if (!r.ok) throw new Error(j.error ?? 'Cloud-KI nicht erreichbar.');
        return (j.spots ?? []).flatMap((x): SpotHit[] => typeof x.name !== 'string' ? [] : [{
          name: x.name,
          ...(typeof x.source === 'string' ? { source: x.source } : {}),
          ...(typeof x.evidence === 'string' && x.evidence ? { evidence: x.evidence } : {}),
        }]);
      },
    } : {}),
    async geocode(name: string, city: LatLng, limit?: number): Promise<NominatimResult[]> {
      if ((await gate.request()) !== 'detail') { const e = new Error('Ortssuche abgelehnt.'); e.name = 'Declined'; throw e; }
      const wait = last + NOMINATIM_GAP_MS - Date.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      last = Date.now();
      return getJson<NominatimResult[]>(nominatimUrl(name, city, limit));
    },
  };
}
