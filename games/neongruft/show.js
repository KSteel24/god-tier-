'use strict';
// Buehne der Waechterkaempfe (ohne DOM): Ausschnitt und Groesse, eigene Farben, Auftritt und Muenzregen. Alles Funktionen der Zeit, Regeln stehen in core.js und fight.js
(root => {
  const HEARTS = 62, GAUGE = 52, RIM = 2; // Herzen beginnen unter dem Punktestand, Anzeigen unten, so viele Bildpunkte Mauer bleiben ringsum mindestens sichtbar
  // Kasten um alle begehbaren Felder aller Phasen, y ab unten
  function box(boss) {
    const b = { x0: 99, x1: 0, y0: 99, y1: 0 };
    for (const { map } of [boss, ...(boss.stages || [])]) map.forEach((row, j) => [...row].forEach((c, x) => { if (c === '#') return; const y = map.length - 1 - j; b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y); }));
    return b;
  }
  const WIDE = { golem: 54, zyklop: 52, medusa: 72, wurm: 56, pilz: 58, drache: 62, skorpion: 62 }; // so breit wird jeder im Auftritt, in Bildpunkten (show.test.js misst nach)
  // px = Geraetepixel je Bildpunkt der Kacheln, grain = je Bildpunkt des Koerpers, giant = im Auftritt; hud = Unterkante der Herzen, cy = Mitte der Arena, tell = Zeile fuer Ansagen
  function stage({ w, h, dpr, top, bottom }, b, id) {
    const cols = (b.x1 - b.x0 + 1) * 12, rows = (b.y1 - b.y0 + 1) * 12, low = h - bottom - GAUGE;
    const fit = heart => { const hud = top + HEARTS + 11 * heart, px = Math.max(1, Math.floor(Math.min(w * dpr / (cols + 2 * RIM), (low - hud) * dpr / (rows + 2 * RIM)))); return { heart, hud, px, spare: low - hud - rows * px / dpr }; };
    let s = fit(3); const more = fit(4); if (more.px === s.px && more.spare >= 48) s = more; // Platz uebrig: groessere Herzen
    const above = s.spare * 0.6, giant = Math.max(s.px + 2, Math.floor(Math.min(w * dpr * 0.84 / (WIDE[id] || 72), h * dpr * 0.36 / 52)));
    return { ...s, grain: Math.max(s.px + 1, Math.round(s.px * 1.2)), giant, cx: (b.x0 + b.x1 + 1) / 2, mid: (b.y0 + b.y1 + 1) / 2, cy: s.hud + above + rows * s.px / dpr / 2, tell: above < 40 ? top + HEARTS - 9 : s.hud + Math.min(24, (above - 32) / 2) };
  }

  // Koerperfarben: die erste, die sich von Gefahr, Figur und Funden abhebt
  const COATS = { golem: ['#d08a5c', '#c98bd0', '#7f96d8'], zyklop: ['#5b8cff', '#7f52ff', '#d04fc8'], medusa: ['#7ed04a', '#ff6fae', '#6f7dff'],
    wurm: ['#a9dcff', '#4c78b8', '#cfd6e6'], pilz: ['#ff5c7a', '#f2c9a0', '#b8486a'], drache: ['#d8401c', '#a82a3a', '#8c2f22'],
    skorpion: ['#e48200', '#a8661a', '#c98a4a'] };
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), gap = (a, b) => { const q = rgb(b); return Math.hypot(...rgb(a).map((v, i) => v - q[i])); };
  const coat = (id, risk, hero) => COATS[id].find(c => gap(c, risk) >= 120 && gap(c, hero) >= 100) || COATS[id][0];

  // Auftritt: Riese tritt ins Dunkel, bruellt seinen Namen und schrumpft an seinen Platz
  const ROAR = 0.75, SHRINK = 1.95, OPENING = 2.4, CALM = 1.6, clamp = v => Math.min(1, Math.max(0, v)), soft = v => 1 - (1 - clamp(v)) ** 3;
  const length = calm => calm ? CALM : OPENING;
  const FALLS = ['golem', 'drache']; // kommen von oben, die anderen aus dem Boden
  function intro(id, t, calm) {
    if (calm) return { size: 1, dim: 1, rise: 1, back: 9, roar: false, hit: 9, name: 1 };
    const enter = clamp(t / 0.5), k = clamp((t - SHRINK) / (OPENING - SHRINK));
    return { size: 1 - k * k * (3 - 2 * k), dim: Math.min(clamp(t / 0.2), 1 - k), rise: FALLS.includes(id) ? 1 : soft(enter), back: FALLS.includes(id) ? t * 0.55 : 9, roar: t >= ROAR && t < SHRINK, hit: t >= ROAR ? 0.86 + (t - ROAR) * 0.8 : 9, name: t < ROAR ? 0 : clamp((t - ROAR) / 0.09) * (t < SHRINK + 0.2 ? 1 : 0) };
  }

  // Muenzregen nach dem Sieg: erst eine Fontaene aus dem Waechter, dann von oben. Bildpunkte, y nach unten; null = nicht zu sehen
  const COINS = 120, SPRING = 50, END = 4, rand = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
  function coin(k, t, [x, y], w, h) {
    const up = k < SPRING, s = t - (up ? rand(k) * 0.35 : 0.5 + rand(k) * 1.3); if (s < 0 || t >= END) return null;
    const p = up ? [x + (rand(k + 99) - 0.5) * w * 0.95 * s, y - (0.75 + 0.55 * rand(k + 199)) * 620 * s + 760 * s * s] : [w * rand(k + 299), -30 + 260 * s + 420 * s * s];
    return p[1] > h + 40 ? null : [p[0], p[1], (s * 2.2 + rand(k)) % 1];
  }
  // Kamerahoehe im Level: der Figur nach, aber unter der ersten und ueber der letzten Reihe bleibt kein leeres Schwarz. roof und floor = Kanten des Spielfelds im Bild
  function follow(y, { h, cell, roof, floor }, b) {
    const low = b.y0 - 0.5 + (floor - 0.56 * h) / cell, high = b.y1 + 1.5 + (roof - 0.56 * h) / cell;
    return low > high ? (low + high) / 2 : Math.min(high, Math.max(low, y + 0.5));
  }
  const brick = (x, y) => rand(x * 7.3 + y * 31.7) < 0.32; // welche Steine im dunklen Mauerwerk zu sehen sind
  const api = { GAUGE, box, stage, follow, brick, coat, ROAR, SHRINK, OPENING, length, intro, COINS, END, coin };
  if (typeof module !== 'undefined') module.exports = api; else root.Show = api;
})(typeof window === 'undefined' ? globalThis : window);
