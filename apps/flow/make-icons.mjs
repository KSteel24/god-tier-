// Zeichnet App-Symbole und iPhone-Startbilder als PNG, ohne Abhängigkeiten. Aufruf: node make-icons.mjs
// Motiv: drei Glasbahnen mit leuchtenden Glaskugeln auf Anthrazit. Vollflächig, damit "maskable" funktioniert.
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SPLASH_SIZES } from './build.mjs';

const TOP = [0x1F, 0x21, 0x29], BOTTOM = [0x08, 0x09, 0x0C];
const COLORS = [[245, 160, 74], [59, 143, 217], [134, 184, 154]];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
// Drei sanft geschwungene Bahnen im sicheren Bereich; ein Linienzug je Bahn (Anteile der Kantenlänge)
const LANE_Y = [0.275, 0.5, 0.725], AMP = [0.04, -0.04, 0.036], PHASE = [0, 0.4, 0.9], ORB_AT = [0.66, 0.4, 0.74], HALF = 0.05;
const lanePts = LANE_Y.map((y, k) => Array.from({ length: 49 }, (_, i) => { const x = 0.17 + (i / 48) * 0.66; return [x, y + AMP[k] * Math.sin((i / 48) * 5.4 + PHASE[k])]; }));
const orbPos = lanePts.map((pts, k) => pts[Math.round(ORB_AT[k] * 48)]);
function dist(x, y, pts) {
  let m = Infinity;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1], dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy));
    const d = Math.hypot(x - (ax + t * dx), y - (ay + t * dy)); if (d < m) m = d;
  }
  return m;
}

/** Farbe an einer Stelle (u, v in 0..1) auf dem Hauptbild. */
function colorAt(u, v) {
  let c = mix(TOP, BOTTOM, v);
  c = mix(c, [255, 190, 120], 0.05 * clamp(1 - Math.hypot(u - 0.1, v - 0.05) / 0.9));
  for (let k = 0; k < 3; k++) {
    const d = dist(u, v, lanePts[k]), col = COLORS[k];
    if (d < HALF + 0.004) {
      c = mix(c, col, 0.2);                                          // halbtransparenter Körper
      if (Math.abs(d - HALF) < 0.0035) c = mix(c, [255, 255, 255], 0.42);   // Kante des Glases
      if (u < orbPos[k][0]) c = mix(c, col, 0.22 * clamp(1 - d / HALF));  // Leuchtspur bis zur Kugel
    }
  }
  for (let k = 0; k < 3; k++) {
    const [cx, cy] = orbPos[k], col = COLORS[k], R = 0.047, d = Math.hypot(u - cx, v - cy);
    if (d > R * 3) continue;
    if (d > R) { const g = Math.exp(-((d - R) / R) * 1.6) * 0.45; c = [c[0] + (col[0] - c[0]) * g, c[1] + (col[1] - c[1]) * g, c[2] + (col[2] - c[2]) * g]; continue; }
    const nx = (u - cx) / R, ny = (v - cy) / R, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const diff = clamp(nx * -0.42 + ny * -0.5 + nz * 0.76), spec = clamp(nx * -0.42 + ny * -0.5 + nz * 0.76) ** 28, rim = (1 - nz) ** 2;
    const body = mix(mix(col, [0, 0, 0], 0.62), col, 0.25 + 0.75 * diff);
    c = mix(body, [255, 255, 255], clamp(spec * 0.95 + rim * 0.3));
  }
  return c;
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
const BG = [0x0D, 0x0E, 0x12];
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
