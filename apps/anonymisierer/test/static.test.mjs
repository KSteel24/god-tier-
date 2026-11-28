// Statische Prüfung des Projekts: fängt Fehlerklassen ab, die kein Verhaltenstest sieht.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ASSETS, FILES, SPLASH } from '../build.mjs';

const app = fileURLToPath(new URL('..', import.meta.url));
const read = (f) => readFileSync(join(app, f), 'utf8');
const modules = ASSETS.filter((a) => a.endsWith('.js') && a !== './version.js').map((a) => a.slice(2));
const html = read('index.html');

test('Keine unsicheren Aufrufe in Skripten (innerHTML, eval, document.write ...)', () => {
  for (const f of [...modules, 'sw.template.js']) {
    const src = read(f).replace(/\/\/.*$/gm, '');
    const bad = src.match(/\b(innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\s*\(|new Function|setTimeout\s*\(\s*['"`])/g);
    assert.equal(bad, null, `${f}: ${bad}`);
  }
});

test('Keine Fremdadressen in Skripten, Stilen, Manifest und HTML', () => {
  for (const f of [...modules, 'style.css', 'manifest.webmanifest', 'index.html', 'sw.template.js']) {
    const src = read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    assert.ok(!/https?:\/\//i.test(src), `${f} enthält eine Fremdadresse`);
  }
});

test('Jede im Skript benutzte Element-Kennung gibt es im HTML (fängt Tippfehler ab)', () => {
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  for (const f of modules) {
    for (const m of read(f).matchAll(/\$\('([^']+)'\)/g)) assert.ok(ids.has(m[1]), `${f}: #${m[1]} fehlt im HTML`);
  }
});

test('Kennungen im HTML sind eindeutig', () => {
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
  assert.deepEqual(dup, []);
});

test('Jeder Import führt zu einer Datei, die der Service Worker mitliefert', () => {
  for (const f of modules) {
    for (const m of read(f).matchAll(/(?:from|import)\s+'\.\/([^']+)'/g)) {
      assert.ok(existsSync(join(app, m[1])), `${f}: ${m[1]} existiert nicht`);
      assert.ok(ASSETS.includes(`./${m[1]}`), `${f}: ${m[1]} fehlt in ASSETS (offline würde die App nicht starten)`);
    }
  }
});

test('Alle Dateien der Listen existieren, der Service Worker kennt alle Vorab-Dateien', () => {
  for (const f of FILES) assert.ok(existsSync(join(app, f)), `${f} fehlt`);
  const sw = read('sw.js');
  for (const a of ASSETS) assert.ok(sw.includes(JSON.stringify(a)), `${a} fehlt im Service Worker`);
  assert.ok(!sw.includes('splash/'), 'Startbilder werden nicht vorab gespeichert');
});

test('Strenge Content-Security-Policy ohne Ausnahmen', () => {
  const csp = html.match(/Content-Security-Policy" content="([^"]+)"/)[1];
  for (const d of ["default-src 'none'", "script-src 'self'", "style-src 'self'", "connect-src 'none'", "base-uri 'none'", "form-action 'none'", "worker-src 'self'"]) assert.ok(csp.includes(d), d);
  assert.ok(!/unsafe-|\*|data:|http:/.test(csp), csp);
  assert.ok(!/<script(?![^>]*\bsrc=)/i.test(html) && !/\sstyle=/i.test(html) && !/\son[a-z]+=/i.test(html), 'Inline-Skript, Inline-Stil oder Ereignis-Attribut im HTML');
});

test('Startbilder im HTML passen zur Liste und sind echte PNG in der richtigen Größe', () => {
  const links = [...html.matchAll(/rel="apple-touch-startup-image" href="([^"]+)"/g)].map((m) => `./${m[1]}`).sort();
  assert.deepEqual(links, [...SPLASH].sort());
  for (const f of SPLASH) {
    const b = readFileSync(join(app, f));
    assert.equal(b.subarray(1, 4).toString(), 'PNG');
    const [, w, h] = f.match(/-(\d+)x(\d+)\.png$/).map(Number);
    assert.equal(b.readUInt32BE(16), w, f); assert.equal(b.readUInt32BE(20), h, f);
  }
});

test('Manifest: Kennung, Symbole in richtiger Größe, Farben passen zum Dokument', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.equal(m.id, './'); assert.equal(m.display, 'standalone'); assert.equal(m.lang, 'de');
  assert.ok(m.categories.length > 0);
  for (const i of m.icons) {
    const b = readFileSync(join(app, i.src)); const [w] = i.sizes.split('x').map(Number);
    assert.equal(b.readUInt32BE(16), w, i.src); assert.equal(i.type, 'image/png');
  }
  assert.match(html, new RegExp(`name="theme-color" media="\\(prefers-color-scheme: light\\)" content="${m.theme_color}"`, 'i'));
});

test('Jeder Knopf hat einen zugänglichen Namen (Text oder aria-label)', () => {
  for (const m of html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)) {
    const named = /aria-label="[^"]+"/.test(m[1]) || m[2].replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '').trim().length > 0;
    assert.ok(named, `Knopf ohne Namen: ${m[0].slice(0, 80)}`);
  }
});

test('Jedes Eingabefeld hat eine Beschriftung', () => {
  for (const m of html.matchAll(/<(textarea|select)\b[^>]*\sid="([^"]+)"/g)) assert.ok(new RegExp(`<label[^>]*for="${m[2]}"`).test(html), `${m[2]} ohne <label for>`);
});

test('Grundlagen: Sprache, Ansichtsfenster, Titel, Landmarken, beschrifteter Dialog', () => {
  assert.match(html, /<html lang="de">/); assert.match(html, /name="viewport"[^>]*viewport-fit=cover/);
  assert.match(html, /<title>[^<]+<\/title>/); assert.match(html, /<header\b/); assert.match(html, /<main\b/);
  assert.match(html, /<dialog id="onboarding" aria-labelledby="ob-title">/); assert.match(html, /id="ob-title"/);
});

test('Prüfskript führt alle Testdateien aus', () => {
  const scripts = JSON.parse(read('package.json')).scripts.test;
  for (const f of readdirSync(join(app, 'test')).filter((n) => n.endsWith('.test.mjs'))) assert.ok(scripts.includes(`test/${f}`), `${f} fehlt in npm test`);
});
