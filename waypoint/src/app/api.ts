import { createDetailGate } from '../map/detailGate';
import { nominatimUrl, type NominatimResult } from '../lib/resolver';
import type { Deps, Meta } from './inbox';
import type { LatLng } from '../map/region';

const NOMINATIM_GAP_MS = 1100; // Nutzungsregel von Nominatim: höchstens 1 Anfrage pro Sekunde

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', headers: { Accept: 'application/json' } });
  const j = (await r.json().catch(() => ({}))) as { error?: string };
  if (!r.ok) throw new Error(j.error ?? 'Abruf fehlgeschlagen.');
  return j as T;
}

/** Netzzugriffe der Inbox. Die Ortssuche läuft erst nach Bestätigung durch `ask`. */
export function apiDeps(ask: () => Promise<boolean>): Deps {
  const gate = createDetailGate(ask);
  let last = 0;
  return {
    resolveShort: async (url) => (await getJson<{ url: string }>('/api/resolve?url=' + encodeURIComponent(url))).url,
    fetchMeta: (url) => getJson<Meta>('/api/meta?url=' + encodeURIComponent(url)),
    async geocode(name: string, city: LatLng, limit?: number): Promise<NominatimResult[]> {
      if ((await gate.request()) !== 'detail') { const e = new Error('Ortssuche abgelehnt.'); e.name = 'Declined'; throw e; }
      const wait = last + NOMINATIM_GAP_MS - Date.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      last = Date.now();
      return getJson<NominatimResult[]>(nominatimUrl(name, city, limit));
    },
  };
}
