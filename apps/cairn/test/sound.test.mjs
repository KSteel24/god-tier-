import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSound, splash, voice } from '../sound.js';

test('Kleinere Steine klingen höher, größere tiefer', () => {
  assert.ok(voice(0.45, 200).click.f > voice(0.8, 200).click.f && voice(0.8, 200).click.f > voice(1.1, 200).click.f);
  assert.ok(voice(0.45, 200).noise.f > voice(1.1, 200).noise.f);
});
test('Kräftigerer Aufprall ist lauter, nie unhörbar, nie übersteuernd', () => {
  const soft = voice(0.8, 40), hard = voice(0.8, 600);
  assert.ok(hard.click.g > soft.click.g && hard.noise.g > soft.noise.g && hard.water.g > soft.water.g);
  for (const sp of [0, 30, 100, 300, 5000]) for (const s of [0.3, 0.8, 1.5]) { const v = voice(s, sp); for (const k of ['click', 'overtone', 'noise']) assert.ok(v[k].g > 0.01 && v[k].g < 0.7, `${k} ${v[k].g}`); assert.ok(v.water.g < 0.15); }
});
test('Tonhöhenvariation klein und begrenzt, Frequenzen im angenehmen Bereich', () => {
  const lo = voice(0.8, 200, -1).click.f, hi = voice(0.8, 200, 1).click.f, mid = voice(0.8, 200, 0).click.f;
  assert.ok(lo < mid && mid < hi && hi / lo < 1.1); assert.equal(voice(0.8, 200, 9).click.f, hi);
  for (const s of [0.4, 0.8, 1.2]) { const v = voice(s, 200); assert.ok(v.click.f > 300 && v.click.f < 1100 && v.overtone.f < 3000 && v.noise.f > 700 && v.noise.f < 2500); }
});
test('Plätschern: drei kurze Blasen, nacheinander, die höher werden', () => {
  const b = voice(0.8, 200).bubbles; assert.equal(b.length, 3);
  b.forEach((x, i) => { assert.ok(x.d < 0.1 && x.g > 0); if (i) { assert.ok(x.at > b[i - 1].at); assert.ok(x.f > b[i - 1].f); } });
});
test('Platscher ins Wasser: kaum Steinklang, mehr Wasser als beim Aufprall', () => {
  const s = splash(0.8), v = voice(0.8, 200);
  assert.ok(s.click.g < 0.001 && s.water.g > v.water.g && s.water.d > v.water.d);
});
test('Spielen: Klangraum erst beim ersten Ton, passende Zahl von Quellen, kein Absturz bei Fehlern', () => {
  let made = 0, osc = 0, src = 0;
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
  class AC { constructor() { made++; this.state = 'suspended'; this.currentTime = 0; this.destination = {}; this.sampleRate = 4000; }
    resume() { this.state = 'running'; } createBuffer(c, l) { return { getChannelData: () => new Float32Array(l) }; }
    createDynamicsCompressor() { return { connect() {} }; }
    createGain() { return { gain: param(), connect() {} }; }
    createBiquadFilter() { return { type: '', Q: { value: 0 }, frequency: param(), connect() {} }; }
    createBufferSource() { src++; return { buffer: null, loop: false, connect() {}, start() {}, stop() {} }; }
    createOscillator() { osc++; return { type: '', frequency: param(), connect() {}, start() {}, stop() {} }; } }
  const s = createSound(AC);
  assert.equal(made, 0); s.stone(0.8, 200); assert.equal(made, 1); assert.equal(osc, 2 + 3); assert.equal(src, 2);
  s.splash(0.8); assert.equal(made, 1);
  assert.doesNotThrow(() => createSound(undefined).stone(0.8, 200));
  assert.doesNotThrow(() => createSound(class { constructor() { throw new Error('gesperrt'); } }).stone(0.8, 200));
});
