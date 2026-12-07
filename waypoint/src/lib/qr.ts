/** QR-Encoder nach ISO 18004: Byte-Modus, Fehlerkorrektur L oder M, Version 1 bis 10. */
export type Ecl = 'L' | 'M';
export interface QrMatrix { version: number; size: number; modules: boolean[][] }

const EC = {
  L: { c: [7, 10, 15, 20, 26, 18, 20, 24, 30, 18], b: [1, 1, 1, 1, 1, 2, 2, 2, 2, 4], f: 1 },
  M: { c: [10, 16, 26, 18, 24, 16, 18, 22, 22, 26], b: [1, 1, 1, 2, 2, 4, 4, 4, 5, 5], f: 0 },
} as const;

const rawModules = (v: number): number => {
  let r = (16 * v + 128) * v + 64;
  if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; }
  return r;
};
const dataCodewords = (v: number, e: Ecl): number => Math.floor(rawModules(v) / 8) - EC[e].c[v - 1]! * EC[e].b[v - 1]!;

const gmul = (x: number, y: number): number => {
  let z = 0;
  for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; }
  return z;
};

function reedSolomon(data: number[], degree: number): number[] {
  const g: number[] = Array(degree - 1).fill(0).concat(1);
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < g.length; j++) { g[j] = gmul(g[j]!, root); if (j + 1 < g.length) g[j] = g[j]! ^ g[j + 1]!; }
    root = gmul(root, 2);
  }
  const r: number[] = Array(degree).fill(0);
  for (const b of data) {
    const f = b ^ r.shift()!;
    r.push(0);
    g.forEach((c, i) => { r[i] = r[i]! ^ gmul(c, f); });
  }
  return r;
}

export function buildQr(text: string, ecl: Ecl): QrMatrix {
  const bytes = Array.from(new TextEncoder().encode(text));
  let v = 1;
  for (; v <= 10; v++) if (4 + (v < 10 ? 8 : 16) + 8 * bytes.length <= dataCodewords(v, ecl) * 8) break;
  if (v > 10) throw new Error('Text zu lang für Version 10');

  const bits: number[] = [];
  const put = (val: number, n: number) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  put(4, 4); put(bytes.length, v < 10 ? 8 : 16); bytes.forEach((b) => put(b, 8));
  const cap = dataCodewords(v, ecl) * 8;
  put(0, Math.min(4, cap - bits.length)); put(0, (8 - (bits.length % 8)) % 8);
  for (let p = 0xec; bits.length < cap; p ^= 0xec ^ 0x11) put(p, 8);
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));

  const nb = EC[ecl].b[v - 1]!, el = EC[ecl].c[v - 1]!, rc = Math.floor(rawModules(v) / 8);
  const ns = nb - (rc % nb), sl = Math.floor(rc / nb);
  const blocks: number[][] = [];
  for (let i = 0, k = 0; i < nb; i++) {
    const d = data.slice(k, k + sl - el + (i < ns ? 0 : 1)); k += d.length;
    const e = reedSolomon(d, el);
    if (i < ns) d.push(0);
    blocks.push(d.concat(e));
  }
  const cw: number[] = [];
  for (let i = 0; i < blocks[0]!.length; i++) blocks.forEach((b, j) => { if (i !== sl - el || j >= ns) cw.push(b[i]!); });

  const size = v * 4 + 17;
  const m: boolean[][] = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const fn: boolean[][] = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const set = (x: number, y: number, d: boolean) => { m[y]![x] = d; fn[y]![x] = true; };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]] as const) {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x >= 0 && y >= 0 && x < size && y < size) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(x, y, d !== 2 && d !== 4); }
    }
  }
  const ap: number[] = [];
  if (v > 1) {
    const n = Math.floor(v / 7) + 2, st = Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2;
    ap.push(6);
    for (let p = size - 7, k = 1; k < n; p -= st, k++) ap.splice(1, 0, p);
  }
  ap.forEach((cx, i) => ap.forEach((cy, j) => {
    if (i === 0 && j === 0 || i === 0 && j === ap.length - 1 || i === ap.length - 1 && j === 0) return;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }));

  const format = (mask: number) => {
    const d = (EC[ecl].f << 3) | mask;
    let r = d;
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const bt = ((d << 10) | r) ^ 0x5412, b = (i: number) => ((bt >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) set(8, i, b(i));
    set(8, 7, b(6)); set(8, 8, b(7)); set(7, 8, b(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, b(i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, b(i));
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, b(i));
    set(8, size - 8, true);
  };
  format(0);
  if (v >= 7) {
    let r = v;
    for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
    const bt = (v << 12) | r;
    for (let i = 0; i < 18; i++) { const c = ((bt >>> i) & 1) === 1, a = size - 11 + (i % 3), b = Math.floor(i / 3); set(a, b, c); set(b, a, c); }
  }

  let i = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) {
      const x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - vert : vert;
      if (!fn[y]![x] && i < cw.length * 8) { m[y]![x] = ((cw[i >>> 3]! >>> (7 - (i & 7))) & 1) === 1; i++; }
    }
  }

  const masks: Array<(x: number, y: number) => boolean> = [
    (x, y) => (x + y) % 2 === 0, (_x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => ((((x + y) % 2) + ((x * y) % 3)) % 2) === 0,
  ];
  const flip = (k: number) => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fn[y]![x] && masks[k]!(x, y)) m[y]![x] = !m[y]![x]; };
  const penalty = (): number => {
    let p = 0;
    const lines: string[] = [];
    for (let y = 0; y < size; y++) lines.push(m[y]!.map(Number).join(''));
    for (let x = 0; x < size; x++) lines.push(m.map((r) => Number(r[x])).join(''));
    for (const s of lines) {
      for (const run of s.match(/0{5,}|1{5,}/g) ?? []) p += 3 + run.length - 5;
      for (const pt of ['10111010000', '00001011101']) for (let k = s.indexOf(pt); k >= 0; k = s.indexOf(pt, k + 1)) p += 40;
    }
    for (let y = 0; y < size - 1; y++) for (let x = 0; x < size - 1; x++) {
      const c = m[y]![x]; if (c === m[y]![x + 1] && c === m[y + 1]![x] && c === m[y + 1]![x + 1]) p += 3;
    }
    let dark = 0; m.forEach((r) => r.forEach((c) => { if (c) dark++; }));
    const total = size * size;
    return p + (Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1) * 10;
  };
  let best = 0, bestPen = Infinity;
  for (let k = 0; k < 8; k++) { flip(k); format(k); const p = penalty(); if (p < bestPen) { bestPen = p; best = k; } flip(k); }
  flip(best); format(best);
  return { version: v, size, modules: m };
}

/** SVG-Pfad (Einheit Modul), Reihen als h-Läufe zusammengefasst. */
export function qrSvgPath(q: QrMatrix): string {
  let p = '';
  for (let y = 0; y < q.size; y++) {
    let x = 0;
    while (x < q.size) {
      if (!q.modules[y]![x]) { x++; continue; }
      let e = x; while (e < q.size && q.modules[y]![e]) e++;
      p += `M${x} ${y}h${e - x}v1h-${e - x}z`; x = e;
    }
  }
  return p;
}
