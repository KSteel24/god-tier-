import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vitest/config';

/** Build-Kennung aus dem Inhalt der Quellen (ohne Tests und Weltkarte): gleiche Quellen, gleiche Kennung. */
function sourceId(root: string): string {
  const h = createHash('sha256');
  const walk = (dir: string) => {
    for (const name of readdirSync(dir).sort()) {
      const p = path.join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (!/\.(pmtiles|test\.ts)$/.test(p)) { h.update(path.relative(root, p)); h.update(readFileSync(p)); }
    }
  };
  walk(path.join(root, 'src'));
  walk(path.join(root, 'public'));
  h.update(readFileSync(path.join(root, 'index.html')));
  return h.digest('hex').slice(0, 12);
}

export default defineConfig(({ command }) => {
  const id = command === 'build' ? sourceId(process.cwd()) : 'dev';
  return {
    define: { __BUILD_ID__: JSON.stringify(id) },
    plugins: command === 'build' ? [{
      name: 'waypoint-version',
      generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ id }) }); },
    }] : [],
    // MapLibre 6 lädt seinen Worker über eine relative URL. Die Vorbündelung von Vite würde sie zerstören.
    optimizeDeps: { exclude: ['maplibre-gl'] },
    // transformers.js importiert die WebGPU-Variante von onnxruntime-web (26,9 MB Wasm, passt nicht in einen KV-Wert).
    // Wir brauchen nur die Wasm-Ausführung; dieselbe Variante nutzt schon die Bildanalyse.
    resolve: { alias: [{ find: /^onnxruntime-web\/webgpu$/, replacement: 'onnxruntime-web/wasm' }] },
    // E2E-Tests laufen mit Playwright, nicht mit vitest.
    test: { exclude: ['e2e/**', 'node_modules/**'] },
  };
});
