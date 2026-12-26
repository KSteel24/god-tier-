'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const O = require('./options.js'), read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
test('options: music and effects are separate, the old mute switches both off, damaged data falls back', () => {
  assert.deepStrictEqual(O.options({}), { music: true, sound: true, calm: false }); assert.deepStrictEqual(O.options({ mute: true }), { music: false, sound: false, calm: false });
  assert.deepStrictEqual(O.options({ mute: true, music: true, sound: false, calm: true }), { music: true, sound: false, calm: true }); assert.deepStrictEqual(O.options({ music: 'x', calm: 1 }), { music: true, sound: true, calm: false }); assert.deepStrictEqual(O.options(null), { music: true, sound: true, calm: false });
});
test('wired: settings, reset asks first, offline', () => {
  const g = read('game.js'), html = read('index.html'); assert.match(g, /O = window\.Options/); assert.doesNotMatch(g, /save\.mute/); assert.match(g, /save\.music/); assert.match(g, /save\.sound/); assert.match(g, /calmQuery\.matches \|\| save\.calm/);
  assert.match(g, /function wipeMenu/); assert.doesNotMatch(g, /ABSPANN|ERFOLG|STATISTIK|save\.(stats|feats)/); assert.strictEqual(g.match(/localStorage\.removeItem\(KEY\)/g).length, 1); assert.match(read('style.css'), /\.calm/);
  assert.match(read('sw.js'), /'\.\/options\.js'/); assert.ok(html.indexOf('options.js') > 0 && html.indexOf('options.js') < html.indexOf('game.js')); assert.doesNotMatch(read('options.js'), /https?:|document|fetch|localStorage/);
});
test('title: the line about the hero keeps its height, so the buttons never jump', () => { assert.match(read('style.css'), /\.perk \{[^}]*height: 14px/); assert.match(read('game.js'), /el\('p', 'perk', \.\.\.label\(h\.perk/); });
test('title: chosen line and buy button are equally high on small phones', () => assert.match(read('style.css'), /max-height: 600px\) \{[^\n]*\.chosen \{ height: 48px/));
