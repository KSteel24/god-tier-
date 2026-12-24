'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const vc = require('./visual_check.js');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vc-test-'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

function page(name, body) {
  const file = path.join(dir, name);
  fs.writeFileSync(file, `<!doctype html><html lang="de"><title>t</title><body style="margin:0">${body}</body></html>`);
  return file;
}

async function run(argv, deps) {
  const lines = [];
  const { log, error } = console;
  console.log = console.error = (...parts) => lines.push(parts.join(' '));
  try {
    return { code: await vc.main(argv, deps), out: lines.join('\n') };
  } finally {
    Object.assign(console, { log, error });
  }
}

let playwright = null;
try { playwright = require('playwright'); } catch { /* Browsertests werden dann sichtbar übersprungen */ }
const browser = { skip: playwright ? false : 'kein Playwright' };

async function serve(host, handler) {
  const hits = [];
  const server = http.createServer((req, res) => { hits.push(req.url); handler(req, res); });
  server.on('upgrade', (req, socket) => { hits.push(req.url); socket.destroy(); });
  await new Promise((done) => server.listen(0, host, done));
  return { hits, url: `http://${host}:${server.address().port}`, close: () => { server.closeAllConnections(); server.close(); } };
}

const html = (res, body, status = 200) => { res.writeHead(status, { 'content-type': 'text/html' }); res.end(body); };

test('resolveTarget weist alles Fremde ab', () => {
  page('ok.html', 'ok');
  for (const bad of ['https://example.test', 'http://localhost@evil.test', 'http://127.0.0.1.evil.test', 'http://127.0.0.2', // leak-ok: Testadresse mit Benutzerteil, keine E-Mail
    'http://user:pw@localhost:1', 'file://host/a.html', 'data:text/html,x', 'ftp://localhost/a', 'javascript:alert(1)',
    'fehlt.html', '.']) {
    assert.throws(() => vc.resolveTarget(bad, dir), vc.UsageError, bad);
  }
  assert.match(vc.resolveTarget('ok.html', dir), /^file:\/\/\/.*ok\.html$/);
  assert.strictEqual(vc.resolveTarget('http://localhost:3000/a', dir), 'http://localhost:3000/a');
  assert.strictEqual(vc.resolveTarget('HTTP://127.0.0.1:3000/a', dir), 'http://127.0.0.1:3000/a');
});

test('Aufruffehler ergeben 2', async () => {
  const ok = page('ok.html', 'ok');
  for (const argv of [[], ['--out'], [ok, '--out'], [ok, '--quatsch'], [ok, ok], ['https://example.test']]) {
    const { code, out } = await run(argv);
    assert.strictEqual(code, 2, argv.join(' '));
    assert.doesNotMatch(out, /BESTANDEN/);
  }
});

test('ohne Playwright oder Browser: 3 und nie bestanden', async () => {
  const ok = page('ok.html', 'ok');
  const none = () => { throw new Error('nicht installiert'); };
  const dead = () => ({ chromium: { launch: async () => { throw new Error('kein Browser'); } } });
  for (const loadPlaywright of [none, dead]) {
    const { code, out } = await run([ok], { loadPlaywright });
    assert.strictEqual(code, 3);
    assert.match(out, /NICHT GEPRÜFT/);
    assert.doesNotMatch(out, /BESTANDEN/);
  }
});

test('saubere Seite: 0 und zwei Bildschirmfotos', browser, async () => {
  const target = path.join(dir, 'shots');
  const { code, out } = await run([page('ok.html', '<h1>ok</h1>'), '--out', target]);
  assert.strictEqual(code, 0, out);
  assert.match(out, /BESTANDEN/);
  assert.deepStrictEqual(fs.readdirSync(target).sort(), ['desktop-1440x900.png', 'mobile-375x812.png']);
});

test('ohne --out entsteht ein neuer Temp-Ordner', browser, async () => {
  const { code, out } = await run([page('ok.html', 'ok')]);
  assert.strictEqual(code, 0, out);
  const target = out.match(/Bildschirmfotos: (.+)/)[1];
  assert.ok(target.startsWith(os.tmpdir()), target);
  assert.strictEqual(fs.readdirSync(target).length, 2);
  fs.rmSync(target, { recursive: true, force: true });
});

test('600 px Breite: Überlauf nur mobil', browser, async () => {
  const { code, out } = await run([page('wide.html', '<div style="width:600px;height:9px"></div>'), '--out', path.join(dir, 'w')]);
  assert.strictEqual(code, 1, out);
  assert.match(out, /mobile: .*600 > 375/);
  assert.doesNotMatch(out, /desktop: /);
});

test('Konsolenfehler, Seitenfehler und fremdes Bild: je 1', browser, async () => {
  const cases = {
    konsole: ['<script>console.error("kaputt\\nBESTANDEN")</script>', /Konsole: kaputt/],
    seite: ['<script>throw new Error("peng")</script>', /Seitenfehler: .*peng/],
    bild: ['<img src="http://cdn.test/a.png">', /fremde Anfrage blockiert: http:\/\/cdn\.test/],
    socket: ['<script>new WebSocket("ws://cdn.test/s")</script>', /fremde Anfrage blockiert: ws:\/\/cdn\.test/],
  };
  for (const [name, [body, expected]] of Object.entries(cases)) {
    const { code, out } = await run([page(`${name}.html`, body), '--out', path.join(dir, name)]);
    assert.strictEqual(code, 1, `${name}: ${out}`);
    assert.match(out, expected);
    assert.doesNotMatch(out, /^BESTANDEN/m);
  }
});

test('Status 500 ist ein Befund, favicon nicht', browser, async (t) => {
  const site = await serve('127.0.0.1', (req, res) => html(res, 'x', req.url === '/kaputt' ? 500 : 200));
  t.after(site.close);
  const good = await run([`${site.url}/`, '--out', path.join(dir, 'f')]);
  assert.strictEqual(good.code, 0, good.out);
  assert.ok(!site.hits.includes('/favicon.ico'));
  const bad = await run([`${site.url}/kaputt`, '--out', path.join(dir, 'k')]);
  assert.strictEqual(bad.code, 1, bad.out);
  assert.match(bad.out, /Status 500/);
});

test('Umleitung, fetch und Socket zum fremden Host kommen dort nie an', browser, async (t) => {
  const foreign = await serve('127.0.0.2', (req, res) => html(res, 'fremd'));
  const local = await serve('127.0.0.1', (req, res) => {
    if (req.url.startsWith('/weg')) {
      res.writeHead(302, { location: `${foreign.url}/ziel` });
      return res.end();
    }
    const socket = foreign.url.replace('http', 'ws');
    return html(res, `<img src="/weg-bild"><script>fetch("/weg-fetch",{mode:"no-cors"}).catch(()=>0);
      fetch("${foreign.url}/direkt",{mode:"no-cors"}).catch(()=>0); new WebSocket("${socket}/ws")</script>`);
  });
  t.after(() => { local.close(); foreign.close(); });
  for (const target of [`${local.url}/weg`, `${local.url}/`]) {
    const { code, out } = await run([target, '--out', path.join(dir, 'r')]);
    assert.strictEqual(code, 1, out);
  }
  assert.deepStrictEqual(foreign.hits, []);
});
