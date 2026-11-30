// Die einzige Verbindung der App: PEGELONLINE der Wasserstraßen- und Schifffahrtsverwaltung des Bundes (öffentlich, ohne Konto, ohne Schlüssel).
// Alles, was von dort kommt, ist fremde Eingabe: Es wird geprüft und bereinigt, bevor die App es benutzt. Reine Funktionen außer fetchJson.
export const HOST = 'www.pegelonline.wsv.de';
export const BASE = `https://${HOST}/webservices/rest-api/v2`;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (s) => typeof s === 'string' && UUID.test(s);

export const urls = {
  stations: () => `${BASE}/stations.json?includeTimeseries=true&prettyprint=false`,
  current: (id) => { if (!isUuid(id)) throw new Error('ungültige Kennung'); return `${BASE}/stations/${id}/W.json?includeCurrentMeasurement=true&includeCharacteristicValues=true&prettyprint=false`; },
  series: (id, days) => { if (!isUuid(id)) throw new Error('ungültige Kennung'); const d = Math.min(31, Math.max(1, Math.round(days))); return `${BASE}/stations/${id}/W/measurements.json?start=P${d}D&prettyprint=false`; },
};

const str = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');
const num = (v, lo = -1e5, hi = 1e6) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null);
const ms = (s) => { const t = typeof s === 'string' ? Date.parse(s) : NaN; return Number.isFinite(t) && t > Date.UTC(2000, 0, 1) && t < Date.now() + 7 * 864e5 ? t : null; };

/** "BAD HONNEF" wird "Bad Honnef", "ST. PAULI" bleibt "St. Pauli". */
export function nice(s) {
  return str(s, 80).toLowerCase().replace(/(^|[\s\-/(.])([a-zäöüß])/g, (m, a, b) => a + b.toUpperCase());
}

/** Messstellenliste: nur Stellen mit Wasserstand (W). Kompakt: u Kennung, n Name, w Gewässer, k Kilometer, e Einheit. */
export function parseStations(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [], seen = new Set();
  for (const s of raw) {
    if (!s || typeof s !== 'object' || !isUuid(s.uuid) || seen.has(s.uuid)) continue;
    const w = Array.isArray(s.timeseries) ? s.timeseries.find((t) => t && t.shortname === 'W') : null;
    if (!w) continue;
    const n = nice(s.longname), wat = nice(s.water?.longname);
    if (!n) continue;
    seen.add(s.uuid);
    out.push({ u: s.uuid.toLowerCase(), n, w: wat, k: num(s.km, -100, 5000), e: str(w.unit, 12) || 'cm' });
  }
  return out;
}

const STATES = { low: 'low', normal: 'normal', high: 'high' };
/** Aktuelle Messung und Kennwerte einer Messstelle. null, wenn nichts Brauchbares dabei ist. */
export function parseCurrent(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const c = raw.currentMeasurement, value = num(c?.value), t = ms(c?.timestamp);
  if (value === null || t === null) return null;
  const chars = (Array.isArray(raw.characteristicValues) ? raw.characteristicValues : []).slice(0, 30).flatMap((x) => {
    const v = num(x?.value), id = str(x?.shortname, 12);
    return v !== null && id ? [{ id, name: str(x.longname, 60), v }] : [];
  });
  return { unit: str(raw.unit, 12) || 'cm', value, t, state: STATES[c.stateMnwMhw] ?? null, chars };
}

/** Messreihe: aufsteigend nach Zeit, nur gültige Paare, höchstens 3000. */
export function parseSeries(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const p of raw) { const t = ms(p?.timestamp), v = num(p?.value); if (t !== null && v !== null) out.push({ t, v }); }
  out.sort((a, b) => a.t - b.t);
  return out.slice(-3000);
}

/** Holt JSON mit Zeitlimit. Nur Adressen dieses Anbieters, nichts anderes. */
export async function fetchJson(url, { timeout = 15000, signal } = {}) {
  if (!url.startsWith(`${BASE}/`)) throw new Error('fremde Adresse');
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), timeout);
  signal?.addEventListener('abort', () => ctl.abort());
  try {
    const r = await fetch(url, { signal: ctl.signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' });
    if (!r.ok) { const e = new Error(`Antwort ${r.status}`); e.status = r.status; throw e; }
    return await r.json();
  } finally { clearTimeout(timer); }
}
