'use strict';
// Erzeugt icons/icon-{180,192,512}.png. Nur Node-Bordmittel: node scripts/make-icons.js
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');

const { pal, frames } = require('../heroes.js').ART.frostwing, N = Math.sqrt(frames.face.length); // Frostwings Helm

const crc = b => { let c = ~0; for (const v of b) { c ^= v; for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0); } return ~c >>> 0; };
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]), len = Buffer.alloc(4), sum = Buffer.alloc(4);
  len.writeUInt32BE(data.length); sum.writeUInt32BE(crc(body));
  return Buffer.concat([len, body, sum]);
}

function png(size) {
  const scale = Math.floor(size * 0.84 / N), off = Math.floor((size - N * scale) / 2); // ganze Pixel, Motiv in den mittleren 84 Prozent
  const raw = Buffer.alloc(size * (size * 3 + 1)); // RGB ohne Alphakanal, Grund schwarz
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = Math.floor((x - off) / scale), j = Math.floor((y - off) / scale), ch = i >= 0 && i < N && j >= 0 && j < N ? frames.face[j * N + i] : '.';
    raw.writeUIntBE(ch === '.' ? 0 : parseInt(pal[parseInt(ch, 16)].slice(1), 16), y * (size * 3 + 1) + 1 + x * 3, 3);
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const out = path.join(__dirname, '..', 'icons');
fs.mkdirSync(out, { recursive: true });
for (const size of [180, 192, 512]) fs.writeFileSync(path.join(out, `icon-${size}.png`), png(size));
