// Ausführen: node --test tools/deploy.selftest.mjs   (ohne Abhängigkeiten, ohne Netz, lokale Cloudflare-Attrappe)
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtemp, mkdir, writeFile, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { contentType, kvKey, staleKeys, apiBase, mask, deploy, uploadOrder, tooManyDeletes, oversize, needsUpload, contentHash, splitBytes, expandChunks, CHUNK_BYTES, workerForm } from './deploy.mjs';

test('contentType', () => {
  assert.equal(contentType('index.html'), 'text/html; charset=utf-8');
  assert.equal(contentType('assets/a-1.JS'), 'text/javascript; charset=utf-8');
  assert.equal(contentType('manifest.webmanifest'), 'application/manifest+json; charset=utf-8');
  assert.equal(contentType('icon.svg'), 'image/svg+xml');
  assert.equal(contentType('x.pmtiles'), 'application/octet-stream');
  assert.equal(contentType('x.unbekannt'), 'application/octet-stream');
});
test('kvKey', () => {
  assert.equal(kvKey('index.html'), '/index.html');
  assert.equal(kvKey(['assets', 'a.js'].join(path.sep)), '/assets/a.js');
});
test('staleKeys schützt Weltkarte und neue Schlüssel', () => {
  assert.deepEqual(staleKeys(['/index.html', '/assets/alt.js', '/world-z4.pmtiles', '/assets/neu.js'], ['/index.html', '/assets/neu.js']), ['/assets/alt.js']);
});
test('apiBase erzwingt https außer lokal', () => {
  assert.equal(apiBase('https://api.cloudflare.com/client/v4/'), 'https://api.cloudflare.com/client/v4');
  assert.equal(apiBase('http://127.0.0.1:1234/x'), 'http://127.0.0.1:1234/x');
  assert.throws(() => apiBase('http://evil.example/x'));
  assert.throws(() => apiBase('ftp://127.0.0.1'));
});
test('mask kürzt IDs', () => { assert.equal(mask('abcdef123456'), 'abcd…'); assert.equal(mask(''), '–'); });

async function fixture(extraFiles = {}) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'wp-deploy-'));
  await mkdir(path.join(root, 'dist', 'assets'), { recursive: true });
  await mkdir(path.join(root, 'worker'));
  await writeFile(path.join(root, 'worker', 'worker.js'), 'export default {fetch(){return new Response("ok")}}');
  const files = { 'index.html': '<h1>x</h1>', 'sw.js': '//sw', 'assets/main-AAA.js': 'a', 'assets/style-BBB.css': 'b', ...extraFiles };
  for (const [k, v] of Object.entries(files)) await writeFile(path.join(root, 'dist', k), v);
  return root;
}

function mockCloudflare({ accounts = [{ id: 'a'.repeat(32) }], seed = {}, drop = null } = {}) {
  const NS = 'b'.repeat(32), kv = new Map(Object.entries(seed)), calls = [];
  let worker = null;
  const server = http.createServer(async (req, res) => {
    const chunks = []; for await (const c of req) chunks.push(c);
    const body = Buffer.concat(chunks);
    const u = new URL(req.url, 'http://x');
    calls.push({ m: req.method, p: u.pathname, auth: req.headers.authorization });
    const send = (r, extra = {}) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ success: true, errors: [], result: r, ...extra })); };
    const base = '/accounts/' + accounts[0]?.id;
    const kvBase = `${base}/storage/kv/namespaces/${NS}`;
    if (u.pathname === '/accounts') return send(accounts);
    if (u.pathname === `${base}/storage/kv/namespaces`) return send([{ id: 'c'.repeat(32), title: 'anderer' }, { id: NS, title: 'waypoint' }], { result_info: { total_pages: 1 } });
    if (u.pathname === `${kvBase}/keys`) return send([...kv.keys()].map((name) => ({ name, metadata: kv.get(name) })), { result_info: { cursor: '' } });
    if (u.pathname.startsWith(`${kvBase}/values/`)) {
      const key = decodeURIComponent(u.pathname.slice(`${kvBase}/values/`.length));
      if (req.method === 'DELETE') { kv.delete(key); return send(null); }
      const m = /name="metadata"\r\n\r\n([^\r]*)/.exec(body.toString('latin1'));
      if (key === drop) return send(null);
      kv.set(key, JSON.parse(m[1]));
      return send(null);
    }
    if (u.pathname === `${base}/workers/scripts/waypoint` && req.method === 'PUT') { worker = body.toString(); return send({}); }
    res.statusCode = 404; send(null, { success: false, errors: [{ message: 'nope' }] });
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok({ server, kv, calls, NS, getWorker: () => worker, url: `http://127.0.0.1:${server.address().port}` })));
}

const run = (m, root, argv = []) => deploy({ env: { WAYPOINT_API_BASE: m.url }, argv: ['--skip-build', ...argv], log: () => {}, root });

test('Deploy: lädt hoch, setzt Content-Type, Worker mit KV-Bindung, löscht Altes, schützt Weltkarte', async () => {
  const m = await mockCloudflare({ seed: { '/assets/main-OLD.js': {}, '/world-z4.pmtiles': { ct: 'x' }, '/index.html': {} } });
  const root = await fixture();
  try {
    const r = await run(m, root);
    assert.deepEqual(r, { uploaded: 4, skipped: 0, deleted: 1, dry: false });
    assert.equal(m.kv.get('/index.html').ct, 'text/html; charset=utf-8');
    assert.equal(m.kv.get('/assets/style-BBB.css').ct, 'text/css; charset=utf-8');
    assert.ok(m.kv.has('/world-z4.pmtiles'), 'Weltkarte muss bleiben');
    assert.ok(!m.kv.has('/assets/main-OLD.js'));
    const w = m.getWorker();
    assert.match(w, /"type":"kv_namespace","name":"ASSETS","namespace_id":"b{32}"/);
    assert.match(w, /main_module/);
    assert.ok(m.calls.every((c) => c.auth === 'Bearer proxy-injected'), 'ohne Token: Platzhalter, nie ein echter Wert');
    // Reihenfolge: Worker-Upload vor dem ersten DELETE
    const iw = m.calls.findIndex((c) => c.p.endsWith('/scripts/waypoint')), id = m.calls.findIndex((c) => c.m === 'DELETE');
    assert.ok(iw > -1 && id > iw);
  } finally { m.server.close(); }
});

test('Trockenlauf schreibt nichts', async () => {
  const m = await mockCloudflare({ seed: { '/alt.js': {} } });
  const root = await fixture();
  try {
    const r = await run(m, root, ['--dry-run']);
    assert.equal(r.dry, true);
    assert.ok(m.calls.every((c) => c.m === 'GET'));
    assert.ok(m.kv.has('/alt.js'));
  } finally { m.server.close(); }
});

test('mehrere Konten ohne CLOUDFLARE_ACCOUNT_ID: Abbruch ohne Schreibzugriff', async () => {
  const m = await mockCloudflare({ accounts: [{ id: 'a'.repeat(32) }, { id: 'd'.repeat(32) }] });
  const root = await fixture();
  try {
    await assert.rejects(run(m, root), /CLOUDFLARE_ACCOUNT_ID/);
    assert.ok(m.calls.every((c) => c.m === 'GET'));
  } finally { m.server.close(); }
});

test('fehlendes dist/index.html bricht ab', async () => {
  const m = await mockCloudflare();
  const root = await mkdtemp(path.join(os.tmpdir(), 'wp-deploy-'));
  try { await assert.rejects(run(m, root), /dist\/index\.html/); } finally { m.server.close(); }
});

test('Quelltext enthält keine 32-stelligen IDs und kein Token-Muster', async () => {
  const src = await readFile(new URL('./deploy.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /\b[0-9a-f]{32}\b(?!\))/);
  assert.doesNotMatch(src, /\b[A-Za-z0-9_-]{40}\b/);
});

test('uploadOrder: Einstieg zuletzt', () => {
  assert.deepEqual(uploadOrder(['index.html', 'sw.js', 'assets/b.js', 'manifest.webmanifest', 'assets/a.css']), ['assets/a.css', 'assets/b.js', 'index.html', 'sw.js', 'manifest.webmanifest']);
});
test('tooManyDeletes', () => {
  assert.equal(tooManyDeletes(['a', 'b', 'c', 'd'], ['a', 'b', 'c']), true);
  assert.equal(tooManyDeletes(['a', 'b', 'c', 'd'], ['a', 'b']), false);
  assert.equal(tooManyDeletes(['a', 'b'], ['a', 'b']), false, 'kleine Bestände nicht blockieren');
});
test('Deploy: Einstieg wird real zuletzt geschrieben', async () => {
  const m = await mockCloudflare();
  const root = await fixture();
  try {
    await run(m, root);
    const puts = m.calls.filter((c) => c.m === 'PUT' && c.p.includes('/values/')).map((c) => decodeURIComponent(c.p.split('/values/')[1]));
    assert.deepEqual(puts.slice(-2), ['/index.html', '/sw.js']);
  } finally { m.server.close(); }
});
test('Deploy: Massenlöschung ohne --force verweigert, nichts geschrieben', async () => {
  const seed = Object.fromEntries(['/a', '/b', '/c', '/d', '/e'].map((k) => [k, {}]));
  const m = await mockCloudflare({ seed });
  const root = await fixture();
  try {
    await assert.rejects(run(m, root), /--force/);
    assert.ok(m.calls.every((c) => c.m === 'GET'));
    const r = await run(m, root, ['--force']);
    assert.equal(r.deleted, 5);
  } finally { m.server.close(); }
});

test('Nachprüfung schlägt an, wenn ein Upload stillschweigend verloren geht', async () => {
  const m = await mockCloudflare({ drop: '/assets/main-AAA.js' });
  const root = await fixture();
  try { await assert.rejects(run(m, root), /Nachprüfung: 1 Schlüssel/); } finally { m.server.close(); }
});

test('contentHash und needsUpload', () => {
  const h = contentHash(Buffer.from('a'));
  assert.match(h, /^[0-9a-f]{16}$/);
  assert.notEqual(h, contentHash(Buffer.from('b')));
  assert.equal(needsUpload({ ct: 'x', hash: h }, { ct: 'x', hash: h }), false);
  assert.equal(needsUpload({ ct: 'x', hash: h }, { ct: 'y', hash: h }), true);
  assert.equal(needsUpload({ ct: 'x', hash: 'z' }, { ct: 'x', hash: h }), true);
  assert.equal(needsUpload(undefined, { ct: 'x', hash: h }), true);
  assert.equal(needsUpload({}, { ct: 'x', hash: h }), true);
});
test('Deploy: zweiter Lauf lädt Unverändertes nicht erneut hoch, Geändertes schon, --reupload alles', async () => {
  const m = await mockCloudflare();
  const root = await fixture();
  const puts = () => m.calls.filter((c) => c.m === 'PUT' && c.p.includes('/values/')).length;
  try {
    assert.deepEqual(await run(m, root), { uploaded: 4, skipped: 0, deleted: 0, dry: false });
    const n1 = puts();
    assert.deepEqual(await run(m, root), { uploaded: 0, skipped: 4, deleted: 0, dry: false });
    assert.equal(puts(), n1, 'kein einziger KV-Schreibzugriff');
    await writeFile(path.join(root, 'dist', 'assets', 'main-AAA.js'), 'geaendert');
    assert.deepEqual(await run(m, root), { uploaded: 1, skipped: 3, deleted: 0, dry: false });
    assert.equal((await run(m, root, ['--reupload'])).uploaded, 4);
    assert.ok(m.getWorker(), 'Worker wird immer hochgeladen');
  } finally { m.server.close(); }
});

test('oversize meldet Dateien über 25 MiB', () => {
  const MiB = 1024 * 1024;
  assert.deepEqual(oversize([['a.js', 1], ['b.wasm', 25 * MiB], ['c.bin', 25 * MiB + 1]]), ['c.bin']);
  assert.deepEqual(oversize([]), []);
});

test('splitBytes teilt lückenlos', () => {
  const a = Uint8Array.from([1, 2, 3, 4, 5, 6, 7]);
  const p = splitBytes(a, 3);
  assert.deepEqual(p.map((x) => [...x]), [[1, 2, 3], [4, 5, 6], [7]]);
  assert.deepEqual(splitBytes(new Uint8Array(0), 3), []);
});

test('expandChunks: große Datei wird zu Teilen plus Verzeichnis, kleine bleibt', () => {
  const big = new Uint8Array(CHUNK_BYTES * 2 + 5);
  const out = expandChunks(new Map([['m/x.bin', big], ['a.js', Buffer.from('hi')]]), CHUNK_BYTES);
  assert.deepEqual([...out.keys()].sort(), ['a.js', 'm/x.bin.part0', 'm/x.bin.part1', 'm/x.bin.part2', 'm/x.bin.parts.json']);
  assert.deepEqual(JSON.parse(Buffer.from(out.get('m/x.bin.parts.json')).toString()), { size: big.byteLength, parts: 3 });
  assert.ok(oversize([...out].map(([k, b]) => [k, b.byteLength])).length === 0);
});

test('Deploy: Datei über 25 MiB wird geteilt hochgeladen statt abzubrechen', async () => {
  const m = await mockCloudflare();
  const root = await fixture();
  try {
    await writeFile(path.join(root, 'dist', 'big.bin'), Buffer.alloc(25 * 1024 * 1024 + 10, 7));
    await run(m, root);
    assert.ok(m.kv.has('/big.bin.parts.json') && m.kv.has('/big.bin.part0') && m.kv.has('/big.bin.part1'));
    assert.ok(!m.kv.has('/big.bin'));
  } finally { m.server.close(); }
});

test('workerForm bindet KV und Workers AI', async () => {
  const f = workerForm('export default {}', 'ASSETS', 'n'.repeat(32), '2024-01-01');
  const meta = JSON.parse(await f.get('metadata').text());
  assert.deepEqual(meta.bindings.find((b) => b.type === 'ai'), { type: 'ai', name: 'AI' });
  assert.equal(meta.bindings.find((b) => b.type === 'kv_namespace').name, 'ASSETS');
});

test('workerForm behält Geheimnisse und Variablen beim Deploy', async () => {
  const f = workerForm('export default {}', 'ASSETS', 'n'.repeat(32), '2024-01-01');
  const meta = JSON.parse(await f.get('metadata').text());
  assert.deepEqual([...meta.keep_bindings].sort(), ['plain_text', 'secret_text']);
});
