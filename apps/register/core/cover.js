export const PATTERNS = ['waves', 'grid', 'dots', 'stripes', 'blocks', 'rings'];
const PALETTE = [
  ['#2F5D50', '#9BE3B0'], ['#1C1C1C', '#FF8A5B'], ['#FF8A5B', '#FFD93D'], ['#1F5FBF', '#7FC8F8'],
  ['#F2B632', '#121A20'], ['#E8423A', '#FFD6D0'], ['#0F766E', '#99F6E4'], ['#7C3AED', '#DDD6FE'],
  ['#BE185D', '#FBCFE8'], ['#334155', '#FDE68A']
];

function lum(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
    .map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; })
    .reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
}
export function contrast(a, b) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
function fnv1a(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
export function coverFor(domain) {
  const d = String(domain).toLowerCase();
  const h = fnv1a(d);
  const [bg, fg] = PALETTE[h % PALETTE.length];
  const lc = contrast('#FFFFFF', bg) >= contrast('#111111', bg) ? '#FFFFFF' : '#111111';
  const initial = (d.replace(/[^a-z0-9äöüß]/gi, '')[0] || '?').toUpperCase();
  return { bg, fg, lc, pattern: PATTERNS[(h >>> 8) % PATTERNS.length], initial };
}
