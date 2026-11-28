// Das Licht über dem Wasser nach echter Tageszeit: warmes Morgenlicht, klarer Tag, goldener Abend, Dämmerung, Nacht.
// Stützstellen je Stunde, dazwischen weich überblendet. Reine Rechnung.
const K = (skyTop, skyBottom, waterTop, waterBottom, glow) => ({ skyTop, skyBottom, waterTop, waterBottom, glow });
const KEYS = [
  [0, K('#0B1126', '#1C2648', '#19223F', '#0A1021', '#5B6BA0')],     // Nacht
  [5, K('#1A2142', '#5A4A6E', '#3A3A5E', '#141A30', '#C98F8A')],     // Vor der Dämmerung
  [7, K('#7FA3C4', '#F4C9A0', '#C79A82', '#4A6679', '#FFD9A8')],     // Warmes Morgenlicht
  [12, K('#6FA8D6', '#D4EAF4', '#7DB2C6', '#2F6580', '#FFFFFF')],    // Klarer Tag
  [17.5, K('#6D86B4', '#F2B98A', '#C98C74', '#41557C', '#FFC58A')],  // Goldene Stunde
  [19.5, K('#3B3566', '#D08A8A', '#74587A', '#262B4F', '#E89A8C')],  // Abenddämmerung
  [22, K('#0F1530', '#232C52', '#1D2748', '#0C1224', '#5B6BA0')],    // Nacht
  [24, K('#0B1126', '#1C2648', '#19223F', '#0A1021', '#5B6BA0')],    // wieder Mitternacht
];
export const INK = '#F4F1EA';   // Schriftfarbe: auf allen Wasserfarben unten hell genug (durch Test gesichert)

const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
const toHex = (c) => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;
const smooth = (t) => t * t * (3 - 2 * t);
const lerpHex = (a, b, t) => { const x = hex(a), y = hex(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };

/** Farben für eine Uhrzeit (Stunden mit Nachkomma, 0 bis 24). Wert außerhalb wird umgebrochen. */
export function palette(hour) {
  const h = ((hour % 24) + 24) % 24;
  let i = 0;
  while (i < KEYS.length - 2 && h >= KEYS[i + 1][0]) i++;
  const [h0, a] = KEYS[i], [h1, b] = KEYS[i + 1], t = smooth(Math.min(1, Math.max(0, (h - h0) / (h1 - h0))));
  const out = {};
  for (const k of Object.keys(a)) out[k] = lerpHex(a[k], b[k], t);
  return out;
}
/** Uhrzeit als Stunden mit Nachkomma aus einem Date (Ortszeit). */
export const hourOf = (d = new Date()) => d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
export const luminance = (h) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; const [r, g, b] = hex(h); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
export const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
