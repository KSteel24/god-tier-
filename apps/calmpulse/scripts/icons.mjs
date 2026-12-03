// Erzeugt die PNG-Icons ohne Abhängigkeiten: Lotus in Glaskugel.
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateSync } from 'node:zlib';

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body) >>> 0, body.length + 4);
  return out;
}

const cover = (dist, edge) => Math.min(1, Math.max(0, edge - dist + 0.5));

const mix = (a, b, k) => a + (b - a) * k;
const smooth = (v) => Math.min(1, Math.max(0, v));

// Lotus in Glaskugel auf Marineschwarz: drei Blütenlagen, Bernstein vorn, Nebelblau hinten.
export function renderIcon(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const layers = [
    { n: 7, spread: 74, len: 0.4, w: 0.2, col: [0x8f, 0xa8, 0xd0], a: 0.5 },
    { n: 5, spread: 56, len: 0.32, w: 0.18, col: [0xf0, 0x9a, 0x45], a: 0.6 },
    { n: 3, spread: 32, len: 0.22, w: 0.16, col: [0xff, 0xc3, 0x78], a: 0.75 },
  ];
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size - 0.5;
      const v = (y + 0.5) / size - 0.5;
      const d = Math.hypot(u, v);
      let rgb = [6, 10, 16];
      const glow = Math.exp(-((d / 0.3) ** 2)) * 0.55;
      rgb = rgb.map((c, k) => mix(c, [0xf0, 0x9a, 0x45][k], glow));
      const rim = smooth(1 - Math.abs(d - 0.43) / 0.012) * 0.5 + smooth((d - 0.3) / 0.13) * (d < 0.43 ? 0.06 : 0);
      rgb = rgb.map((c) => mix(c, 255, rim));
      const px = u;
      const py = v - 0.1;
      for (const L of layers) {
        for (let i = 0; i < L.n; i++) {
          const ang = ((L.n === 1 ? 0 : -L.spread + (2 * L.spread * i) / (L.n - 1)) * Math.PI) / 180;
          const lx = px * Math.cos(ang) + py * Math.sin(ang);
          const ly = -px * Math.sin(ang) + py * Math.cos(ang);
          const t = -ly / L.len;
          if (t < 0 || t > 1) continue;
          const half = L.w * Math.sin(Math.PI * Math.pow(t, 0.75)) * 0.5;
          const cov = smooth((half - Math.abs(lx)) * size * 0.9);
          if (cov > 0) rgb = rgb.map((c, k) => mix(c, L.col[k], cov * L.a * (0.55 + 0.45 * t)));
        }
      }
      const i = y * (size * 4 + 1) + 1 + x * 4;
      for (let k = 0; k < 3; k++) raw[i + k] = Math.round(Math.min(255, rgb[k]));
      raw[i + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'icons');
await mkdir(dir, { recursive: true });
for (const [name, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]]) {
  await writeFile(join(dir, name), renderIcon(size));
}
console.log('Icons geschrieben nach', dir);
