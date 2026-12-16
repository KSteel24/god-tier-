// Gaben der Götter und Herz-Drops. Zufall nur über das übergebene rng.
import { MAX_HP } from './collide.js';

const gift = (id, name, god, apply, extra = {}) => ({ id, name, god, apply, ...extra });

export const GIFTS = [
  gift('hephaistos-hammer', 'Hammer des Hephaistos', 'Hephaistos', (s) => ({ ...s, damage: s.damage + 1 })),
  gift('eos-morgenroete', 'Morgenröte der Eos', 'Eos', (s) => ({ ...s, rate: Math.round((s.rate + 0.8) * 100) / 100 })),
  gift('hermes-fluegelschuhe', 'Flügelschuhe des Hermes', 'Hermes', (s) => ({ ...s, speed: s.speed + 12 })),
  gift('apollons-bogen', 'Bogen des Apollon', 'Apollon', (s) => ({ ...s, range: s.range + 1 })),
  gift('demeters-aehre', 'Ähre der Demeter', 'Demeter', (s) => ({ ...s }), { heart: true }),
  gift('zeus-doppelblitz', 'Doppelblitz des Zeus', 'Zeus', (s) => ({ ...s, shots: 2 })),
  gift('ares-rueckschlag', 'Rückschlag des Ares', 'Ares', (s) => ({ ...s, rear: true })),
  gift('athenes-schild', 'Schild der Athene', 'Athene', (s) => ({ ...s, invulnTime: Math.round((s.invulnTime + 0.5) * 100) / 100 })),
];

export function pickGift(rng, owned) {
  const free = GIFTS.filter((g) => !owned.includes(g.id));
  return free.length ? free[Math.floor(rng() * free.length)] : undefined;
}

export function applyGift(player, g) {
  player.stats = g.apply(player.stats);
  if (g.heart) { player.maxHp = Math.min(MAX_HP, player.maxHp + 2); player.hp = player.maxHp; }
}

export function rollDrop(rng) {
  const r = rng();
  return r < 0.12 ? 'half' : r < 0.2 ? 'full' : 'none';
}
