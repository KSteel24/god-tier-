import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASES, createSound, droplet, partials } from '../sound.js';

test('Jede Bahn hat ihren Grundton, aufsteigend und im angenehmen Bereich', () => {
  assert.equal(new Set(BASES).size, 3); assert.ok(BASES[0] < BASES[1] && BASES[1] < BASES[2]);
  for (const b of BASES) assert.ok(b > 300 && b < 700);
});
test('Teiltöne: Grundton zuerst und am lautesten, alle hörbar, Obertöne kürzer', () => {
  for (let i = 0; i < 3; i++) {
    const p = partials(i);
    assert.equal(p.length, 4); assert.equal(p[0].f, BASES[i]);
    p.forEach((x, k) => { assert.ok(x.f > 200 && x.f < 6000 && x.g > 0 && x.g <= 1 && x.d > 0.2 && x.d <= 2); if (k) assert.ok(x.g < p[k - 1].g && x.d < p[k - 1].d); });
  }
});
test('Leiser Klang (schon heute angetippt) ist deutlich leiser, nie stumm', () => {
  const a = partials(0), b = partials(0, true);
  b.forEach((x, k) => { assert.ok(x.g < a[k].g && x.g > 0); });
  assert.ok(droplet(0, true).g < droplet(0).g && droplet(0, true).g > 0);
});
test('Tropfen gleitet nach oben und ist kurz', () => {
  for (let i = 0; i < 3; i++) { const d = droplet(i); assert.ok(d.to > d.from * 1.8 && d.sweep < 0.12 && d.d < 0.6 && d.g > 0); }
});
test('Spielen: Klangraum erst beim ersten Ton, vier Teiltöne plus Tropfen, kein Absturz bei Fehlern', () => {
  let made = 0, osc = 0, conv = 0;
  class AC { constructor() { made++; this.state = 'suspended'; this.currentTime = 0; this.destination = {}; this.sampleRate = 8000; }
    resume() { this.state = 'running'; } createBuffer(c, l) { return { getChannelData: () => new Float32Array(l) }; }
    createConvolver() { conv++; return { buffer: null, connect() {} }; }
    createGain() { return { gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; }
    createOscillator() { osc++; return { type: '', frequency: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, start() {}, stop() {} }; } }
  const s = createSound(AC);
  assert.equal(made, 0); s.play(0); s.play(2, true);
  assert.equal(made, 1); assert.equal(osc, 10); assert.equal(conv, 1);
  assert.doesNotThrow(() => createSound(undefined).play(0));
  assert.doesNotThrow(() => createSound(class { constructor() { throw new Error('gesperrt'); } }).play(0));
});
