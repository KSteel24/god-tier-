// Zeichnet die App-Symbole als PNG, ohne Abhängigkeiten. Aufruf: node make-icons.mjs
// Motiv: Textzeilen, eine davon mit Marker überdeckt (= ersetzt). Vollflächig, damit "maskable" funktioniert.
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const INK = [0x15, 0x1A, 0x21], LINE = [0x9A, 0xA6, 0xB4], MARK = [0xFF, 0xE2, 0x7A];
// Form: [x0, y0, x1, y1, Radius, Farbe] in Anteilen der Kantenlänge
const SHAPES = [
  [0.20, 0.305, 0.74, 0.375, 0.035, LINE],
  [0.17, 0.435, 0.83, 0.565, 0.04, MARK],
  [0.30, 0.478, 0.70, 0.522, 0.022, INK],
  [0.20, 0.625, 0.62, 0.695, 0.035, LINE],
];

function inRRect(x, y, [x0, y0, x1, y1, r]) {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const cx = Math.min(Math.max(x, x0 + r), x1 - r), cy = Math.min(Math.max(y, y0 + r), y1 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

function render(size) {
  const px = Buffer.alloc(size * (size * 4 + 1));
  const S = 3; // 3x3 Mittelung gegen Treppenkanten
  for (let y = 0; y < size; y++) {
    const row = y * (size * 4 + 1);
    px[row] = 0;
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0;
      for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
        const u = (x + (sx + 0.5) / S) / size, v = (y + (sy + 0.5) / S) / size;
        let c = INK;
        for (const s of SHAPES) if (inRRect(u, v, s)) c = s[5];
        r += c[0]; g += c[1]; b += c[2];
      }
      const o = row + 1 + x * 4, n = S * S;
      px[o] = Math.round(r / n); px[o + 1] = Math.round(g / n); px[o + 2] = Math.round(b / n); px[o + 3] = 255;
    }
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
function png(size) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(render(size), { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const here = dirname(fileURLToPath(import.meta.url));
for (const [name, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]]) {
  writeFileSync(join(here, name), png(size));
  console.log(`${name} ${size}x${size}`);
}
