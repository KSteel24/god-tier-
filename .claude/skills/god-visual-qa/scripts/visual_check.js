#!/usr/bin/env node
'use strict';
// Sichtpruefung einer lokalen Seite bei zwei Breiten. Exit 0 bestanden, 1 Befund, 2 Aufruf, 3 nicht gepruefbar.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const USAGE = 'Aufruf: node visual_check.js <datei-oder-url> [--out ORDNER]';
const VIEWPORTS = [['desktop', 1440, 900], ['mobile', 375, 812]];
const LOCAL = new Set(['localhost', '127.0.0.1']);
const TIMEOUT = 15000;
// Umleitungen laufen am Routing vorbei: deshalb sperrt zusaetzlich die Namensaufloesung des Browsers
const ARGS = ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1'];

class UsageError extends Error {}

// Seiteninhalt darf keine eigenen Ausgabezeilen faelschen
const clean = (text) => String(text).replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ').slice(0, 300);

function local(url, protocols) {
  return protocols.includes(url.protocol) && LOCAL.has(url.hostname);
}

function resolveTarget(arg, cwd) {
  if (/^[a-z][a-z0-9+.-]+:/i.test(arg)) {
    let url;
    try { url = new URL(arg); } catch { throw new UsageError(`Ungueltige Adresse: ${clean(arg)}`); }
    if (local(url, ['http:', 'https:']) && !url.username && !url.password) return url.href;
    if (url.protocol === 'file:' && !url.host) return url.href;
    throw new UsageError(`Nur Dateien und localhost/127.0.0.1: ${clean(arg)}`);
  }
  const file = path.resolve(cwd, arg);
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) throw new UsageError(`Keine Datei: ${clean(arg)}`);
  return pathToFileURL(file).href;
}

function allowed(address) {
  const url = new URL(address);
  if (['file:', 'data:', 'blob:', 'about:'].includes(url.protocol)) return !url.host;
  return local(url, ['http:', 'https:', 'ws:', 'wss:']);
}

async function inspect(browser, target, [name, width, height], out) {
  const found = [];
  const note = (text) => found.push(`${name}: ${clean(text)}`);
  // ohne isMobile: sonst zoomt der Browser heraus und verdeckt den Ueberlauf
  const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block' });
  try {
    await context.route('**/*', (route) => {
      const address = route.request().url();
      if (!allowed(address)) {
        note(`fremde Anfrage blockiert: ${address}`);
        return route.abort();
      }
      return new URL(address).pathname === '/favicon.ico' ? route.fulfill({ status: 204 }) : route.continue();
    });
    await context.routeWebSocket(/.*/, (socket) => {
      if (allowed(socket.url())) return socket.connectToServer();
      note(`fremde Anfrage blockiert: ${socket.url()}`);
      return socket.close();
    });
    context.on('response', (res) => { if (res.status() >= 400) note(`Status ${res.status()}: ${res.url()}`); });
    context.on('requestfailed', (req) => note(`Anfrage gescheitert: ${req.url()}`));
    const page = await context.newPage();
    page.on('console', (msg) => { if (msg.type() === 'error') note(`Konsole: ${msg.text()}`); });
    page.on('pageerror', (error) => note(`Seitenfehler: ${error.message}`));
    try {
      await page.goto(target, { waitUntil: 'load', timeout: TIMEOUT });
      await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => note('Netz kommt nicht zur Ruhe (5 s)'));
      await page.waitForTimeout(250);
      const [scroll, client] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      if (scroll > client) note(`horizontaler Ueberlauf ${scroll} > ${client}`);
      await page.screenshot({ path: path.join(out, `${name}-${width}x${height}.png`), fullPage: true, timeout: TIMEOUT });
    } catch (error) {
      note(`Laden gescheitert: ${error.message.split('\n')[0]}`);
    }
  } finally {
    await context.close();
  }
  return found;
}

function parse(argv) {
  const rest = [...argv];
  let out = null;
  const at = rest.indexOf('--out');
  if (at >= 0) {
    [, out] = rest.splice(at, 2);
    if (!out || out.startsWith('--')) throw new UsageError('--out braucht einen Ordner');
  }
  if (rest.length !== 1 || rest[0].startsWith('--')) throw new UsageError('genau ein Ziel erwartet');
  return { target: resolveTarget(rest[0], process.cwd()), out };
}

const unchecked = (error) => {
  console.log(`NICHT GEPRÜFT: ${clean(error.message.split('\n')[0])}. Das ist kein Erfolg.`);
  return 3;
};

async function main(argv, { loadPlaywright = () => require('playwright') } = {}) {
  let options;
  try {
    options = parse(argv);
  } catch (error) {
    if (!(error instanceof UsageError)) throw error;
    console.error(`${error.message}\n${USAGE}`);
    return 2;
  }
  let browser;
  try {
    browser = await loadPlaywright().chromium.launch({ args: ARGS });
  } catch (error) {
    return unchecked(error);
  }
  try {
    const out = path.resolve(options.out ?? fs.mkdtempSync(path.join(os.tmpdir(), 'visual-')));
    fs.mkdirSync(out, { recursive: true });
    const found = [];
    for (const viewport of VIEWPORTS) found.push(...await inspect(browser, options.target, viewport, out));
    for (const line of [...new Set(found)].slice(0, 50)) console.log(line);
    console.log(`Bildschirmfotos: ${out}`);
    console.log(found.length ? `BEFUND: ${found.length} Meldung(en).` : 'BESTANDEN: kein Befund. Bildschirmfotos noch ansehen.');
    return found.length ? 1 : 0;
  } catch (error) {
    return unchecked(error);
  } finally {
    await browser.close();
  }
}

module.exports = { main, resolveTarget, UsageError };

if (require.main === module) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; });
}
