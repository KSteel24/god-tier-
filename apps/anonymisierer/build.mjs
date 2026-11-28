// Baut sw.js und version.js aus dem Inhalt der App-Dateien. Die Version ist ein Hash, nie von Hand.
// Aufruf: node build.mjs          schreibt sw.js und version.js
//         node build.mjs --check  Exit 1, wenn die eingecheckten Dateien nicht zum Inhalt passen
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ASSETS = [
  './', './index.html', './style.css', './app.js', './core.js', './version.js', './manifest.webmanifest',
  './icon-192.png', './icon-512.png', './apple-touch-icon.png',
];
const HASHED = ASSETS.filter((a) => a !== './' && a !== './version.js');

export function compute(dir) {
  const h = createHash('sha256');
  for (const f of [...HASHED, './sw.template.js'].sort()) { h.update(f); h.update(readFileSync(join(dir, f))); }
  const build = h.digest('hex').slice(0, 12);
  const sw = readFileSync(join(dir, 'sw.template.js'), 'utf8')
    .replace('__BUILD__', build).replace('__ASSETS__', JSON.stringify(ASSETS));
  return { build, sw, version: `export const BUILD = '${build}';\n` };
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
