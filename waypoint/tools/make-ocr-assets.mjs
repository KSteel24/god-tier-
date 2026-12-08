// Kopiert Worker, Kern und Sprachdaten der Texterkennung aus node_modules nach public/ocr/,
// damit die App sie von der eigenen Adresse lädt (kein CDN, kein Fremdzugriff).
// Aufruf: node tools/make-ocr-assets.mjs   (idempotent; läuft vor dev, build und Deploy)
import { mkdirSync, copyFileSync, existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const nm = (...p) => join(root, 'node_modules', ...p);
const out = (...p) => join(root, 'public', 'ocr', ...p);

export const OCR_FILES = [
  [nm('tesseract.js', 'dist', 'worker.min.js'), out('worker.min.js')],
  ...['tesseract-core-lstm', 'tesseract-core-simd-lstm', 'tesseract-core-relaxedsimd-lstm'].map((n) => [nm('tesseract.js-core', `${n}.wasm.js`), out('core', `${n}.wasm.js`)]),
  [nm('@tesseract.js-data', 'eng', '4.0.0_best_int', 'eng.traineddata.gz'), out('lang', 'eng.traineddata.gz')],
  [nm('@tesseract.js-data', 'deu', '4.0.0_best_int', 'deu.traineddata.gz'), out('lang', 'deu.traineddata.gz')],
];

export function makeOcrAssets(files = OCR_FILES) {
  let copied = 0;
  for (const [from, to] of files) {
    if (!existsSync(from)) throw new Error(`Quelle fehlt: ${from} (npm ci ausführen)`);
    if (existsSync(to) && statSync(to).size === statSync(from).size) continue;
    mkdirSync(join(to, '..'), { recursive: true });
    copyFileSync(from, to);
    copied++;
  }
  return copied;
}

if (import.meta.url === `file://${process.argv[1]}`) console.log(`OCR-Dateien: ${makeOcrAssets()} kopiert`);
