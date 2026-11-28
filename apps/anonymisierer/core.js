// Kern des Anonymisierers: erkennen, ersetzen, zurückholen. Reine Funktionen, kein DOM, kein Netz.
// Platzhalter haben die Form <TYP_n>, zum Beispiel <EMAIL_1>. Gleiche Angabe ergibt gleichen Platzhalter.

export const TYPE_LABEL = {
  NAME: 'Name',
  ADRESSE: 'Adresse',
  EMAIL: 'E-Mail',
  TELEFON: 'Telefon',
  IBAN: 'IBAN',
  KARTE: 'Kartennummer',
  IP: 'IP-Adresse',
  NUMMER: 'Kennnummer',
  GEBURTSDATUM: 'Geburtsdatum',
  SCHLUESSEL: 'Passwort oder Schlüssel',
  TEXT: 'Markierter Text',
};

// Bei Überschneidung gewinnt die höhere Priorität, dann die längere Fundstelle.
const PRIO = { SCHLUESSEL: 95, IBAN: 90, KARTE: 85, EMAIL: 80, NUMMER: 70, GEBURTSDATUM: 70, IP: 60, TELEFON: 55, ADRESSE: 50, NAME: 45 };
const OWN_PRIO = 100;
const MAX_TERMS = 500;

const digitsOf = (s) => s.replace(/\D/g, '');
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ---------- Prüfsummen ----------

export function ibanValid(raw) {
  const t = raw.replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(t)) return false;
  let rem = 0;
  for (const ch of t.slice(4) + t.slice(0, 4)) {
    const v = ch >= 'A' ? ch.charCodeAt(0) - 55 : Number(ch);
    rem = (v > 9 ? rem * 100 + v : rem * 10 + v) % 97;
  }
  return rem === 1;
}

export function luhnValid(digits) {
  if (digits.length < 13 || digits.length > 19 || /^(\d)\1+$/.test(digits)) return false;
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return sum % 10 === 0;
}

// ---------- Detektoren: jeder liefert { start, end, type } ----------

function* all(re, text) {
  const r = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
  let m;
  while ((m = r.exec(text))) {
    if (m[0] === '') { r.lastIndex++; continue; }
    yield m;
  }
}

function groupHit(m, type, trim) {
  let [s, e] = m.indices[1];
  if (trim) { const t = m[1].replace(trim, ''); e = s + t.length; }
  return e > s ? { start: s, end: e, type } : null;
}

function ibans(text) {
  const out = [];
  for (const m of all(/\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]{4}){2,7}(?:[ ]?[A-Z0-9]{1,3})?\b/, text)) {
    let cand = m[0];
    let found = false;
    while (cand.length >= 15) {
      if (ibanValid(cand)) { out.push({ start: m.index, end: m.index + cand.length, type: 'IBAN' }); found = true; break; }
      const i = cand.lastIndexOf(' ');
      if (i < 0) break;
      cand = cand.slice(0, i);
    }
    // Form stimmt, Prüfziffer nicht (Tippfehler): im Zweifel trotzdem schützen.
    if (!found && m[0].replace(/ /g, '').length >= 15) out.push({ start: m.index, end: m.index + m[0].length, type: 'IBAN' });
  }
  return out;
}

function cards(text) {
  const out = [];
  for (const m of all(/(?<![\p{L}\p{N}])\d(?:[ -]?\d){12,18}(?![\p{L}\p{N}])/u, text)) {
    if (luhnValid(digitsOf(m[0]))) out.push({ start: m.index, end: m.index + m[0].length, type: 'KARTE' });
  }
  return out;
}

function emails(text) {
  const out = [];
  for (const m of all(/(?<![\p{L}\p{N}._%+-])[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.\p{L}{2,}/u, text)) {
    out.push({ start: m.index, end: m.index + m[0].length, type: 'EMAIL' });
  }
  return out;
}

function ips(text) {
  const out = [];
  const o = '(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)';
  for (const m of all(new RegExp(`(?<![\\d.])${o}(?:\\.${o}){3}(?!\\d|\\.\\d)`), text)) {
    if (/^(127\.|0\.0\.0\.0$)/.test(m[0])) continue;
    out.push({ start: m.index, end: m.index + m[0].length, type: 'IP' });
  }
  return out;
}

function phones(text) {
  const out = [];
  const res = [
    [/(?<![\p{L}\p{N}+])(?:\+|00)[1-9]\d{0,2}[ .\/-]?(?:\(0\)[ ]?)?\d[\d ().\/-]{6,18}\d/u, 9, 15],
    [/(?<![\p{L}\p{N}])0[1-9]\d{1,4}[ \/-]\d[\d \/-]{3,14}\d/u, 9, 13],
    [/(?<!\d)01[567]\d{8,9}(?!\d)/, 10, 11],
  ];
  for (const [re, min, max] of res) {
    for (const m of all(re, text)) {
      const n = digitsOf(m[0]).length;
      if (n >= min && n <= max) out.push({ start: m.index, end: m.index + m[0].length, type: 'TELEFON' });
    }
  }
  return out;
}

const KEY_RES = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bgh[pousr]_[A-Za-z0-9]{30,}/,
  /\bgithub_pat_[A-Za-z0-9_]{20,}/,
  /\bsk-[A-Za-z0-9_-]{20,}/,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}/,
  /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{5,}(?:\.[A-Za-z0-9_-]+)?/,
];

function secrets(text) {
  const out = [];
  for (const re of KEY_RES) for (const m of all(re, text)) out.push({ start: m.index, end: m.index + m[0].length, type: 'SCHLUESSEL' });
  for (const m of all(/\bBearer[ \t]+([A-Za-z0-9._~+\/=-]{20,})/d, text)) { const h = groupHit(m, 'SCHLUESSEL'); if (h) out.push(h); }
  for (const m of all(/\b(?:Passwort|Kennwort|Password|Passcode|PIN)[ \t]*[:=][ \t]*(\S{3,})/di, text)) {
    const h = groupHit(m, 'SCHLUESSEL', /[.,;]+$/);
    if (h) out.push(h);
  }
  return out;
}

const NUM_LABELS = 'Kundennummer|Kunden-Nr\\.?|Kundennr\\.?|Vertragsnummer|Vertrags-Nr\\.?|Aktenzeichen|Az\\.|Steuer-?ID|Steuernummer|Ausweisnummer|Personalausweisnummer|Mitgliedsnummer|Rechnungsnummer|Bestellnummer|Versicherungsnummer|Sozialversicherungsnummer|Referenznummer|Policennummer|Zählernummer';

function labelled(text) {
  const out = [];
  const num = new RegExp(`\\b(?:${NUM_LABELS})[ \\t]*[:#]?[ \\t]*([A-Za-z0-9][A-Za-z0-9/.\\-]{2,28})`, 'gid');
  for (const m of all(num, text)) {
    if (!/\d/.test(m[1])) continue;
    const h = groupHit(m, 'NUMMER', /[.\-/]+$/);
    if (h) out.push(h);
  }
  const dob = /\b(?:geboren am|geb\.(?: am)?|Geburtsdatum|Geburtstag|born on|DOB)[ \t]*:?[ \t]*(\d{1,2}\.\d{1,2}\.(?:\d{4}|\d{2}))/di;
  for (const m of all(dob, text)) { const h = groupHit(m, 'GEBURTSDATUM'); if (h) out.push(h); }
  return out;
}

const UNITS = new Set(['Euro', 'Mal', 'Stück', 'Tage', 'Jahre', 'Monate', 'Wörter', 'Zeichen', 'Meter', 'Kilometer', 'Gramm', 'Kilogramm', 'Prozent', 'Personen', 'Teilnehmer', 'Dollar']);

function addresses(text) {
  const out = [];
  const w = '[A-ZÄÖÜ][a-zäöüß]+';
  const pre = '(?:(?:Alte[rn]?|Neue[rn]?|Große[rn]?|Kleine[rn]?|Obere[rn]?|Untere[rn]?|Lange[rn]?|Bad|Sankt)[ ])?';
  const suf = ['straße', 'strasse', 'str\\.', 'weg', 'platz', 'allee', 'gasse', 'ring', 'damm', 'ufer', 'chaussee', 'steig', 'pfad'];
  const sufRe = `(?:${suf.join('|')}|-(?:${suf.map((x) => x[0].toUpperCase() + x.slice(1)).join('|')}))`;
  const street = new RegExp(`\\b${pre}${w}(?:-${w}){0,3}${sufRe}[ ]\\d{1,4}(?:[ ]?[a-z])?\\b(?:,?[ ]\\d{5}[ ]${w}(?:-${w})?)?`);
  for (const m of all(street, text)) out.push({ start: m.index, end: m.index + m[0].length, type: 'ADRESSE' });
  for (const m of all(new RegExp(`\\b\\d{5}[ ](${w})(?:[- ]${w})?`), text)) {
    if (!UNITS.has(m[1])) out.push({ start: m.index, end: m.index + m[0].length, type: 'ADRESSE' });
  }
  return out;
}

const NOT_A_NAME = new Set(['Ich', 'Wir', 'Sie', 'Er', 'Es', 'Die', 'Der', 'Das', 'Und', 'Bitte', 'Danke', 'Hallo', 'Sehr', 'Mit', 'Ihre', 'Ihr', 'Im', 'In', 'Am', 'An', 'Auf', 'Für', 'Von', 'Zu', 'Bei', 'Wie', 'Was', 'Wenn', 'Dass', 'Dies', 'Nach', 'Vor', 'Über', 'Mein', 'Meine']);

function persons(text) {
  const out = [];
  const n = "[A-ZÄÖÜ][A-Za-zÄÖÜäöüßé'’-]+";
  const re = new RegExp(`\\b(?:Herrn?|Frau|Hr\\.|Fr\\.|Dr\\.|Prof\\.|Mr\\.?|Mrs\\.?|Ms\\.?)[ ]((?:(?:Dr|Prof)\\.[ ])*${n}(?:[ ]${n})?)`, 'gd');
  for (const m of all(re, text)) {
    let name = m[1];
    const parts = name.split(' ');
    if (parts.length > 1 && NOT_A_NAME.has(parts[parts.length - 1])) name = parts.slice(0, -1).join(' ');
    if (NOT_A_NAME.has(name)) continue;
    const s = m.indices[1][0];
    out.push({ start: s, end: s + name.length, type: 'NAME' });
  }
  return out;
}

function ownTerms(text, terms) {
  const out = [];
  for (const t of terms.slice(0, MAX_TERMS)) {
    const v = (t.value || '').trim();
    if (v.length < 2) continue;
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(v)}(?![\\p{L}\\p{N}])`, 'giu');
    for (const m of all(re, text)) out.push({ start: m.index, end: m.index + m[0].length, type: t.type || 'NAME', own: true });
  }
  return out;
}

// ---------- Eigene Begriffe: Zeilen "Wert" oder "TYP=Wert" ----------

export function parseTerms(multiline) {
  const out = [];
  for (const raw of String(multiline || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const m = /^([A-Za-zÄÖÜäöü]{2,15})=(.+)$/.exec(line);
    out.push(m ? { type: m[1].toUpperCase().replace(/Ä/g, 'AE').replace(/Ö/g, 'OE').replace(/Ü/g, 'UE'), value: m[2].trim() } : { type: 'NAME', value: line });
  }
  return out;
}

// ---------- Erkennen ----------

export function detect(text, { terms = [] } = {}) {
  const raw = [
    ...ownTerms(text, terms),
    ...secrets(text), ...ibans(text), ...cards(text), ...emails(text), ...labelled(text),
    ...ips(text), ...phones(text), ...addresses(text), ...persons(text),
  ].map((f) => ({ ...f, prio: f.own ? OWN_PRIO : PRIO[f.type] ?? 10 }));
  raw.sort((a, b) => b.prio - a.prio || (b.end - b.start) - (a.end - a.start) || a.start - b.start);
  // Angenommene Fundstellen bleiben überschneidungsfrei und nach Start sortiert: es genügt, Vorgänger und Nachfolger zu prüfen.
  const accepted = [];
  for (const f of raw) {
    let lo = 0, hi = accepted.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (accepted[mid].start < f.start) lo = mid + 1; else hi = mid; }
    const prev = accepted[lo - 1], next = accepted[lo];
    if ((prev && prev.end > f.start) || (next && next.start < f.end)) continue;
    accepted.splice(lo, 0, f);
  }
  return accepted.map(({ start, end, type }) => ({ start, end, type, value: text.slice(start, end) }));
}

// ---------- Platzhalter vergeben, ersetzen, zurückholen ----------

export const emptyVault = () => ({ byKey: {}, byPh: {}, counters: {} });

export function keyOf(f) {
  const v = f.value;
  let n;
  switch (f.type) {
    case 'EMAIL': n = v.toLowerCase(); break;
    case 'IBAN': n = v.replace(/\s+/g, '').toUpperCase(); break;
    case 'KARTE': n = digitsOf(v); break;
    case 'TELEFON': n = digitsOf(v).replace(/^00/, '').replace(/^0(?=[1-9])/, '49'); break;
    default: n = v.toLowerCase().replace(/\s+/g, ' ').trim();
  }
  return `${f.type}|${n}`;
}

// Rein: ändert den übergebenen Tresor nicht, liefert einen neuen.
// reserved: Platzhalter, die schon im Originaltext stehen (sie werden nie vergeben, sonst würde das Zurückholen sie verfälschen)
export function assign(findings, vault, reserved = new Set()) {
  const next = { byKey: { ...vault.byKey }, byPh: { ...vault.byPh }, counters: { ...vault.counters } };
  const out = findings.map((f) => {
    const key = keyOf(f);
    let ph = Object.hasOwn(next.byKey, key) ? next.byKey[key] : null;
    if (ph && reserved.has(ph)) ph = null;   // steht dieses Muster schon im Originaltext, wird eine andere Nummer vergeben
    if (!ph) {
      let n = next.counters[f.type] || 0;
      do { n++; } while (reserved.has(`<${f.type}_${n}>`) || Object.hasOwn(next.byPh, `<${f.type}_${n}>`));
      next.counters[f.type] = n;
      ph = `<${f.type}_${n}>`;
      next.byKey[key] = ph;
      next.byPh[ph] = f.value;
    }
    return { ...f, key, placeholder: ph };
  });
  return { findings: out, vault: next };
}

export function anonymize(text, assigned) {
  const parts = [];
  let pos = 0;
  for (const f of [...assigned].sort((a, b) => a.start - b.start)) {
    parts.push(text.slice(pos, f.start), f.placeholder);
    pos = f.end;
  }
  parts.push(text.slice(pos));
  return parts.join('');
}

export function restore(text, vault) {
  const unknown = new Set();
  let restored = 0;
  const out = String(text).replace(/<([A-Z]+)_(\d+)>/g, (m) => {
    if (Object.hasOwn(vault.byPh, m)) { restored++; return vault.byPh[m]; }
    unknown.add(m);
    return m;
  });
  return { text: out, restored, unknown: [...unknown] };
}

// ---------- Sicherheitsstufe eines Textes (nach den Angaben, die in ihm sichtbar sind) ----------

export const LEVELS = ['OFFEN', 'VERTRAULICH', 'STRENG GEHEIM'];
const TOP_SECRET = new Set(['SCHLUESSEL', 'IBAN', 'KARTE']);

// Schlüssel, Bankdaten und Karten: streng geheim. Jede andere erkannte Angabe: vertraulich. Nichts: offen.
export function classify(findings) {
  if (findings.some((f) => TOP_SECRET.has(f.type))) return LEVELS[2];
  return findings.length ? LEVELS[1] : LEVELS[0];
}
