'use strict';
// Start-Intro (ohne DOM): Ablauf, Flugbahn, Truemmer und Schriftzug als reine Funktionen der Zeit. Gemalt wird in intro-view.js
(root => {
  const TITLE = 'LOOPBANE'; // Name des Spiels; "|" oder Leerzeichen erzwingt den Umbruch
  // Sekunden: Augen auf, Dinge erscheinen, Figur erscheint, Abflug, Schlinge zu, Zuendung, Teile sammeln sich, Schrift steht, Figur landet, Glanz, Abblende, Ende
  const AT = { eyes: 0.15, rise: 0.35, wake: 0.6, go: 1.25, close: 2.35, blast: 2.45, form: 2.8, set: 3.55, land: 3.9, gleam: 4.05, shut: 4.75, end: 5.05 };
  const CALM = { set: 1.1, end: 2.8 }; // ruhig: zwei stehende Bilder
  const clamp = v => Math.min(1, Math.max(0, v)), soft = v => 1 - (1 - clamp(v)) ** 3, rand = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
  const length = calm => calm ? CALM.end : AT.end;

  // Bahn in Kacheln um die Mitte, y nach oben: hoch, rechts, runter, links durch die eigene Spur und zur Luecke hinaus
  const PATH = [[-3.5, -5.5], [-3.5, 3.5], [3.5, 3.5], [3.5, -3.5], [-9.5, -3.5]], CROSS = [-3.5, -3.5];
  const LEGS = PATH.slice(1).map((b, i) => { const a = PATH[i], len = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]); return { from: a, d: [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])], len }; });
  LEGS.forEach((l, i) => { l.start = i ? LEGS[i - 1].start + LEGS[i - 1].len : 0; });
  const LOOP = LEGS[3].start + 7, SPEED = LOOP / (AT.close - AT.go), FULL = LEGS[3].start + LEGS[3].len; // LOOP = Kacheln, bis die Schlinge zu ist
  // geflogene Kacheln; beim Schliessen steht die Zeit kurz still
  const flown = t => t < AT.go ? 0 : Math.min(FULL + 8, (t < AT.close ? t - AT.go : AT.close - AT.go + Math.max(0, t - AT.blast)) * SPEED);
  function hero(t) {
    const s = flown(t), l = LEGS.filter(q => s >= q.start).pop(), k = Math.min(l.len, s - l.start);
    return { x: l.from[0] + l.d[0] * k, y: l.from[1] + l.d[1] * k, d: l.d, s, gone: s >= FULL };
  }
  // Abschnitte fuer Flight.stripes
  const legs = t => { const s = flown(t); return t < AT.go ? [] : LEGS.map((l, i) => ({ x: l.from[0], y: l.from[1], t: s - l.start, len: l.len, first: !i, last: false, d: l.d, prev: i ? LEGS[i - 1].d : null, next: i < 3 ? LEGS[i + 1].d : null })).filter(l => l.t > 0); };

  // Was in der Schlinge liegt, 6 mal 6 Kacheln: J Qualle, C Rad, W Irrlicht, x Stacheln, * Stern, o Muenze. Quallen treiben auf und ab, Raeder hin und her
  const MAP = ['*.J.o.', 'xx..C.', 'o...*x', '..W..x', 'C...J.', 'o.xx.*'], KIND = { J: 'jelly', C: 'cog', W: 'wisp', x: 'spike', '*': 'star', o: 'coin' };
  const LIST = MAP.flatMap((row, j) => [...row].flatMap((c, i) => KIND[c] ? [{ kind: KIND[c], x: i - 2.5, y: 2.5 - j }] : []));
  // born = Sekunden seit dem Erscheinen (von links nach rechts), wing = zweites Bild
  function things(t, calm) {
    const s = Math.min(t, AT.blast);
    return LIST.map(q => { const born = t - AT.rise - (q.x + 2.5) * 0.09, sway = calm ? 0 : Math.sin(s * 5 + q.x * 2) * 0.22; return { kind: q.kind, x: q.x + (q.kind === 'cog' ? sway : 0), y: q.y + (q.kind === 'jelly' || q.kind === 'wisp' ? sway : 0), born: calm ? 9 : born, wing: !calm && Math.floor(s * 6) % 2 === 1 }; });
  }
  const shake = t => { const hit = (a, d, p) => t >= a && t < a + d ? p * (1 - (t - a) / d) : 0; return Math.max(hit(AT.blast, 0.45, 0.8), hit(AT.set, 0.25, 0.5), hit(AT.land, 0.12, 0.2)); };
  // Sprengblock der Schlinge im Abstand r Kacheln von der Mitte: Kantenlaenge 0..1
  const block = (t, r) => { const s = t - AT.blast - r * 0.03; return s < 0 ? 0 : 1 - clamp(s / 0.3); };
  // Teil n: fliegt von der Mitte weg und sammelt sich im Schriftzug (a, b = Orte in Geraetepixeln, size = Bildmass), column 0..1 = Platz in der Schrift
  function shard(n, t, a, b, size, column) {
    const w = Math.atan2(a[1], a[0]) + (rand(n) - 0.5) * 0.9, out = soft((t - AT.blast) / 0.5) * size * (0.14 + 0.3 * rand(n + 50));
    const go = clamp((t - AT.form - column * 0.22) / (AT.set - AT.form - 0.22)), k = go * go * (3 - 2 * go), x = a[0] + Math.cos(w) * out, y = a[1] + Math.sin(w) * out;
    return { x: x + (b[0] - x) * k, y: y + (b[1] - y) * k, home: go >= 1, k };
  }
  // Teil ohne Platz in der Schrift faellt aus dem Bild, null = weg
  function scrap(n, t, a, size) { const s = t - AT.blast; if (s < 0 || s > 1.1) return null; const w = Math.atan2(a[1], a[0]) + (rand(n) - 0.5), v = size * (0.5 + rand(n + 9)); return { x: a[0] + Math.cos(w) * v * s, y: a[1] + Math.sin(w) * v * s - size * 0.25 * s + size * 1.5 * s * s }; }
  const drop = t => clamp((t - AT.land + 0.22) / 0.22) ** 2; // Figur faellt auf den Schriftzug: 0 oben, 1 gelandet

  // Schriftzug in ein bis zwei Zeilen
  function lines(s = TITLE) { const cut = s.split(/[| ]/).filter(Boolean); return cut.length > 1 || s.length < 7 ? cut : [s.slice(0, s.length >> 1), s.slice(s.length >> 1)]; }
  const missing = (s, has) => [...new Set(lines(s).join(''))].filter(c => !has(c)); // Buchstaben, die der Pixelschrift fehlen

  // Klang: Zeitpunkt und Name; intro-view.js spielt ihn mit tone und noise des Spiels
  const CUES = [[AT.eyes, 'eyes'], ...[0, 1, 2, 3].map(i => [AT.rise + i * 0.13, 'pop' + i]), ...LEGS.map((l, i) => [AT.go + l.start / SPEED, 'dash' + i]), [AT.close, 'close'], [AT.blast, 'blast'], [AT.form, 'form'], [AT.set, 'set'], [AT.land, 'land']];
  const cues = (was, now, calm) => (calm ? [[CALM.set, 'land']] : CUES).filter(([s]) => was < s && now >= s).map(c => c[1]);
  // Volles Intro nur beim ersten Start des Kalendertags. last = Tag aus dem Spielstand (alles andere als ein Datum zaehlt als nie), day = heute, beides JJJJ-MM-TT
  const day = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) ? v : '', due = (last, now) => day(last) !== now;
  const api = { TITLE, AT, CALM, CROSS, LEGS, LOOP, MAP, length, hero, legs, things, shake, day, due, block, shard, scrap, drop, lines, missing, cues, rand };
  if (typeof module !== 'undefined') module.exports = api; else root.Intro = api;
})(typeof window === 'undefined' ? globalThis : window);
