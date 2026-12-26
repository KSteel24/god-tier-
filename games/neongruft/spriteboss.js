'use strict';
// Waechter aus Bildbogen (ohne DOM): welches der 8 Bilder gilt und wie es atmet, duckt, vorschnellt. Zeit und Pose kommen wie bei titans.js allein aus den Angriffen.
// Bilder: 0 und 1 ruhig, 2 ausholen, 3 Schlag, 4 nachschwingen, 5 getroffen, 6 erschoepft, 7 bruellen
(function (root) {
  const K = typeof require === 'function' ? require('./fight.js') : root.Fight, M = typeof require === 'function' ? require('./titans.js') : root.Titans;
  const HIT = 0.22; // so lange steht das Schlagbild, dann schwingt er nach
  // dx in Bildpunkten des Koerpers, sx und sy strecken um den Fusspunkt
  function pose(s) {
    const t = s.calm ? 0 : s.clock, A = s.fall || s.tired ? M.act([], 0) : M.act(s.attacks, s.t), shake = k => s.calm ? 0 : (Math.floor(t * 30) & 1 ? k : -k);
    let frame = Math.floor(t * 2) % 2, sx = 1, sy = 1 + (s.calm ? 0 : 0.025 * Math.sin(t * 4)), dx = 0, alpha = 1;
    if (A.step === 'windup') { const k = Math.min(1, A.p * 1.6); frame = 2; sx = 1 + 0.05 * k; sy = 1 - 0.07 * k; if (A.p > 0.6) dx = shake(1); }
    if (A.step === 'strike') { const k = Math.max(0, 1 - A.q / HIT); frame = A.q < HIT ? 3 : 4; sx = 1 - 0.06 * k; sy = 1 + 0.12 * k; }
    if (s.hit < 0.5) { frame = 5; dx = s.calm ? 0 : Math.sin(s.hit * 60) * (0.5 - s.hit) * 8; }
    if (s.roar && s.hit > 0.85 && s.hit < 1.9) { frame = 7; sy = 1.05; dx = shake(1); }
    if (s.tired) { frame = 6; sy = 1 + (s.calm ? 0 : 0.02 * Math.sin(t * 2)); }
    if (s.fall) { const k = Math.min(1, s.fall / 1.6); frame = 5; sx = 1 + 0.15 * k; sy = 1 - 0.4 * k; alpha = 1 - k * k; dx = shake(2); }
    return { frame, sx, sy, dx, alpha };
  }
  // Spielfigur: 0 steht, 1 blinzelt, 2 fliegt, 3 landet
  const hero = (flying, landed, clock) => flying ? 2 : landed < 0.2 ? 3 : clock % 3.1 < 0.13 ? 1 : 0;
  // Bewegung der Spielfigur: sx quer, sy laengs der Flugrichtung; ghosts = Nachbilder dahinter (back in Kacheln). tick = Flugschritt fuer das Flattern
  function move(flying, landed, clock, tick, calm) {
    const frame = hero(flying, landed, clock), still = { frame, sx: 1, sy: 1, ghosts: [] };
    if (calm) return still;
    if (flying) { const k = Math.floor(tick / 3) & 1; return { frame, sx: k ? 0.8 : 0.74, sy: k ? 1.26 : 1.36, ghosts: [{ back: 0.5, alpha: 0.4 }, { back: 1, alpha: 0.18 }] }; }
    if (landed < 0.2) { const k = 1 - landed / 0.2; return { ...still, sx: 1 + 0.35 * k, sy: 1 - 0.32 * k }; }
    return { ...still, sy: Math.floor(clock * 2.6) & 1 ? 1 : 0.94 };
  }
  const api = { pose, hero, move, HIT };
  if (typeof module !== 'undefined') module.exports = api; else root.SpriteBoss = api;
})(typeof window === 'undefined' ? this : window);
