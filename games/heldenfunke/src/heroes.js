// Heldenpakete: Registry und Validator. Neue Helden sind nur neue Pakete.
import herkules from './packs/herkules.js';

export const ENEMY_KINDS = ['runner', 'shooter', 'hopper', 'fly'];
export const PATTERN_IDS = ['ring', 'charge', 'shield', 'split', 'swarm'];
const SPRITE_CHARS = /^[.owygrtlpkadsbc]+$/;
const PACKS = { herkules };
export const HERO_IDS = Object.keys(PACKS);

const str = (v) => typeof v === 'string' && v.length > 0;
const num = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;

function spriteErrors(rows, where) {
  if (!Array.isArray(rows) || rows.length === 0) return [`${where}: sprite fehlt`];
  if (!rows.every((r) => typeof r === 'string' && SPRITE_CHARS.test(r))) return [`${where}: sprite enthält unbekannte Zeichen`];
  return new Set(rows.map((r) => r.length)).size === 1 ? [] : [`${where}: sprite-Zeilen sind ungleich lang`];
}

function laborErrors(l, i) {
  const w = `labors[${i}]`;
  if (!l || typeof l !== 'object') return [`${w}: kein Objekt`];
  const e = [];
  if (!str(l.id)) e.push(`${w}: id fehlt`);
  if (!str(l.name)) e.push(`${w}: name fehlt`);
  if (!l.skin || !/^#[0-9a-f]{6}$/i.test(l.skin.hue)) e.push(`${w}: skin.hue fehlt oder ist keine Hex-Farbe`);
  if (!Array.isArray(l.mix) || l.mix.length === 0) e.push(`${w}: mix fehlt`);
  else for (const k of l.mix) if (!ENEMY_KINDS.includes(k)) e.push(`${w}: unbekannter Gegnertyp ${k}`);
  if (!Array.isArray(l.text) || l.text.length !== 2 || !l.text.every(str)) e.push(`${w}: text braucht genau zwei Zeilen`);
  if (!l.boss || typeof l.boss !== 'object') return [...e, `${w}: boss fehlt`];
  if (!str(l.boss.name)) e.push(`${w}: boss.name fehlt`);
  if (!num(l.boss.hp)) e.push(`${w}: boss.hp muss positiv sein`);
  const pats = l.boss.patterns;
  if (!Array.isArray(pats) || pats.length < 1 || pats.length > 3) e.push(`${w}: boss braucht 1 bis 3 Muster`);
  else for (const p of pats) if (!PATTERN_IDS.includes(p)) e.push(`${w}: unbekanntes Muster ${p}`);
  return [...e, ...spriteErrors(l.boss.sprite, `${w}.boss`)];
}

export function validatePack(pack) {
  if (!pack || typeof pack !== 'object') return ['pack ist kein Objekt'];
  const e = [];
  if (!str(pack.id)) e.push('id fehlt');
  if (!str(pack.name)) e.push('name fehlt');
  if (!str(pack.intro)) e.push('intro fehlt');
  const s = pack.stats || {};
  if (!Number.isInteger(s.hearts) || s.hearts < 1 || s.hearts > 6) e.push('stats.hearts muss 1 bis 6 sein');
  for (const k of ['speed', 'damage', 'rate', 'range']) if (!num(s[k])) e.push(`stats.${k} muss positiv sein`);
  e.push(...spriteErrors(pack.sprite, 'pack'));
  if (!Array.isArray(pack.labors) || pack.labors.length === 0) e.push('labors fehlt oder ist leer');
  else pack.labors.forEach((l, i) => e.push(...laborErrors(l, i)));
  return e;
}

export function getHero(id) {
  if (!Object.hasOwn(PACKS, id)) throw new Error(`Unbekannter Held: ${id}`);
  return PACKS[id];
}
