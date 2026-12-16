import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lazy } from './_h.js';

const M = await lazy('../src/menu.js', ['heroList']);
const save = (unlocked) => ({ highscore: 0, bestLabor: 0, muted: false, unlocked, cleared: [] });

test('heroList: Herkules ist frei und zeigt seinen Namen', () => {
  assert.deepEqual(M.heroList(save(['herkules']), [])[0], { id: 'herkules', name: 'Herkules', locked: false });
});

test('heroList: Herkules bleibt frei, auch wenn der Spielstand ihn nicht führt', () => {
  assert.equal(M.heroList(save([]), [])[0].locked, false);
});

test('heroList: unbekannte Helden aus known sind gesperrt und verraten ihren Namen nicht', () => {
  const list = M.heroList(save(['herkules', 'theseus']), ['theseus', 'perseus']);
  assert.deepEqual(list.slice(1), [{ id: 'theseus', name: '???', locked: true }, { id: 'perseus', name: '???', locked: true }]);
});

test('heroList: keine Doppelten, wenn known einen vorhandenen Helden nennt', () => {
  assert.equal(M.heroList(save(['herkules']), ['herkules']).length, 1);
});
