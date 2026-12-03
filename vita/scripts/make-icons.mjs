// Renders public/icon.svg to the PNG sizes the manifest needs. Uses the local Chromium via Playwright.
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'

// Playwright is a dev tool, not a dependency: resolved from NODE_PATH or node_modules.
const { chromium } = createRequire(import.meta.url)('playwright')
const svg = readFileSync(new URL('../public/icon.svg', import.meta.url), 'utf8')
const targets = [
  ['icon-192.png', 192, 0], ['icon-512.png', 512, 0], ['apple-touch-icon.png', 180, 0], ['maskable-512.png', 512, 0.2],
]
const browser = await chromium.launch()
for (const [name, size, pad] of targets) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  const inner = size * (1 - pad * 2)
  const bg = pad ? '#1f4570' : 'transparent'
  await page.setContent(`<body style="margin:0;background:${bg};display:grid;place-items:center;width:${size}px;height:${size}px"><div style="width:${inner}px;height:${inner}px">${svg.replace('<svg ', `<svg width="${inner}" height="${inner}" `)}</div></body>`)
  await page.screenshot({ path: new URL(`../public/icons/${name}`, import.meta.url).pathname, omitBackground: !pad })
  await page.close()
}
await browser.close()
console.log('icons ok')
