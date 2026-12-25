'use strict';
// Flug der Figuren: Pose und Streifenstrahl. Reine Darstellung ohne DOM, Regeln stehen in core.js.
(function (root) {
  const BACK = { up: 'down', down: 'up', left: 'right', right: 'left' };

  // Welche Pose gerade gilt; null = Stand. Mit dir zeigt sie in Flugrichtung, sonst steht sie an der Wand
  // fly = { t: Kacheln seit Abflug, dir, flight: Kacheln bis zum Umkehren oder Ziel }, nose = Richtung der Wand, in der die Spitze noch steckt
  function pose(id, fly, landed, nose, calm) {
    if (fly) return { name: id + (calm || Math.floor(fly.t / 3) & 1 ? '.dash0' : '.dash1'), dir: fly.t > fly.flight ? BACK[fly.dir] : fly.dir };
    if (nose && landed < 0.045) return { name: id + '.dash0', dir: nose };
    return landed < 0.2 ? { name: id + '.land' } : null;
  }
  // Der Strahl ist fuer alle gleich: breiter Mittelstreifen, zwei duenne daneben, heller Kern nur wo das Spiel ihn malt.
  // [Kante quer zur Bahn, Breite, Laenge in Kacheln, Kern]; quer und Breite in Bildpunkten, 12 je Kachel, quer nach rechts oder unten
  const LINES = [[-4, 1, 3.4], [3, 1, 3.4], [-2, 4, 5.4], [-1, 2, 4.8, true]], GONE = 5.4;
  // t = Kacheln seit Abflug auf diesem geraden Stueck. first/last = beginnt/endet an einer Wand, prev/next = Richtung vor/nach einem Knick
  const across = ([dx], [nx, ny]) => dx ? -ny : nx; // andere Richtung quer zur eigenen, wie auf dem Schirm
  function stripes(leg, calm) {
    const { t, len, first, last, d, prev, next } = leg, out = [];
    for (const [at, wide, full, core = false] of LINES) {
      const mid = at + wide / 2, long = calm ? 3.4 : full;
      // Gehrung: aussen laenger, innen kuerzer, damit die Streifen in der Ecke aufeinandertreffen
      const start = prev ? (-across(d, prev) * mid - wide / 2) / 12 : first ? -0.42 : 0, stop = next ? len + (-across(d, next) * mid + wide / 2) / 12 : last ? len - 0.42 : len;
      const from = Math.max(start, t - long), to = Math.min(stop, t - 0.58);
      if (to > from) out.push({ at, wide, from, to, core });
    }
    return out;
  }
  // Querbalken auf den Kachelmitten, solange die duennen Streifen dort liegen; Knicke bleiben frei
  function ticks(leg, calm) {
    const out = [], line = calm ? null : stripes(leg, false).find(q => q.at === -4); if (!line) return out;
    for (let k = Math.max(1, Math.ceil(line.from)); k < Math.min(line.to, leg.len); k++) if (k > line.from) out.push(k);
    return out;
  }
  const api = { GONE, pose, stripes, ticks };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Flight = api;
})(this);
