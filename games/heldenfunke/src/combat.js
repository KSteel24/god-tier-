// Treffer und Schaden: Funken gegen Gegner und Spieler, Berührung, Spielerschaden.
import { PLAYER_R } from './collide.js';

// Gibt false zurück, solange der Spieler unverwundbar ist.
export function hurtPlayer(state, halfHearts) {
  const p = state.player;
  if (p.invuln > 0) return false;
  p.hp = Math.max(0, p.hp - halfHearts);
  p.invuln = p.stats.invulnTime;
  return true;
}

export function resolveCombat(state) {
  const p = state.player;
  const alive = [];
  state.shots = state.shots.filter((s) => {
    if (s.from === 'enemy') {
      if (Math.hypot(s.x - p.x, s.y - p.y) >= PLAYER_R + 2) return true;
      hurtPlayer(state, s.dmg);
      return false;
    }
    const e = state.enemies.find((n) => n.hp > 0 && Math.hypot(s.x - n.x, s.y - n.y) < n.r + 2);
    if (!e) return true;
    if (!e.armored) e.hp -= s.dmg;
    return false;
  });
  for (const e of state.enemies) {
    if (e.hp <= 0) { state.score += e.score ?? 10; continue; }
    alive.push(e);
    if (Math.hypot(e.x - p.x, e.y - p.y) < e.r + PLAYER_R) hurtPlayer(state, 1);
  }
  state.enemies = alive;
}
