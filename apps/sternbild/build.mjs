// Baut sw.js und version.js aus dem Inhalt der App-Dateien. Die Build-Kennung ist ein Hash, nie von Hand.
// Aufruf: node build.mjs          schreibt sw.js und version.js
//         node build.mjs --check  Exit 1, wenn die eingecheckten Dateien nicht zum Inhalt passen
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Alles, was der Service Worker vorab speichert (die App läuft damit offline)
export const ASSETS = [
  './', './index.html', './style.css',
  './app.js', './atlas.js', './bus.js', './cele.js', './confirm.js', './dates.js', './detail.js', './dom.js', './edit.js', './feedback.js', './files.js', './habits.js',
  './ical.js', './moon.js', './more.js', './motion.js', './settings.js', './share.js', './shell.js', './sky.js', './skyfx.js', './sound.js', './starview.js', './state.js', './storage.js', './strings.js', './today.js', './version.js',
  './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png',
];

// iPhone-Startbilder (Breite x Höhe in CSS-Punkten, Pixelverhältnis); werden ausgeliefert, aber nicht vorab gespeichert
export const SPLASH_SIZES = [[430, 932, 3], [393, 852, 3], [428, 926, 3], [390, 844, 3], [375, 812, 3], [414, 896, 3], [414, 896, 2], [414, 736, 3], [375, 667, 2]];
export const SPLASH = SPLASH_SIZES.map(([w, h, d]) => `./splash/night-${w * d}x${h * d}.png`);

// Alle Dateien, die veröffentlicht werden
export const FILES = [...ASSETS.filter((a) => a !== './'), ...SPLASH, './sw.js'];

const HASHED = [...ASSETS.filter((a) => a !== './' && a !== './version.js'), ...SPLASH];

export function compute(dir) {
  const h = createHash('sha256');
  for (const f of [...HASHED, './sw.template.js'].sort()) { h.update(f); h.update(readFileSync(join(dir, f))); }
  const build = h.digest('hex').slice(0, 12);
  const { version } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  const sw = readFileSync(join(dir, 'sw.template.js'), 'utf8')
    .replace('__BUILD__', build).replace('__ASSETS__', JSON.stringify(ASSETS));
  return { build, sw, version: `export const VERSION = '${version}';\nexport const BUILD = '${build}';\n` };
}

const here = dirname(fileURLToPath(import.meta.url));
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { build, sw, version } = compute(here);
  if (process.argv.includes('--check')) {
    const ok = readFileSync(join(here, 'sw.js'), 'utf8') === sw && readFileSync(join(here, 'version.js'), 'utf8') === version;
    console.log(ok ? `build ${build}: aktuell` : `build ${build}: veraltet, bitte node build.mjs ausführen`);
    process.exit(ok ? 0 : 1);
  }
  writeFileSync(join(here, 'sw.js'), sw);
  writeFileSync(join(here, 'version.js'), version);
  console.log(`build ${build}: sw.js und version.js geschrieben`);
}
