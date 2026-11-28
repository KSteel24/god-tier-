import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NAMES, illumination, julian, litPath, phase, phaseName } from '../moon.js';

// Bekannte Mondphasen (astronomische Tabellen), Toleranz wegen gemittelter Rechnung
test('Julianisches Datum: bekannter Wert (1. Januar 2000, 12:00 UTC = 2451545.0)', () => {
  assert.equal(julian('2000-01-01'), 2451545);
});
test('Neumond und Vollmond an bekannten Tagen', () => {
  for (const d of ['2024-01-11', '2025-01-29', '2026-02-17']) assert.ok(illumination(phase(d)) < 0.04, `Neumond ${d}: ${illumination(phase(d)).toFixed(3)}`);
  for (const d of ['2024-01-25', '2025-03-14', '2026-03-03']) assert.ok(illumination(phase(d)) > 0.96, `Vollmond ${d}: ${illumination(phase(d)).toFixed(3)}`);
});
test('Viertel liegen bei einem Viertel und drei Vierteln', () => {
  assert.ok(Math.abs(phase('2026-02-24') - 0.25) < 0.04, 'erstes Viertel 24.2.2026');
  assert.ok(Math.abs(phase('2026-03-11') - 0.75) < 0.04, 'letztes Viertel 11.3.2026');
});
test('Phase liegt immer in [0, 1) und läuft über Jahrhunderte stabil', () => {
  for (const d of ['1970-01-01', '1999-12-31', '2000-01-06', '2038-01-19', '2100-02-28']) { const f = phase(d); assert.ok(f >= 0 && f < 1, d); }
});
test('Aufeinanderfolgende Tage: Phase wächst um etwa 1/29,53, sprunghaft nur über Neumond', () => {
  let prev = phase('2026-01-01'), jumps = 0;
  for (let i = 1; i <= 120; i++) {
    const d = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), f = phase(d);
    const step = (f - prev + 1) % 1;
    assert.ok(Math.abs(step - 1 / 29.530588853) < 1e-6, d);
    if (f < prev) jumps++;
    prev = f;
  }
  assert.ok(jumps >= 3 && jumps <= 5, 'rund vier Neumonde in 120 Tagen');
});
test('Namen: acht Stufen in richtiger Reihenfolge', () => {
  assert.equal(NAMES.length, 8);
  assert.deepEqual([0, 0.25, 0.5, 0.75].map(phaseName), ['Neumond', 'Erstes Viertel', 'Vollmond', 'Letztes Viertel']);
  assert.equal(phaseName(0.99), 'Neumond'); assert.equal(phaseName(0.13), 'Zunehmende Sichel'); assert.equal(phaseName(0.62), 'Abnehmender Mond');
});
test('Pfad: leer bei Neumond, sonst ein geschlossener Pfad mit gültigen Zahlen', () => {
  assert.equal(litPath(0, 20, 20, 16), '');
  for (const f of [0.05, 0.2, 0.25, 0.4, 0.5, 0.6, 0.75, 0.9]) {
    const p = litPath(f, 20, 20, 16);
    assert.match(p, /^M[\d. ]+A[\d. ]+0 0 [01] [\d. ]+A[\d. ]+0 0 [01] [\d. ]+Z$/, String(f));
    assert.ok(!/NaN|undefined|Infinity/.test(p));
  }
});
test('Pfad: zunehmend liegt Licht rechts, abnehmend links (Sweep der Randlinie)', () => {
  assert.match(litPath(0.2, 20, 20, 16), /^M20 4\.00A16 16 0 0 1 /);
  assert.match(litPath(0.8, 20, 20, 16), /^M20 4\.00A16 16 0 0 0 /);
});
