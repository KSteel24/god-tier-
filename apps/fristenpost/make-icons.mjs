// Zeichnet App-Symbole und iPhone-Startbilder als PNG, ohne Abhängigkeiten. Aufruf: node make-icons.mjs
// Motiv: Luftpost-Umschlag mit Poststempel auf dunklem Blau. Vollflächig, damit "maskable" funktioniert.
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SPLASH_SIZES } from './build.mjs';

const NAVY = [0x16, 0x21, 0x3A], WHITE = [0xFD, 0xFC, 0xF8], FLAP = [0xDD, 0xE3, 0xEE], RED = [0xC8, 0x37, 0x2D], BLUE = [0x1E, 0x4E, 0x8C];
const DESK = { light: [0xE6, 0xE8, 0xEE], dark: [0x0E, 0x12, 0x19] };
// Formen: ['r', x0, y0, x1, y1, Radius, Farbe] Rechteck, ['t', [[x,y]...], Farbe] Dreieck, ['o', cx, cy, r, Dicke, Farbe] Ring; Anteile der Kantenlänge, spätere Formen liegen oben
const stripes = Array.from({ length: 8 }, (_, i) => ['r', 0.17 + i * 0.0825, 0.685, 0.17 + (i + 1) * 0.0825, 0.725, 0, i % 2 ? BLUE : RED]);
const SHAPES = [
  ['r', 0.14, 0.28, 0.86, 0.74, 0.045, WHITE],
  ['t', [[0.158, 0.285], [0.842, 0.285], [0.5, 0.572]], FLAP],
  ...stripes,
  ['o', 0.69, 0.30, 0.125, 0.022, RED],
  ['r', 0.60, 0.292, 0.78, 0.31, 0.009, RED],
];

function inShape(x, y, s) {
  if (s[0] === 'r') {
    const [, x0, y0, x1, y1, r] = s;
    if (x < x0 || x > x1 || y < y0 || y > y1) return false;
    const cx = Math.min(Math.max(x, x0 + r), x1 - r), cy = Math.min(Math.max(y, y0 + r), y1 - r);
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
  }
  if (s[0] === 'o') { const d = Math.hypot(x - s[1], y - s[2]); return d <= s[3] && d >= s[3] - s[4]; }
  const [a, b, c] = s[1];   // Dreieck per Vorzeichentest
  const sign = (p, q, r2) => (p[0] - r2[0]) * (q[1] - r2[1]) - (q[0] - r2[0]) * (p[1] - r2[1]);
  const p = [x, y], d1 = sign(p, a, b), d2 = sign(p, b, c), d3 = sign(p, c, a);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
}
const colorOf = (s) => (s[0] === 'r' ? s[6] : s[0] === 'o' ? s[5] : s[2]);

/** RGBA-Bild des Symbols; rounded=true schneidet die Ecken ab (für Startbilder). */
function iconRGBA(size, rounded) {
  const px = Buffer.alloc(size * size * 4);
  const S = 3; // 3x3 Mittelung gegen Treppenkanten
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
      const u = (x + (sx + 0.5) / S) / size, v = (y + (sy + 0.5) / S) / size;
      if (rounded && !inShape(u, v, ['r', 0, 0, 1, 1, 0.22])) continue;
      let c = NAVY;
      for (const s of SHAPES) if (inShape(u, v, s)) c = colorOf(s);
      r += c[0]; g += c[1]; b += c[2]; a++;
    }
    const o = (y * size + x) * 4, n = Math.max(a, 1);
    px[o] = Math.round(r / n); px[o + 1] = Math.round(g / n); px[o + 2] = Math.round(b / n); px[o + 3] = Math.round(255 * a / (S * S));
  }
  return px;
}

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (buf) => { let c = 0xFFFFFFFF; for (const b of buf) c = crcTable[(c ^ b) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
/** PNG aus einer Zeilenfunktion row(y) -> Buffer mit w*4 Bytes (RGBA). */
function encode(w, h, row) {
  const raw = Buffer.alloc(h * (w * 4 + 1));
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; row(y).copy(raw, y * (w * 4 + 1) + 1); }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const here = dirname(fileURLToPath(import.meta.url));
const save = (rel, buf) => { writeFileSync(join(here, rel), buf); console.log(`${rel} ${buf.length} Bytes`); };

// App-Symbole (quadratisch, vollflächig)
for (const [name, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]]) {
  const px = iconRGBA(size, false);
  save(name, encode(size, size, (y) => px.subarray(y * size * 4, (y + 1) * size * 4)));
}

// Startbilder: Schreibtischfarbe, Symbol mittig
mkdirSync(join(here, 'splash'), { recursive: true });
for (const scheme of ['light', 'dark']) {
  for (const [cw, ch, d] of SPLASH_SIZES) {
    const w = cw * d, h = ch * d, size = Math.round(Math.min(w, h) * 0.24);
    const icon = iconRGBA(size, true), bg = DESK[scheme];
    const x0 = Math.round((w - size) / 2), y0 = Math.round((h - size) / 2);
    const base = Buffer.alloc(w * 4);
    for (let x = 0; x < w; x++) { base[x * 4] = bg[0]; base[x * 4 + 1] = bg[1]; base[x * 4 + 2] = bg[2]; base[x * 4 + 3] = 255; }
    save(`splash/${scheme}-${w}x${h}.png`, encode(w, h, (y) => {
      if (y < y0 || y >= y0 + size) return base;
      const row = Buffer.from(base);
      for (let x = 0; x < size; x++) {
        const s = ((y - y0) * size + x) * 4, o = (x0 + x) * 4, a = icon[s + 3] / 255;
        for (let k = 0; k < 3; k++) row[o + k] = Math.round(bg[k] * (1 - a) + icon[s + k] * a);
      }
      return row;
    }));
  }
}
