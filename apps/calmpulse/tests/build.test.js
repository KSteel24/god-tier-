import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, cp, rm, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from '../scripts/build.mjs';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const made = [];
const tmp = async () => {
  const d = await mkdtemp(join(tmpdir(), 'calmpulse-'));
  made.push(d);
  return d;
};
const read = (f) => readFile(join(SRC, f), 'utf8');
const readme = () => readFile(fileURLToPath(new URL('../README.md', import.meta.url)), 'utf8');
const copyWith = async (file, content) => {
  const d = await tmp();
  await cp(SRC, d, { recursive: true });
  await writeFile(join(d, file), content);
  return d;
};
after(() => Promise.all(made.map((d) => rm(d, { recursive: true, force: true }))));

test('Version aus Dateihash: sw.js trägt sie, Dateiänderung ändert sie', async () => {
  const a = await build(SRC, await tmp());
  assert.match(a.version, /^[0-9a-f]{12}$/);
  const sw = await readFile(join(a.out, 'sw.js'), 'utf8');
  assert.ok(sw.includes(a.version));
  assert.ok(!sw.includes('__VERSION__') && !sw.includes('__FILES__'));
  const b = await build(await copyWith('styles.css', 'body{}'), await tmp());
  assert.notEqual(a.version, b.version);
  assert.equal((await build(SRC, await tmp())).version, a.version);
});

test('Build enthält alle Dateien, aber nicht die Vorlage', async () => {
  const { out } = await build(SRC, await tmp());
  for (const f of ['index.html', 'app.js', 'styles.css', 'manifest.json', 'sw.js', 'lib/store.js', 'icons/icon-192.png']) {
    await access(join(out, f));
  }
  await assert.rejects(access(join(out, 'sw.template.js')));
});

test('Manifest, CSP, keine Fremdadressen und README-Hinweise', async () => {
  const m = JSON.parse(await read('manifest.json'));
  assert.deepEqual([m.display, m.background_color, m.icons.length], ['standalone', '#eeece8', 3]);
  const html = await read('index.html');
  assert.match(html, /default-src 'self'/);
  assert.doesNotMatch(html, /unsafe-inline|unsafe-eval/);
  for (const f of ['index.html', 'app.js', 'styles.css', 'manifest.json', 'sw.template.js']) {
    assert.doesNotMatch((await read(f)).replace(/http:\/\/www\.w3\.org\/\d+\/svg/g, ''), /https?:\/\//, f);
  }
  assert.match(await readme(), /verlassen das Gerät nie[\s\S]*ärztliche/);
});

test('srcDir mit abschließendem Schrägstrich liefert dieselbe Version', async () => {
  const a = await build(SRC, await tmp());
  const b = await build(`${SRC}/`, await tmp());
  assert.equal(b.version, a.version);
  await access(join(b.out, 'app.js'));
});

test('Datenschutzhinweis nennt unverschlüsselte Ablage, Speicherdauer und Klartext-Export', async () => {
  for (const text of [await read('index.html'), await readme()]) {
    assert.match(text, /unverschlüsselt/);
    assert.match(text, /bis du sie löschst/);
    assert.match(text, /Klartext/);
  }
});
