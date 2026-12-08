import {defineConfig} from '@playwright/test';
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  use: { baseURL: 'http://localhost:4173', launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } },
  webServer: { command: 'node tools/make-ocr-assets.mjs && npx vite --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: false },
});
