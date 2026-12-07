import {defineConfig} from 'vitest/config';

export default defineConfig({
  // MapLibre 6 lädt seinen Worker über eine relative URL. Die Vorbündelung von Vite würde sie zerstören.
  optimizeDeps: { exclude: ['maplibre-gl'] },
  // E2E-Tests laufen mit Playwright, nicht mit vitest.
  test: { exclude: ['e2e/**', 'node_modules/**'] },
});
