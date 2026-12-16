import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lazy } from './_h.js';

const { generateFloor } = await lazy('../src/floor.js', ['generateFloor']);
const D = { N: [0, -1, 'S'], S: [0, 1, 'N'], W: [-1, 0, 'E'], E: [1, 0, 'W'] };
const at = (f, x, y) => f.rooms.find((r) => r.x === x && r.y === y);

test('Raumzahl liegt zwischen 8 und 10', () => {
  for (let s = 0; s < 50; s++) { const n = generateFloor(s).rooms.length; assert.ok(n >= 8 && n <= 10, `n=${n}`); }
});

test('genau ein start, ein treasure, ein boss', () => {
  for (let s = 0; s < 100; s++) {
    const t = generateFloor(s).rooms.map((r) => r.type);
    for (const k of ['start', 'treasure', 'boss']) assert.equal(t.filter((x) => x === k).length, 1, `${k} bei ${s}`);
    assert.ok(t.every((x) => ['start', 'normal', 'treasure', 'boss'].includes(x)));
  }
});

test('treasure und boss haben genau eine Tür', () => {
  for (let s = 0; s < 100; s++) for (const r of generateFloor(s).rooms)
    if (r.type === 'treasure' || r.type === 'boss') assert.equal(r.doors.length, 1);
});

test('boss hat den größten Abstand zum Start unter den Sackgassen', () => {
  for (let s = 0; s < 100; s++) {
    const f = generateFloor(s);
    const dead = f.rooms.filter((r) => r.doors.length === 1 && r.type !== 'start');
    const boss = f.rooms.find((r) => r.type === 'boss');
    assert.equal(boss.depth, Math.max(...dead.map((r) => r.depth)));
  }
});

test('Türen gibt es nur zu benachbarten Räumen und sind symmetrisch', () => {
  for (let s = 0; s < 100; s++) {
    const f = generateFloor(s);
    for (const r of f.rooms) for (const d of r.doors) {
      const [dx, dy, back] = D[d];
      const n = at(f, r.x + dx, r.y + dy);
      assert.ok(n, `Nachbar fehlt bei ${s}`);
      assert.ok(n.doors.includes(back), `Gegentür fehlt bei ${s}`);
    }
  }
});

test('alle Räume sind vom Start erreichbar und depth ist der Abstand', () => {
  for (let s = 0; s < 100; s++) {
    const f = generateFloor(s);
    const dist = new Map([[f.start, 0]]), q = [f.start];
    while (q.length) {
      const r = f.rooms[q.shift()];
      for (const d of r.doors) {
        const [dx, dy] = D[d];
        const ni = f.rooms.indexOf(at(f, r.x + dx, r.y + dy));
        if (!dist.has(ni)) { dist.set(ni, dist.get(f.rooms.indexOf(r)) + 1); q.push(ni); }
      }
    }
    assert.equal(dist.size, f.rooms.length);
    f.rooms.forEach((r, i) => assert.equal(r.depth, dist.get(i)));
    assert.equal(f.rooms[f.start].type, 'start');
  }
});

test('gleicher Seed ergibt gleiches Stockwerk (tiefer Vergleich)', () => {
  assert.deepEqual(generateFloor(7), generateFloor(7));
  assert.notDeepEqual(generateFloor(7), generateFloor(8));
});

test('Seed 0, 1 und negative Seeds liefern gültige Stockwerke', () => {
  for (const s of [0, 1, -1, -99999]) assert.ok(generateFloor(s).rooms.length >= 8);
});
