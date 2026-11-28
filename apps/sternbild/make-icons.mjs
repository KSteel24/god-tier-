// Zeichnet App-Symbole und iPhone-Startbilder als PNG, ohne Abhängigkeiten. Aufruf: node make-icons.mjs
// Motiv: Kassiopeia als goldenes W auf tiefblauem Nachthimmel. Vollflächig, damit "maskable" funktioniert.
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SPLASH_SIZES } from './build.mjs';

const TOP = [0x14, 0x20, 0x55], BOTTOM = [0x06, 0x0A, 0x18], GOLD = [0xFF, 0xC8, 0x57], WHITE = [0xFF, 0xF6, 0xDC];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
// Sterne der Kassiopeia (Anteile der Kantenlänge), mittig im sicheren Bereich; Linien verbinden sie der Reihe nach
const W = [[0.24, 0.40], [0.38, 0.64], [0.52, 0.46], [0.66, 0.66], [0.78, 0.36]];
const FAINT = [[0.14, 0.16, 0.006], [0.82, 0.14, 0.008], [0.9, 0.52, 0.006], [0.2, 0.86, 0.007], [0.7, 0.88, 0.006], [0.5, 0.2, 0.005], [0.08, 0.6, 0.005]];
const segDist = (x, y, a, b) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - (a[0] + t * dx), y - (a[1] + t * dy));
};
const inRound = (x, y, r) => { const cx = Math.min(Math.max(x, r), 1 - r), cy = Math.min(Math.max(y, r), 1 - r); return (x - cx) ** 2 + (y - cy) ** 2 <= r * r; };

/** Farbe an einer Stelle (u, v in 0..1). */
function colorAt(u, v) {
  let c = mix(TOP, BOTTOM, v);
  for (const [x, y, r] of FAINT) { const d = Math.hypot(u - x, v - y); if (d < r) c = mix(c, WHITE, 0.8); }
  for (let i = 0; i < W.length; i++) {   // Sternenglanz
    const d = Math.hypot(u - W[i][0], v - W[i][1]);
    const g = Math.max(0, 1 - d / 0.13); c = mix(c, GOLD, g * g * 0.45);
  }
  for (let i = 0; i + 1 < W.length; i++) if (segDist(u, v, W[i], W[i + 1]) < 0.011) c = mix(c, GOLD, 0.92);
  for (let i = 0; i < W.length; i++) {
    const d = Math.hypot(u - W[i][0], v - W[i][1]), r = i === 2 ? 0.05 : 0.038;
    if (d < r) c = mix(GOLD, WHITE, Math.max(0, 1 - d / r) * 0.8);
  }
  return c;
}

/** RGBA-Bild des Symbols; rounded=true schneidet die Ecken ab (für Startbilder). */
function iconRGBA(size, rounded) {
  const px = Buffer.alloc(size * size * 4), S = 3;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
      const u = (x + (sx + 0.5) / S) / size, v = (y + (sy + 0.5) / S) / size;
      if (rounded && !inRound(u, v, 0.22)) continue;
      const c = colorAt(u, v); r += c[0]; g += c[1]; b += c[2]; a++;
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

// Startbilder: Nachtfarbe, Symbol mittig
mkdirSync(join(here, 'splash'), { recursive: true });
const BG = [0x06, 0x0A, 0x18];
for (const [cw, ch, d] of SPLASH_SIZES) {
  const w = cw * d, h = ch * d, size = Math.round(Math.min(w, h) * 0.26);
  const icon = iconRGBA(size, true);
  const x0 = Math.round((w - size) / 2), y0 = Math.round((h - size) / 2);
  const base = Buffer.alloc(w * 4);
  for (let x = 0; x < w; x++) { base[x * 4] = BG[0]; base[x * 4 + 1] = BG[1]; base[x * 4 + 2] = BG[2]; base[x * 4 + 3] = 255; }
  save(`splash/night-${w}x${h}.png`, encode(w, h, (y) => {
    if (y < y0 || y >= y0 + size) return base;
    const row = Buffer.from(base);
    for (let x = 0; x < size; x++) {
      const s = ((y - y0) * size + x) * 4, o = (x0 + x) * 4, a = icon[s + 3] / 255;
      for (let k = 0; k < 3; k++) row[o + k] = Math.round(BG[k] * (1 - a) + icon[s + k] * a);
    }
    return row;
  }));
}
