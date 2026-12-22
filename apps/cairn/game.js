// Das Spiel ohne Bild: Antippen, Hinhalten, Fallen, Setzen, Wochenwechsel, Archiv. Nutzt die Physik, kennt aber kein DOM.
import { createBody, createWorld } from './physics.js';
import { FRICTION, PHYSICS, ROCK_TOP, rng, rockVerts, sizeFor, stoneVerts } from './stones.js';
import { weekKey } from './calendar.js';
import { MAX_STONES } from './store.js';

export const MAX_PER_WEEK = 35, MAX_QUEUE = 3, FALL_Y = 25, DRAG = 140, SPAWN_DELAY = 0.7, STEP = 1 / 120, DEBOUNCE_MS = 350;
const hash32 = (n) => { let h = n >>> 0; h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); return (h ^ (h >>> 16)) >>> 0; };

/** @param {ReturnType<import('./store.js').defaults>} state */
export function createGame(state, now = Date.now(), hooks = {}) {
  const world = createWorld(PHYSICS);
  world.add(createBody({ verts: rockVerts(), x: 0, y: 0, isStatic: true, friction: FRICTION }));
  const g = { habits: state.habits.map((h) => ({ ...h })), stones: state.stones.map((s) => ({ ...s, pose: s.pose && { ...s.pose } })), queue: [], pending: null, hover: state.hover, week: weekKey(now) };
  const bodies = new Map(), lastTap = new Map();
  let acc = 0, spawnIn = 0, nextId = g.stones.reduce((m, s) => Math.max(m, s.id), 0) + 1;

  const make = (rec, x, y, angle) => { const b = createBody({ verts: stoneVerts(rec.seed, rec.size), x, y, angle, friction: FRICTION, data: rec }); world.add(b); bodies.set(rec.id, b); return b; };
  const stonesOf = (key) => g.stones.filter((s) => s.pose && s.week === key);
  const placed = () => stonesOf(g.week).length + g.queue.length;

  for (const rec of g.stones) if (rec.pose && rec.week === g.week) { const b = make(rec, rec.pose.dx, rec.pose.y, rec.pose.a); b.asleep = !rec.live; rec.live = false; }   // war ein Stein beim Speichern noch in Bewegung, fällt er weiter
  g.queue = state.queue.map((id) => g.stones.find((s) => s.id === id)).filter(Boolean);

  world.on('impact', (e) => {
    const b = e.a.isStatic ? e.b : e.b.isStatic ? e.a : (e.a.data && e.b.data ? (e.a.asleep ? e.b : e.a) : e.b), size = b.data?.size ?? 0.8;
    hooks.onImpact?.({ x: e.x, y: e.y, speed: e.speed, size, id: b.data?.id });
  });

  const api = {
    g, world, bodies,
    get pending() { return g.pending; },
    get queue() { return g.queue; },
    get week() { return g.week; },
    hoverY() { return Math.min(ROCK_TOP, api.towerTop()) - 120; },
    /** Höchster Punkt (kleinstes y) des Turms in der Simulation. */
    towerTop() { let t = ROCK_TOP; for (const b of bodies.values()) for (const p of b.wv) if (p.y < t) t = p.y; return t; },
    stonesOf, current: () => stonesOf(g.week),
    moving: () => !!g.pending || spawnIn > 0 || [...bodies.values()].some((b) => !b.asleep),

    /** Eine Gewohnheit wurde angetippt: ein neuer Stein entsteht und wartet oben. */
    tap(habitId, t = Date.now()) {
      const h = g.habits.find((x) => x.id === habitId);
      if (!h) return { ok: false, reason: 'unbekannt' };
      if (t - (lastTap.get(habitId) ?? -1e12) < DEBOUNCE_MS) return { ok: false, reason: 'zu schnell' };
      if (placed() >= MAX_PER_WEEK) return { ok: false, reason: 'voll' };
      if (g.queue.length >= MAX_QUEUE) return { ok: false, reason: 'warten' };
      if (g.stones.length >= MAX_STONES) return { ok: false, reason: 'voll' };
      lastTap.set(habitId, t);
      const n = placed(), seed = hash32(t ^ Math.imul(g.stones.length + 1, 2654435761));
      const rec = { id: nextId++, h: h.id, n: h.name, t, seed, size: +sizeFor(n, rng(seed)()).toFixed(3), week: null, pose: null };
      g.stones.push(rec); g.queue.push(rec);
      if (!g.pending && spawnIn <= 0) api.spawn();
      return { ok: true, rec };
    },
    spawn() {
      const rec = g.queue[0];
      if (!rec || g.pending) return null;
      g.pending = { rec, x: Math.max(-DRAG, Math.min(DRAG, g.hover)), y: api.hoverY() };
      hooks.onSpawn?.(rec);
      return g.pending;
    },
    moveTo(x) { if (g.pending) g.pending.x = Math.max(-DRAG, Math.min(DRAG, x)); },
    /** Der Stein wird losgelassen und fällt. */
    drop() {
      const p = g.pending;
      if (!p) return false;
      const rec = p.rec;
      rec.week = g.week;
      make(rec, p.x, p.y, (rng(rec.seed)() - 0.5) * 0.05);
      g.queue.shift(); g.hover = p.x; g.pending = null;
      spawnIn = g.queue.length ? SPAWN_DELAY : 0;
      hooks.onDrop?.(rec);
      return true;
    },
    step(dt, now2 = Date.now()) {
      acc += Math.min(dt, 0.1);
      while (acc >= STEP) { world.step(STEP); acc -= STEP; }
      for (const [id, b] of [...bodies]) {
        const rec = b.data;
        if (b.y > FALL_Y) {   // ins Wasser gefallen: Platscher, der Stein kommt oben wieder (nichts geht verloren)
          world.remove(b); bodies.delete(id);
          rec.pose = null; rec.week = null; rec.live = false; g.queue.unshift(rec);
          hooks.onSplash?.({ x: b.x, size: rec.size });
          spawnIn = Math.max(spawnIn, SPAWN_DELAY);
        } else if (b.asleep && (!rec.pose || rec.pose.dx !== b.x || rec.pose.y !== b.y)) {
          rec.pose = { dx: b.x, y: b.y, a: b.angle }; rec.week = rec.week ?? g.week; rec.live = false;
          hooks.onSettle?.(rec);
        }
      }
      if (spawnIn > 0) { spawnIn -= dt; if (spawnIn <= 0 && !g.pending) api.spawn(); }
      api.rollover(now2);
    },
    /** Neue Woche: der alte Turm bleibt stehen (nur noch Bild), ein neuer beginnt. */
    rollover(t = Date.now()) {
      const key = weekKey(t);
      if (key === g.week) return false;
      world.settle(STEP, 10);
      for (const [, b] of bodies) { b.data.pose = { dx: b.x, y: b.y, a: b.angle }; b.data.week = b.data.week ?? g.week; world.remove(b); }
      bodies.clear();
      g.week = key;
      hooks.onWeek?.(key);
      return true;
    },
    /** Für "Bewegung reduzieren": alles, was fällt, sofort zur Ruhe bringen. Der wartende Stein bleibt zum Platzieren stehen. */
    settleNow(t = Date.now()) {
      world.settle(STEP, 20);
      api.step(0.001, t);
      if (spawnIn > 0) { spawnIn = 0; if (!g.pending) api.spawn(); }
    },
    /** Alles sofort ablegen und zur Ruhe bringen (auch den wartenden Stein), etwa für Tests. */
    fastForward() {
      let guard = 0;
      while ((g.pending || g.queue.length || bodies.size) && guard++ < 10) {
        if (g.pending) api.drop();
        world.settle(STEP, 20);
        api.step(0.001);
        if (spawnIn > 0) { spawnIn = 0; api.spawn(); }
        if (!g.pending && !g.queue.length) break;
      }
    },
    /** Vergangene Wochen, neueste zuerst, nur mit gesetzten Steinen. */
    archive() {
      const by = new Map();
      for (const s of g.stones) if (s.pose && s.week && s.week !== g.week) { if (!by.has(s.week)) by.set(s.week, []); by.get(s.week).push(s); }
      return [...by.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(([key, stones]) => ({ key, stones: stones.sort((x, y) => x.t - y.t) }));
    },
    /** Zählung je Gewohnheit für eine Woche, in der Reihenfolge der aktuellen Gewohnheiten, danach frühere. */
    counts(key = g.week) {
      const m = new Map();
      for (const s of stonesOf(key)) { const e = m.get(s.h) ?? { id: s.h, name: s.n, count: 0 }; e.count++; e.name = s.n; m.set(s.h, e); }
      const order = g.habits.map((h) => h.id);
      return [...m.values()].sort((a, b) => { const ia = order.indexOf(a.id), ib = order.indexOf(b.id); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.id - b.id; });
    },
    renameHabits(list) { g.habits = list.map((h) => ({ ...h })); },
    clear() { for (const [, b] of bodies) world.remove(b); bodies.clear(); g.stones.length = 0; g.queue.length = 0; g.pending = null; spawnIn = 0; },
    toSave(sound = true) {
      for (const [, b] of bodies) { b.data.pose = { dx: b.x, y: b.y, a: b.angle }; b.data.week = b.data.week ?? g.week; b.data.live = !b.asleep; }
      return { habits: g.habits.map((h) => ({ ...h })), stones: g.stones.map((s) => ({ ...s, pose: s.pose && { ...s.pose } })), queue: g.queue.map((s) => s.id), hover: g.hover, sound };
    },
  };
  if (g.queue.length && !g.pending) api.spawn();
  return api;
}
