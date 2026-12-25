'use strict';
// Eigener Flug jeder Figur: Pose, Spur und lose Teilchen. Reine Darstellung ohne DOM, Regeln stehen in core.js.
(function (root) {
  // bit = Teilchen, step = Kacheln je Teilchen (0: nur beim Aufprall), burst = Anzahl beim Aufprall
  // bit null: keine Teilchen, nur die Spur
  // cuts = Windschnitte [quer in Bildpunkten, Abstand zur Figur, Laenge in Kacheln, Breite]
  const KIND = {
    shade: { bit: null, step: 0, burst: 0, cuts: [], trail: 'beam' },
    astronaut: { bit: null, step: 0, burst: 0, cuts: [], trail: 'ray' },
    kunoichi: { bit: null, step: 0, burst: 0, cuts: [], trail: 'ray' },
    raijin: { bit: null, step: 0, burst: 0, cuts: [], trail: 'ray' },
    jackal: { bit: null, step: 0, burst: 0, cuts: [], trail: 'ray' },
    mecha: { bit: null, step: 0, burst: 0, cuts: [], trail: 'ray' },
    shinigami: { bit: null, step: 0, burst: 0, cuts: [], trail: 'ray' },
    vampire: { bit: null, step: 0, burst: 0, cuts: [], trail: 'ray' },
    orochi: { bit: null, step: 0, burst: 0, cuts: [], trail: 'ray' },
    tengu: { bit: 'feather', step: 2.5, burst: 3, cuts: [[-4, 0.5, 2.6], [0, 0, 4.6, 2], [4, 0.9, 3]] },
    frostwing: { bit: 'shard', step: 0.45, burst: 9, cuts: [], trail: 'comet' },
    plague: { bit: 'cloud', step: 0.36, burst: 4, cuts: [], trail: 'none' },
    cthulhu: { bit: 'bubble', step: 1.3, burst: 5, cuts: [], trail: 'wake' },
    anubis: { bit: 'sand', step: 0, burst: 10, cuts: [], trail: 'sand' },
  };
  // drag, lift = Bremse und Auftrieb, room = halbe Groesse in Kacheln, side/lag/push = Versatz und Schwung beim Loesen
  const BITS = {
    feather: { drag: 3, lift: -0.7, life: 0.65, room: [0.17, 0.13], side: 0.3, lag: 0.4, push: 2.2, at: 0.1, wide: 0.35, scale: 0.5, alpha: 1 },
    cloud: { drag: 4, lift: 0.3, life: 0.4, room: [0.36, 0.25], side: 0.08, lag: 0.2, push: 0.8, at: 0.2, wide: 0.12, scale: 0.75, alpha: 0.55 },
    bubble: { drag: 3, lift: 1.5, life: 0.6, room: [0.17, 0.13], side: 0.3, lag: 0.4, push: 2.2, at: 0.3, wide: 0.35, scale: 0.5, alpha: 1 },
    shard: { drag: 2.5, lift: -3, life: 0.4, room: [0.17, 0.17], side: 0.24, lag: 0.7, push: 2.5, at: 0.3, wide: 0.35, scale: 0.5, alpha: 1 },
    sand: { drag: 2, lift: -4, life: 0.35, room: [0.17, 0.13], side: 0.3, lag: 0.4, push: 2.2, at: 0.3, wide: 0.35, scale: 0.5, alpha: 1 },
  };
  const LOOK = { // '#' Figurenfarbe, '+' Schatten, '*' Weiss
    feather: [['..####..', '.#######', '#######.', '.++++...'], ['.##....', '#####..', '######.', '.######', '..++###', '....++.']],
    puff: ['..##..', '.#+++.', '++++++', '++++++', '.++++.'],
    cloud: [['...##.......', '.##++.##....', '#++++#++##..', '+++++++++++.', '++++#+++++++', '.++++++#++++', '+++++++++++.', '.+++..++++..'],
      ['....###.....', '..##+++##...', '.#+++++++#..', '++++++++++#.', '+++#++++++++', '.+++++++#++.', '..+++.++++..']],
    wisp: ['..##....', '.++++.+.', '++.+++++', '.++++.+.', '...+....'],
    bubble: [['..##..', '.#..#.', '#.#..#', '#....+', '.#..+.', '..++..'], ['.##.', '#..#', '#..+', '.++.']],
    pop: ['#...#', '.....', '..#..', '.....', '#...#'],
    shard: [['...*', '.*#.', '*##.', '##+.', '#+..'], ['.*.', '*#+', '.+.']],
    sand: [['.#+', '###', '++.'], ['##', '#+']],
  };
  const BACK = { up: 'down', down: 'up', left: 'right', right: 'left' };

  const look = b => b.bit === 'feather' ? LOOK.feather[Math.floor(b.life * 7 + b.n) & 1]
    : b.bit === 'cloud' ? b.age < 0.012 ? LOOK.puff : b.life > 0.12 ? LOOK.cloud[b.n & 1] : LOOK.wisp
    : b.bit === 'bubble' && b.life < 0.07 ? LOOK.pop : LOOK[b.bit][b.n % 3 ? 1 : 0];
  const make = (bit, n, x, y, vx, vy) => ({ bit, n, x, y, vx, vy, age: 0, life: BITS[bit].life + n % 3 * 0.1 });

  // Welche Pose gerade gilt; null = Stand. Mit dir zeigt sie in Flugrichtung, sonst steht sie an der Wand
  // fly = { t: Kacheln seit Abflug, dir, flight: Kacheln bis zum Umkehren oder Ziel }, nose = Richtung der Wand, in der die Spitze noch steckt
  function pose(id, fly, landed, nose, calm) {
    if (fly) return { name: id + (calm || Math.floor(fly.t / 3) & 1 ? '.dash0' : '.dash1'), dir: fly.t > fly.flight ? BACK[fly.dir] : fly.dir };
    if (nose && landed < 0.045) return { name: id + '.dash0', dir: nose };
    return landed < 0.2 ? { name: id + '.land' } : null;
  }
  const trail = (id, calm) => calm && KIND[id].bit ? 'wind' : KIND[id].trail || 'wind'; // Strahlen und Schweife flackern nicht und bleiben auch bei ruhiger Bewegung
  // Shades Neonstrahl: [Breite in Bildpunkten, Laenge in Kacheln, Farbe] von aussen nach innen, deckend und ohne Verlauf
  const GLOW = [[10, 3.4, '#1f0c40'], [8, 4, '#46208a'], [6, 4.6, '#8a3fe0'], [4, 5, '#c65cff'], [2, 5.4, '#f7e8ff']];
  // t = Kacheln seit Abflug, len = Flugstrecke. Nach der Landung laeuft das Ende in die Figur ein, nach 5 Kacheln ist er weg
  function beam(t, len) {
    const to = Math.min(t, len) - 0.4;
    return GLOW.map(([wide, long, color]) => ({ wide, color, from: Math.max(0, t - long), to })).filter(b => b.to > b.from);
  }
  // Schweife am Ort: fuer jeden zwoelftel Kachelschritt k die Streifen quer zur Flugbahn als [Kante, Breite, Ton] in Bildpunkten,
  // Ton 0 = Schatten, 1 = Figurenfarbe, 2 = weiss. old = 0 an der Figur bis 1 am Ende
  const REACH = 5.2, bar = (at, wide, tone) => [at - wide / 2, wide, tone];
  const RAY = {
    astronaut(k, old) { // zwei Duesenstrahlen
      const w = old < 0.4 ? 3 : old < 0.75 ? 2 : 1;
      return [-3, 3].flatMap(c => [bar(c, w + 1, 0), bar(c, w, old < 0.75 ? 1 : 0), ...(old < 0.55 ? [bar(c, 1, 2)] : [])]);
    },
    kunoichi(k, old) { // wehendes Schalband mit Klingenglanz
      const c = Math.round(Math.sin(k * 0.24) * 3), w = old < 0.6 ? 4 : 2;
      return [[c - w / 2, w + 1, 0], bar(c, w, 1), ...(old < 0.6 ? [bar(c, 1, 2)] : [])];
    },
    raijin(k, old) { // gezackter Blitz
      const p = k % 12, c = Math.round(p < 8 ? p * 0.75 - 3 : 3 - (p - 8) * 1.5), w = old < 0.5 ? 3 : 2;
      return [bar(c, w + 3, 0), bar(c, w, 1), ...(old < 0.75 ? [bar(c, 1, 2)] : [])];
    },
    jackal(k, old) { // Pfeilspitzen in Flugrichtung
      const h = Math.round(4 * (1 - old * 0.6)), out = [];
      for (let y = -h; y <= h; y++) { const p = (k + Math.abs(y)) % 9; if (p < 5) out.push([y - 0.5, 1, p < 2 || old > 0.75 ? 0 : p === 4 && old < 0.6 ? 2 : 1]); }
      return out;
    },
    mecha(k, old) { // Laser in Bloecken zwischen zwei Schienen
      const rail = k % 4 < 2 ? [bar(-4.5, 1, 0), bar(4.5, 1, 0)] : [], w = old < 0.5 ? 6 : old < 0.8 ? 4 : 2;
      return k % 10 < 2 ? rail : [...rail, bar(0, w, 1), ...(old < 0.8 ? [bar(0, w / 2 - 1, 2)] : [])];
    },
    shinigami(k, old) { // Sensenhieb: breite Klinge, laeuft geschwungen spitz aus
      const top = Math.round(-5 + 9 * old * old), w = Math.max(1, Math.round(8 * (1 - old)));
      return [[top, w, 1], ...(w > 3 ? [[top + w - 2, 2, 0]] : []), ...(old < 0.85 ? [[top, 1, 2]] : [])];
    },
    vampire(k, old) { // Fledermausschwingen: nach hinten gezogene Spitzen
      const p = k % 13 / 12, h = Math.max(1, Math.round((1.5 + 4.5 * (1 - p) ** 2) * (1 - old * 0.5)));
      return [bar(0, 2 * h, 1), ...(h > 2 ? [bar(0, 2 * h - 2, 0)] : []), bar(0, old < 0.7 ? 3 : 1, 1), ...(old < 0.6 ? [bar(0, 1, 2)] : [])];
    },
    orochi(k, old) { // zwei verschlungene Schlangenhaelse
      const c = Math.round(Math.sin(k * 0.27) * 3), w = old < 0.55 ? 3 : 2, front = Math.cos(k * 0.135) > 0 ? 1 : -1;
      return [bar(-front * c, w, 0), bar(front * c, w + 1, 0), bar(front * c, w, 1), ...(k % 5 === 0 && old < 0.55 ? [bar(front * c, 1, 2)] : [])];
    },
  };
  // Alle sichtbaren Schritte eines Flugs: [k, Streifen]
  function ray(id, t, len) {
    const out = [], head = Math.min(t, len) - 0.4;
    for (let k = Math.ceil(Math.max(0, t - REACH) * 12); k / 12 < head; k++) out.push([k, RAY[id](k, (t - k / 12) / REACH)]);
    return out;
  }
  // Teilchen, die seit dem letzten Aufruf abgefallen sind, genau dort, wo es geschah. start = Kachel des Abflugs, d = Richtung
  function shed(id, fly, [x, y], [dx, dy], calm) {
    const { bit, step } = KIND[id], b = BITS[bit], out = [], t = Math.min(fly.t, fly.flight);
    if (calm || !step) return out;
    for (let n = (fly.shed || 0) + 1; n * step - 1 <= t; n++) {
      const side = n & 1 ? 1 : -1, at = Math.max(0, n * step - 1) - b.lag; fly.shed = n;
      out.push(make(bit, n, x + 0.5 + dx * at + dy * side * b.side, y + 0.5 + dy * at + dx * side * b.side, dx * b.push + dy * side * 0.35, dy * b.push + dx * side * 0.35));
    }
    return out;
  }
  // Aufprall: entlang der Wand auseinander. x, y = Kachelmitte
  function burst(id, [x, y], [dx, dy], calm) {
    const { bit, burst: count } = KIND[id], b = BITS[bit];
    return Array.from({ length: calm ? 0 : count }, (_, i) => {
      const w = count > 3 ? i / (count - 1) * 2 - 1 : [-1, 1, 0.3][i], back = bit === 'cloud' ? 1.5 : 1.6 + i % 3;
      return make(bit, i, x + dx * b.at + dy * w * b.wide, y + dy * b.at + dx * w * b.wide, -dx * back + dy * w * 2.6, -dy * back + dx * w * 2.6);
    });
  }
  // Bewegen, an Waenden anhalten, Verblasstes entfernen
  function drift(list, dt, solid) {
    for (const b of list) {
      const q = BITS[b.bit], nx = b.x + b.vx * dt, ny = b.y + b.vy * dt;
      if (solid(Math.floor(nx + Math.sign(b.vx) * q.room[0]), Math.floor(b.y))) b.vx = 0; else b.x = nx;
      if (solid(Math.floor(b.x), Math.floor(ny + Math.sign(b.vy) * q.room[1]))) b.vy = 0; else b.y = ny;
      b.vx *= 1 - q.drag * dt; b.vy += (q.lift - b.vy) * q.drag * dt; b.age += dt; b.life -= dt;
    }
    return list.filter(b => b.life > 0);
  }
  const api = { KIND, BITS, look, pose, trail, shed, burst, drift, beam, ray };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Flight = api;
})(this);
