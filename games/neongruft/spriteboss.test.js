const test = require('node:test'), assert = require('node:assert');
const P = require('./spriteboss.js'), K = require('./fight.js');
const atk = { t0: 10, warn: 0.9, live: 0.6, kind: 'rock' }, S = K.strike(atk);
const state = (x = {}) => ({ attacks: [], t: 5, clock: 1, hit: 9, fall: 0, tired: false, roar: false, calm: false, ...x });

test('spriteboss: every state has its own picture, the blow falls in the very moment of the rules', () => {
  const f = x => P.pose(state(x)).frame;
  assert.ok([0, 1].includes(f()));
  assert.strictEqual(f({ attacks: [atk], t: S - 0.01 }), 2); assert.strictEqual(f({ attacks: [atk], t: S + 0.01 }), 3); assert.strictEqual(f({ attacks: [atk], t: S + 0.26 }), 4);
  assert.strictEqual(f({ hit: 0.1 }), 5); assert.strictEqual(f({ tired: true }), 6); assert.strictEqual(f({ hit: 1.4, roar: true }), 7); assert.strictEqual(f({ fall: 0.5 }), 5);
});
test('spriteboss: he breathes, crouches before the blow, lunges with it and fades when he falls', () => {
  const idle = [0, 0.4, 0.8, 1.2].map(clock => P.pose(state({ clock })).sy); assert.ok(new Set(idle).size > 1);
  assert.ok(P.pose(state({ attacks: [atk], t: S - 0.1 })).sy < 0.97); assert.ok(P.pose(state({ attacks: [atk], t: S + 0.02 })).sy > 1.05);
  assert.ok(P.pose(state({ fall: 1.5 })).alpha < 0.3); assert.strictEqual(P.pose(state()).alpha, 1);
});
test('spriteboss: with reduced motion nothing breathes or shakes', () => {
  for (const x of [{}, { tired: true }, { hit: 0.1 }, { attacks: [atk], t: S - 0.05 }]) assert.deepStrictEqual(P.pose(state({ ...x, calm: true, clock: 1 })), P.pose(state({ ...x, calm: true, clock: 2.7 })));
});
test('spriteboss: the hero picture stands, blinks, flies and lands', () => {
  assert.strictEqual(P.hero(false, 9, 1), 0); assert.strictEqual(P.hero(false, 9, 0.05), 1); assert.strictEqual(P.hero(true, 0, 1), 2);
  assert.strictEqual(P.hero(false, 0.1, 1), 3); assert.strictEqual(P.hero(false, 9, 3.15), 1, 'blinks again after 3.1 s');
});
test('spriteboss: the dash stretches along the flight and leaves afterimages, landing squashes, standing breathes', () => {
  const fly = P.move(true, 9, 0, 0), next = P.move(true, 9, 0, 3);
  assert.strictEqual(fly.frame, 2); assert.ok(fly.sy > 1.2 && fly.sx < 0.85); assert.notStrictEqual(fly.sy, next.sy, 'the flight flutters'); assert.strictEqual(fly.ghosts.length, 2); assert.ok(fly.ghosts[0].back < fly.ghosts[1].back && fly.ghosts[0].alpha > fly.ghosts[1].alpha);
  const hit = P.move(false, 0, 1, 0); assert.ok(hit.sx > 1.2 && hit.sy < 0.8 && hit.frame === 3 && !hit.ghosts.length); assert.ok(P.move(false, 0.15, 1, 0).sx < hit.sx, 'springs back');
  assert.notStrictEqual(P.move(false, 9, 0.3, 0).sy, P.move(false, 9, 0.5, 0).sy);
  const still = P.move(true, 9, 1, 3, true); assert.deepStrictEqual([still.sx, still.sy, still.ghosts.length], [1, 1, 0]);
});
