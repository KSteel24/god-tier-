// Erzeugtes Cover: gleiche Seed-Zeichenkette ergibt immer dasselbe flache Bild. Nur Farben aus dem Register-Design.

export const PATTERNS = ["wellen", "gitter", "punkte", "streifen", "bloecke", "ringe"];

const INK = "#111111";
const PAPER = "#F7F7F4";
const SIG = "#FF4A1C";
const MUTE = "#4A524F";
const BG = "#E4E6E1";

const PAIRS = [
  [SIG, INK], [INK, SIG], [PAPER, INK], [MUTE, PAPER],
  [BG, SIG], [SIG, PAPER], [INK, PAPER], [PAPER, SIG],
];

/** FNV-1a, 32 Bit, über UTF-16-Einheiten. */
export function hash32(text) {
  let h = 0x811c9dc5;
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

function luminance(hex) {
  const v = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
}

/** WCAG-Kontrastverhältnis zweier Hex-Farben (#rrggbb). */
export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

export function coverSpec(seed, title) {
  const h = hash32(seed);
  const [bg, fg] = PAIRS[h % PAIRS.length];
  const pattern = PATTERNS[(h >>> 8) % PATTERNS.length];
  const first = [...String(title ?? "").trim()][0];
  const letter = first && /[\p{L}\p{N}]/u.test(first) ? first.toUpperCase() : "N";
  // Buchstabe: lesbar (mindestens 3:1) und möglichst nicht in der Musterfarbe; sonst der kontrastreichste.
  const ranked = [INK, PAPER, SIG].sort((a, b) => contrast(bg, b) - contrast(bg, a));
  const letterColor = ranked.find((c) => c !== fg && contrast(bg, c) >= 3) ?? ranked[0];
  const variant = h >>> 24;
  return { bg, fg, pattern, letter, letterColor, variant };
}
