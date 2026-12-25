'use strict';
// Kurven fuer Spielgefuehl (ohne DOM): alles beginnt kraeftig und endet genau in Ruhe. Zeiten in Sekunden
(function (root) {
  const SCALE = [0, 2, 4, 7, 9], WIPE = 0.34;
  const HOLD = { shield: 0.05, blast: 0.07, death: 0.09 }; // Standbild im Augenblick des Treffers
  const clamp = v => Math.min(1, Math.max(0, v));
  // Punktemelodie: fuenftoenig aufwaerts mit der Serie, nach drei Oktaven bleibt sie oben
  const note = n => { const i = Math.min(Math.max(1, n), 15) - 1; return 294 * 2 ** ((SCALE[i % 5] + 12 * Math.floor(i / 5)) / 12); };
  // Kantenlaenge (0 bis 1) der schwarzen Bloecke beim Aufblenden, d = Abstand zur Figur in Kacheln
  const wipe = (t, d) => t <= 0 ? 1 : 1 - clamp((t - Math.min(d, 20) * 0.011) / 0.12);
  const kick = t => { const f = 1 - clamp(t / 0.12); return f * f; };
  const pop = t => 1 + 0.7 * kick(t / 1.6);
  const count = (t, total) => Math.round(total * (1 - (1 - clamp(t / 0.6)) ** 3));
  // Punkte-Einblendung: Schriftgroesse in Bildpunkten und Platz neben der Flugbahn. d = Flugrichtung oder null (Kreis), wide = Breite in Kacheln
  const NOTE = { small: 0.7, big: 1 };
  function aside([x, y], d, [hx, hy], wide) {
    if (d) return d[0] ? [x, y + 1] : [x + 0.7 + wide / 2, y];
    return Math.abs(x - hx) < wide / 2 + 0.5 && Math.abs(y - hy) < 1.3 ? [x, hy + (y < hy ? -1.4 : 1.4)] : [x, y];
  }
  // Groesse, die eine Schrift der Breite w in room bekommt: ganze Geraetepixel, nie darueber hinaus
  const fit = (want, w, room, dpr) => Math.min(want, Math.floor(room / w * dpr) / dpr);
  // Wegpunkte zwischen zwei quadratischen Feldern (half = halbe Kante): nur im sichtbaren Stueck, mindestens einer. Liefert [x, y, Kante]
  function trail([a, b], [c, d], half) {
    const far = Math.max(Math.abs(c - a), Math.abs(d - b)), gap = far - 2 * half; if (gap <= 0) return [];
    const len = Math.hypot(c - a, d - b) * gap / far, n = Math.max(1, Math.floor(len / 11)), size = Math.max(1, Math.min(4, Math.floor(gap - 1)));
    return Array.from({ length: n }, (_, i) => { const k = (half + gap * (i + 0.5) / n) / far; return [a + (c - a) * k, b + (d - b) * k, size]; });
  }
  const api = { fit, trail, NOTE, aside, WIPE, HOLD, note, wipe, kick, pop, count };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Juice = api;
})(this);
