// Zeichnet App-Symbole und iPhone-Startbilder als PNG, ohne Abhängigkeiten. Aufruf: node make-icons.mjs
// Motiv: ein Steinturm im Abendlicht, gespiegelt im ruhigen Wasser. Vollflächig, damit "maskable" funktioniert.
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SPLASH_SIZES } from './build.mjs';

const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
const WY = 0.62;   // Wasserlinie
const SKY = [hex('#3B3566'), hex('#E8A98F')], WATER = [hex('#74587A'), hex('#262B4F')];
// Fels und Steine von unten nach oben: [Mitte x, Mitte y, halbe Breite, halbe Höhe, Farbe]
const ROCK = [0.5, 0.62, 0.27, 0.075, [96, 92, 90]];
const STONES = [[0.5, 0.572, 0.165, 0.034, [150, 146, 138]], [0.512, 0.533, 0.135, 0.03, [112, 122, 134]], [0.496, 0.496, 0.105, 0.027, [176, 156, 132]], [0.506, 0.462, 0.078, 0.024, [96, 100, 108]], [0.5, 0.433, 0.05, 0.02, [140, 136, 128]]];
const grain = (u, v) => { const n = Math.sin(u * 912.3 + v * 437.7) * 43758.5453; return n - Math.floor(n); };

/** Farbe des Fels- oder Steinturms an einer Stelle, oder null. */
function scene(u, v) {
  for (let i = STONES.length - 1; i >= -1; i--) {
    const [cx, cy, a, b, col] = i < 0 ? ROCK : STONES[i];
    const dx = (u - cx) / a, dy = (v - cy) / b, f = Math.abs(dx) ** 3.4 + Math.abs(dy) ** 3.4;
    if (f > 1) continue;
    if (i < 0 && v > WY) continue;                        // der Fels endet an der Wasserlinie
    let light = clamp(0.55 - 0.5 * dy - 0.22 * dx);
    let c = mix(mix(col, [0, 0, 0], 0.55), mix(col, [255, 255, 255], 0.18), light);
    c = mix(c, [255, 255, 255], 0.5 * clamp((-dy - 0.7) / 0.3) * clamp(1 - f * 0.4));   // Lichtkante oben
    c = mix(c, [0, 0, 0], 0.25 * clamp((dy - 0.5) / 0.5));                                // Schatten unten
    const g = (grain(u, v) - 0.5) * 18; return c.map((x) => clamp(x + g, 0, 255));
  }
  return null;
}

/** Farbe an einer Stelle (u, v in 0..1) auf dem Hauptbild. */
function colorAt(u, v) {
  let c;
  if (v < WY) {
    c = mix(SKY[0], SKY[1], clamp(v / WY) ** 0.9);
    c = mix(c, [255, 217, 168], 0.34 * clamp(1 - Math.hypot(u - 0.3, (v - 0.5) * 1.3) / 0.5));   // tiefes Sonnenlicht
  } else {
    const t = (v - WY) / (1 - WY);
    c = mix(WATER[0], WATER[1], t);
    c = mix(c, [255, 190, 150], 0.12 * clamp(1 - Math.abs(u - 0.3) / 0.35) * (1 - t));
    const m = scene(u + Math.sin(v * 90) * 0.0035, WY - (v - WY));                              // Spiegelbild, leicht gewellt
    if (m) c = mix(c, m, 0.42 * (1 - t) ** 1.2);
    c = mix(c, [255, 255, 255], 0.1 * clamp(1 - Math.abs(v - WY - 0.012) / 0.012));             // Glanz an der Wasserlinie
  }
  const s = scene(u, v);
  return s ?? c;
}

/** Hauptbild als RGB in Gleitkomma, mit 2x2-Mittelung. */
function master(size) {
  const px = new Float32Array(size * size * 3), S = 2;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let r = 0, g = 0, b = 0;
    for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) { const c = colorAt((x + (sx + 0.5) / S) / size, (y + (sy + 0.5) / S) / size); r += c[0]; g += c[1]; b += c[2]; }
    const o = (y * size + x) * 3; px[o] = r / (S * S); px[o + 1] = g / (S * S); px[o + 2] = b / (S * S);
  }
  return px;
}
/** Verkleinern durch Mittelung der überdeckten Felder. */
function shrink(src, from, to) {
  const out = new Float32Array(to * to * 3), k = from / to;
  for (let y = 0; y < to; y++) for (let x = 0; x < to; x++) {
    const x0 = Math.floor(x * k), x1 = Math.max(x0 + 1, Math.floor((x + 1) * k)), y0 = Math.floor(y * k), y1 = Math.max(y0 + 1, Math.floor((y + 1) * k));
    let r = 0, g = 0, b = 0, n = 0;
    for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) { const o = (yy * from + xx) * 3; r += src[o]; g += src[o + 1]; b += src[o + 2]; n++; }
    const o = (y * to + x) * 3; out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n;
  }
  return out;
}
/** RGBA-Bytes; rounded=true schneidet die Ecken weich ab (für Startbilder). */
function rgba(rgb, size, rounded) {
  const px = Buffer.alloc(size * size * 4), R = 0.22 * size;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const o = (y * size + x) * 4, s = (y * size + x) * 3;
    let a = 1;
    if (rounded) { const cx = clamp(x + 0.5, R, size - R), cy = clamp(y + 0.5, R, size - R); a = clamp(R - Math.hypot(x + 0.5 - cx, y + 0.5 - cy) + 0.5); }
    px[o] = Math.round(rgb[s]); px[o + 1] = Math.round(rgb[s + 1]); px[o + 2] = Math.round(rgb[s + 2]); px[o + 3] = Math.round(255 * a);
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
const M = 512, big = master(M);

// App-Symbole (quadratisch, vollflächig)
for (const [name, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]]) {
  const px = rgba(size === M ? big : shrink(big, M, size), size, false);
  save(name, encode(size, size, (y) => px.subarray(y * size * 4, (y + 1) * size * 4)));
}

// Startbilder: Anthrazit, Symbol mittig
mkdirSync(join(here, 'splash'), { recursive: true });
const BG = [0x1B, 0x21, 0x44];
for (const [cw, ch, d] of SPLASH_SIZES) {
  const w = cw * d, h = ch * d, size = Math.round(Math.min(w, h) * 0.26);
  const icon = rgba(shrink(big, M, size), size, true);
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
