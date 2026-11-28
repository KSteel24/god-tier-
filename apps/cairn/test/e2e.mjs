// Browser-Abnahme mit echtem Chromium (Playwright wird nur hierfür gebraucht, nicht von der App).
// Aufruf: node test/e2e.mjs   (optional SHOT_DIR=/pfad für Screenshots)
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { startServer } from '../serve.mjs';
import { palette, INK, contrast as palContrast, hourOf } from '../palette.js';
import { weekKey } from '../calendar.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const SHOT = process.env.SHOT_DIR;
const TZ = 'Europe/Berlin';
let fails = 0;
const ok = (name, cond, extra = '') => { console.log(`${cond ? 'ok   ' : 'FEHLER'} ${name}${cond ? '' : ' ' + extra}`); if (!cond) fails++; };
const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const DAY = 86400000;

const server = await startServer(0);
const base = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch();
const newCtx = (o = {}) => browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, timezoneId: TZ, locale: 'de-DE', acceptDownloads: true, ...o });
const seen = () => { try { localStorage.setItem('cn.hint', '1'); localStorage.setItem('cn.ios', '1'); } catch { /* egal */ } };
const seed = (st) => { try { if (st && !localStorage.getItem('cn.state')) localStorage.setItem('cn.state', JSON.stringify({ v: 1, ...st })); } catch { /* egal */ } };
const audioStub = () => {
  window.__snd = { osc: 0, src: 0 };
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
  window.AudioContext = class { constructor() { this.state = 'running'; this.currentTime = 0; this.destination = {}; this.sampleRate = 4000; } resume() {} createBuffer(c, l) { return { getChannelData: () => new Float32Array(l) }; }
    createDynamicsCompressor() { return { connect() {} }; } createGain() { return { gain: param(), connect() {} }; } createBiquadFilter() { return { type: '', Q: { value: 0 }, frequency: param(), connect() {} }; }
    createBufferSource() { window.__snd.src++; return { buffer: null, loop: false, connect() {}, start() {}, stop() {} }; }
    createOscillator() { window.__snd.osc++; return { type: '', frequency: param(), connect() {}, start() {}, stop() {} }; } };
};
const watch = (page, foreign, errors) => {
  page.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) foreign.push(r.url()); });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
};
const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('cn.state') || 'null'));
const pending = async (page) => { const v = await page.getAttribute('#stage', 'data-pending'); return v ? v.split(',').map(Number) : null; };
const pixel = (page, x, y) => page.evaluate(([px, py]) => { const c = document.getElementById('stage'), r = c.width / innerWidth, d = c.getContext('2d').getImageData(Math.round(px * r), Math.round(py * r), 1, 1).data; return [d[0], d[1], d[2]]; }, [x, y]);
const region = (page, x, y, w, h) => page.evaluate(([px, py, rw, rh]) => { const c = document.getElementById('stage'), r = c.width / innerWidth, d = c.getContext('2d').getImageData(Math.round(px * r), Math.round(py * r), Math.round(rw * r), Math.round(rh * r)).data; let t = 0; for (let i = 0; i < d.length; i += 4) t += d[i] + d[i + 1] + d[i + 2]; return t; }, [x, y, w, h]);
const shot = async (page, name) => { if (SHOT) await page.screenshot({ path: `${SHOT}/${name}.png` }); };
/** Gewohnheit antippen, den wartenden Stein ziehen und loslassen. */
async function place(page, habit, dx = 0, { drag = true } = {}) {
  await page.click(`.hab >> nth=${habit}`);
  await page.waitForFunction(() => document.getElementById('stage').dataset.pending, null, { timeout: 5000 });
  const [x, y] = await pending(page);
  await page.mouse.move(x, y); await page.mouse.down();
  if (drag && dx) await page.mouse.move(x + dx, y, { steps: 6 });
  await page.mouse.up();
}
/** Wartet, bis n Steine ruhen. Fällt ein Stein vom Turm (kommt vor, so will es die Physik), wartet er oben erneut: dann wird er noch einmal abgelegt. */
async function settled(page, n) {
  for (let i = 0; i < 6; i++) {
    await page.waitForFunction((count) => { const s = JSON.parse(localStorage.getItem('cn.state') || '{}'); const done = (s.stones || []).filter((x) => x.pose && !x.live).length >= count; return done || !!document.getElementById('stage').dataset.pending; }, n, { timeout: 15000 });
    const p = await pending(page);
    if (!p) return;
    await page.mouse.move(p[0], p[1]); await page.mouse.down(); await page.mouse.up();
  }
}
const tintOf = (hour) => new Date(`2026-11-28T${String(Math.floor(hour - 1)).padStart(2, '0')}:${String(Math.round((hour % 1) * 60)).padStart(2, '0')}:00Z`);   // Berliner Zeit (Winterzeit, MEZ = UTC+1)

try {
  // ============ Hauptablauf ============
  const ctx = await newCtx();
  await ctx.addInitScript(seen); await ctx.addInitScript(audioStub);
  const page = await ctx.newPage();
  const foreign = [], errors = [];
  watch(page, foreign, errors);
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForSelector('html[data-offline="ready"]', { timeout: 10000 });
  await page.waitForTimeout(800);
  ok('Vollbild-Leinwand in Retina-Auflösung, ohne Scrollbalken', await page.evaluate(() => { const c = document.getElementById('stage'); return c.width === Math.round(innerWidth * devicePixelRatio) && c.height === Math.round(innerHeight * devicePixelRatio) && document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth && getComputedStyle(document.body).overflow === 'hidden'; }));
  const labels = await page.locator('.hab').allTextContents();
  ok('Unten nur drei Gewohnheiten in Mikro-Typografie: 01 ATMEN • 02 LESEN • 03 BEWEGUNG', labels.map((x) => x.replace(/\s+/g, ' ').trim()).join('|') === '01 ATMEN|02 LESEN|03 BEWEGUNG' && await page.evaluate(() => getComputedStyle(document.querySelector('.hab')).textTransform === 'uppercase' && parseFloat(getComputedStyle(document.querySelector('.hab')).fontSize) <= 11 && getComputedStyle(document.querySelector('.hab')).letterSpacing !== 'normal'));
  ok('Dezentes Plus zum Bearbeiten, Ton-Schalter oben rechts', await page.isVisible('#edit') && await page.isVisible('#mute') && (await page.locator('#mute').boundingBox()).x > 300);
  ok('Unsichtbarer Schalter (switch) für die Taptic-Rückmeldung vorhanden', await page.evaluate(() => { const i = document.querySelector('label.hap input[type="checkbox"][switch]'); return !!i && getComputedStyle(i.parentElement).opacity === '0'; }));
  const bar = await page.evaluate(() => [...document.querySelectorAll('.hab')].map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height)]; }));
  ok('Die drei Gewohnheiten stehen in einer Zeile, jede mit mindestens 44 px Höhe', new Set(bar.map((b) => b[0])).size === 1 && bar.every((b) => b[1] >= 44));
  ok('Ohne Stein: nichts wartet, nichts gespeichert', !(await pending(page)) && (await stored(page)) === null);
  await shot(page, '1-start');

  // Stein erscheint, lässt sich schieben
  await page.click('.hab >> nth=1');
  await page.waitForFunction(() => document.getElementById('stage').dataset.pending);
  const [px0, py0] = await pending(page);
  ok('Antippen: oben erscheint ein Stein über dem Fels, mittig', Math.abs(px0 - 195) < 3 && py0 < 600 * 0.62 && py0 > 100, `${px0},${py0}`);
  const s1 = await stored(page);
  ok('Der Stein bekommt sofort den Zeitstempel des Antippens und wartet', s1.stones.length === 1 && s1.stones[0].n === 'Lesen' && Math.abs(s1.stones[0].t - Date.now()) < 20000 && s1.stones[0].pose === null && s1.queue.length === 1);
  await page.mouse.move(px0, py0); await page.mouse.down(); await page.mouse.move(px0 + 50, py0, { steps: 5 });
  const [px1] = await pending(page);
  ok('Der Stein folgt dem Finger waagerecht', Math.abs(px1 - (px0 + 50)) < 4 && Math.abs((await pending(page))[1] - py0) < 8, `${px0} -> ${px1}`);
  await page.mouse.move(px0 + 600, py0, { steps: 4 });
  ok('Begrenzt auf die Wischbreite, nie aus dem Bild', (await pending(page))[0] < 195 + 150 && (await pending(page))[0] > 195 + 100);
  await page.mouse.move(px0 + 4, py0, { steps: 4 });
  await page.waitForTimeout(150);
  await shot(page, '2-halten');
  const hapsBefore = await page.evaluate(() => Number(document.querySelector('label.hap').dataset.count || 0));
  await page.mouse.up();
  await page.waitForTimeout(300);
  ok('Loslassen: der Stein fällt, nichts wartet mehr', !(await pending(page)));
  await settled(page, 1);
  const s2 = await stored(page), st = s2.stones[0];
  ok('Er setzt sich auf den Fels, Lage und Woche gespeichert', st.pose && Math.abs(st.pose.dx) < 40 && st.pose.y < -33 + 12 && st.pose.y > -70 && st.week === weekKey(Date.now()), JSON.stringify(st.pose));
  ok('Taptic-Schalter wurde beim Loslassen und Aufsetzen betätigt', (await page.evaluate(() => Number(document.querySelector('label.hap').dataset.count))) >= hapsBefore + 2);
  ok('Klang beim Aufsetzen: Steinton, Rauschen und Plätschern (Schwingungen und Rauschquellen)', (await page.evaluate(() => window.__snd)).osc >= 5 && (await page.evaluate(() => window.__snd)).src >= 2);
  await shot(page, '3-gesetzt');

  // Direkt antippen: fällt ohne Ziehen
  await place(page, 2, 0, { drag: false });
  await settled(page, 2);
  const s3 = await stored(page);
  ok('Direktes Antippen des Steins lässt ihn fallen, er liegt auf dem ersten', s3.stones[1].pose.y < s3.stones[0].pose.y - 8 && Math.abs(s3.stones[1].pose.dx - s3.stones[0].pose.dx) < 45);
  // mehrere Steine
  for (const [hb, dx] of [[0, 5], [1, -6], [2, 4]]) { await place(page, hb, dx); await settled(page, (await stored(page)).stones.filter((x) => x.pose && !x.live).length + 1); }
  const s4 = await stored(page), ys = s4.stones.filter((x) => x.pose).map((x) => x.pose.y);
  ok('Fünf Steine bilden einen wachsenden Turm, keiner unter der Wasserlinie', ys.length === 5 && ys.every((y) => y < -10) && Math.min(...ys) < -100, JSON.stringify(ys.map(Math.round)));
  await shot(page, '4-turm');

  // Langes Halten auf dem Turm
  await page.mouse.move(195, 440); await page.mouse.down(); await page.waitForTimeout(800);
  const info = await page.evaluate(() => ({ vis: document.getElementById('info').classList.contains('on'), t: document.getElementById('i-week').textContent, l: document.getElementById('i-list').textContent }));
  ok('Langes Halten auf dem Turm zeigt Woche, Datum und gestapelte Gewohnheiten', info.vis && /^KW \d+ · \d+\.[–-]\d+\. [A-ZÄ]{3}/.test(info.t) && info.l.includes('ATMEN 1') && info.l.includes('LESEN 2') && info.l.includes('BEWEGUNG 2'), JSON.stringify(info));
  await shot(page, '5-info');
  await page.mouse.up(); await page.waitForTimeout(500);
  ok('Beim Loslassen verschwindet die Anzeige wieder', !(await page.evaluate(() => document.getElementById('info').classList.contains('on'))));

  // Fenster-Zustand
  const before = await region(page, 120, 300, 150, 230);
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(1500);
  const after = await region(page, 120, 300, 150, 230);
  ok('Nach dem Neuladen stehen alle fünf Steine genau wieder da', Math.abs(after - before) / before < 0.04 && (await stored(page)).stones.filter((x) => x.pose).length === 5, `${before} ${after}`);

  // Ton aus
  await page.evaluate(() => { window.__snd.osc = 0; });
  await page.click('#mute');
  ok('Ton-Schalter: stummgeschaltet, Zustand gespeichert', (await page.getAttribute('#mute', 'aria-pressed')) === 'true' && (await stored(page)).sound === false);
  await place(page, 0, 2); await settled(page, 6);
  ok('Stumm: kein Ton beim Aufsetzen', (await page.evaluate(() => window.__snd.osc)) === 0);
  ok('Keine Verbindung zu Fremdadressen', foreign.length === 0, foreign.join(', '));
  ok('Keine Konsolenfehler, keine CSP-Verstöße', errors.length === 0, errors.join(' | '));
  await ctx.close();

  // ============ Tageszeit ============
  for (const hour of [7, 12, 19.5, 22]) {
    const c = await newCtx(); await c.addInitScript(seen);
    const p = await c.newPage();
    await p.clock.install({ time: tintOf(hour) });
    await p.goto(base, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#stage'); await p.clock.runFor(500);
    const want = palette(hourOf(new Date(tintOf(hour).getTime() + 3600000)) % 24), got = await pixel(p, 3, 2), wantRgb = rgbOf(want.skyTop);
    const near = got.every((v, i) => Math.abs(v - wantRgb[i]) <= 16);
    const water = await pixel(p, 195, 800), wr = rgbOf(palette(hour).waterBottom), nearW = water.every((v, i) => Math.abs(v - wr[i]) <= 24);
    const cc = palContrast(INK, '#' + [...await pixel(p, 195, 820)].map((v) => v.toString(16).padStart(2, '0')).join(''));
    ok(`Um ${String(Math.floor(hour)).padStart(2, '0')}:${String(Math.round((hour % 1) * 60)).padStart(2, '0')} Uhr passt das Licht (Himmel ${want.skyTop}), Schrift unten lesbar ${cc.toFixed(1)}:1`, near && nearW && cc >= 4.5, `${got} vs ${wantRgb}; Wasser ${water} vs ${wr}`);
    if (hour === 7 || hour === 12) await shot(p, `6-${hour}`);
    await c.close();
  }

  // ============ Archipel: frühere Wochen ============
  const nowMs = Date.now();
  const mkStone = (id, week, t, i) => ({ id, h: 1 + (i % 3), n: ['Atmen', 'Lesen', 'Bewegung'][i % 3], t, seed: 1000 + id, size: +(1 - i * 0.05).toFixed(2), week, pose: { dx: (i % 2 ? 3 : -3), y: -33 - 14 - i * 26, a: 0 } });
  const w1 = weekKey(nowMs - 7 * DAY), w2 = weekKey(nowMs - 14 * DAY);
  const arch = { habits: [{ id: 1, name: 'Atmen' }, { id: 2, name: 'Lesen' }, { id: 3, name: 'Bewegung' }], stones: [...Array.from({ length: 5 }, (_, i) => mkStone(i + 1, w2, nowMs - 14 * DAY + i * 1000, i)), ...Array.from({ length: 6 }, (_, i) => mkStone(i + 10, w1, nowMs - 7 * DAY + i * 1000, i))], queue: [], hover: 0, sound: true };
  const c2 = await newCtx(); await c2.addInitScript(seen); await c2.addInitScript(seed, arch);
  const p2 = await c2.newPage(); const e2 = [];
  p2.on('pageerror', (e) => e2.push(String(e)));
  await p2.goto(base, { waitUntil: 'networkidle' }); await p2.waitForTimeout(1200);
  ok('Mit früheren Wochen: Pfeil zu älteren Türmen sichtbar, zurück noch nicht', await p2.isVisible('#prev') && await p2.isHidden('#next'));
  const home = await region(p2, 0, 200, 390, 330);
  await p2.mouse.move(100, 400); await p2.mouse.down(); await p2.mouse.move(330, 400, { steps: 8 }); await p2.mouse.up();
  await p2.waitForTimeout(1500);
  ok('Wischen nach rechts bringt den Turm der letzten Woche in die Mitte', await p2.isVisible('#next') && await p2.isVisible('#prev') && Math.abs((await region(p2, 0, 200, 390, 330)) - home) / home > 0.05);
  await shot(p2, '7-archiv');
  await p2.mouse.move(195, 440); await p2.mouse.down(); await p2.waitForTimeout(800);
  const ai = await p2.evaluate(() => ({ t: document.getElementById('i-week').textContent, l: document.getElementById('i-list').textContent }));
  ok('Langes Halten auf dem alten Turm zeigt dessen Woche und Zählung', ai.t.includes(`KW ${Number(w1.slice(-2))}`) && ai.l.includes('ATMEN 2') && ai.l.includes('BEWEGUNG 2'), JSON.stringify(ai));
  await p2.mouse.up();
  await p2.click('#prev'); await p2.waitForTimeout(1300);
  ok('Der Pfeil führt zur noch älteren Woche, dort gibt es kein weiteres Archiv', await p2.isHidden('#prev') && await p2.isVisible('#next'));
  await p2.click('#next'); await p2.click('#next'); await p2.waitForTimeout(1300);
  ok('Mit "spätere Woche" zurück zum aktuellen Turm', await p2.isHidden('#next') && await p2.isVisible('#prev'));
  ok('Keine Seitenfehler im Archiv', e2.length === 0, e2.join(' | '));
  await c2.close();

  // ============ Wochenwechsel um Mitternacht ============
  const c3 = await newCtx(); await c3.addInitScript(seen);
  const p3 = await c3.newPage();
  await p3.clock.install({ time: new Date('2026-11-29T22:59:00Z') });   // Sonntag 23:59 Uhr in Berlin, KW 48
  await p3.goto(base, { waitUntil: 'domcontentloaded' }); await p3.waitForSelector('#habs .hab');
  await p3.clock.runFor(1500);
  await p3.click('.hab >> nth=0'); await p3.waitForFunction(() => document.getElementById('stage').dataset.pending);
  const [qx, qy] = await pending(p3); await p3.mouse.move(qx, qy); await p3.mouse.down(); await p3.mouse.up();
  await p3.clock.runFor(6000);
  ok('Vor Mitternacht: Stein liegt im Turm von KW 48', (await stored(p3)).stones[0].week === '2026-W48' && (await stored(p3)).stones[0].pose !== null);
  await p3.clock.runFor(90000);
  const s5 = await stored(p3);
  ok('Nach Mitternacht beginnt KW 49: der alte Turm ist Archiv, ein Pfeil führt dorthin', await p3.isVisible('#prev') && s5.stones[0].week === '2026-W48' && (await p3.textContent('#toast')).includes('neue Woche'));
  await c3.close();

  // ============ Menü ============
  const c4 = await newCtx(); await c4.addInitScript(seen);
  const p4 = await c4.newPage(); const e4 = [];
  p4.on('pageerror', (e) => e4.push(String(e)));
  await p4.goto(base, { waitUntil: 'networkidle' });
  await p4.click('#edit');
  ok('Menü: drei Namen, Fokus nicht im Textfeld (keine Tastatur)', await p4.isVisible('#sheet') && (await p4.locator('#rows input').count()) === 3 && (await p4.evaluate(() => document.activeElement.id)) === 'sheet-close');
  await p4.fill('#hn0', 'Meditation');
  await p4.fill('#hn1', '<img src=x onerror="window.__x=1">'.padEnd(40, 'x'));
  const names = await p4.locator('.hab').allTextContents();
  ok('Namen ändern sich live unten, in Großbuchstaben, nur als Text, höchstens 14 Zeichen', names[0].includes('MEDITATION') && names[1].replace(/^\d+\s/, '').length <= 14 && names[1].includes('<IMG'), JSON.stringify(names));
  ok('Eingeschleustes Markup wird nicht ausgeführt', !(await p4.evaluate(() => window.__x)) && (await p4.locator('#habs img').count()) === 0);
  await p4.fill('#hn1', ''); await p4.locator('#hn1').blur();
  ok('Leerer Name: der letzte gültige bleibt', (await p4.inputValue('#hn1')).length > 0);
  await p4.click('#add');
  ok('Eine vierte Gewohnheit lässt sich hinzufügen, danach verschwindet "hinzufügen"', (await p4.locator('#rows input').count()) === 4 && await p4.isHidden('#add') && (await p4.locator('.hab').count()) === 4);
  await p4.locator('#rows .pill >> nth=3').click();
  ok('Entfernen nimmt sie wieder weg', (await p4.locator('#rows input').count()) === 3 && await p4.isVisible('#add'));
  await p4.reload({ waitUntil: 'networkidle' });
  ok('Namen bleiben nach dem Neuladen', (await p4.locator('.hab').first().textContent()).toUpperCase().includes('MEDITATION'));
  await p4.click('#edit');
  const [dl] = await Promise.all([p4.waitForEvent('download'), p4.click('#export')]);
  const bk = JSON.parse(readFileSync(await dl.path(), 'utf8'));
  ok('Sicherung: Datei mit app, Version, Gewohnheiten', /^cairn-sicherung-\d{4}-\d{2}-\d{2}\.json$/.test(dl.suggestedFilename()) && bk.app === 'cairn' && bk.v === 1 && bk.habits.length === 3);
  const up = (name, content) => p4.setInputFiles('#import-file', { name, mimeType: 'application/json', buffer: Buffer.from(content) });
  await up('x.json', 'kein json'); await p4.waitForTimeout(250);
  ok('Fremde Datei: klare Meldung', (await p4.textContent('#toast')).includes('keine Sicherungsdatei'));
  await up('v.json', JSON.stringify({ app: 'cairn', v: 9, stones: [] })); await p4.waitForTimeout(250);
  ok('Andere Version: klare Meldung', (await p4.textContent('#toast')).includes('anderen Version'));
  await p4.click('#wipe');
  ok('Alles löschen fragt erst nach', await p4.isVisible('#wipe-ask') && await p4.isHidden('#wipe'));
  await p4.click('#wipe-no');
  await p4.click('#wipe'); await p4.click('#wipe-yes');
  await p4.waitForLoadState('networkidle'); await p4.waitForTimeout(500);
  ok('Ja: alles weg, Standardnamen zurück, nichts im Speicher', (await p4.evaluate(() => localStorage.getItem('cn.state'))) === null && (await p4.locator('.hab').first().textContent()).toUpperCase().includes('ATMEN'));
  ok('Keine Seitenfehler im Menü', e4.length === 0, e4.join(' | '));
  await c4.close();

  // ============ Offline ============
  const c5 = await newCtx(); await c5.addInitScript(seen);
  const p5 = await c5.newPage();
  await p5.goto(base, { waitUntil: 'networkidle' }); await p5.waitForSelector('html[data-offline="ready"]', { timeout: 10000 });
  await c5.setOffline(true); await p5.reload({ waitUntil: 'domcontentloaded' }); await p5.waitForSelector('#habs .hab');
  await place(p5, 0, 3); await settled(p5, 1);
  ok('Offline: App startet, ein Stein lässt sich setzen und wird gespeichert', (await p5.title()) === 'Cairn' && (await stored(p5)).stones.length === 1);
  await c5.close();

  // ============ Bewegung reduzieren und Akku ============
  const c6 = await newCtx({ reducedMotion: 'reduce' }); await c6.addInitScript(seen);
  await c6.addInitScript(() => { window.__raf = 0; const r = window.requestAnimationFrame; window.requestAnimationFrame = (f) => { window.__raf++; return r(f); }; });
  const p6 = await c6.newPage();
  await p6.goto(base, { waitUntil: 'networkidle' }); await p6.waitForTimeout(800);
  const r1 = await p6.evaluate(() => window.__raf); await p6.waitForTimeout(800); const r2 = await p6.evaluate(() => window.__raf);
  ok('Bewegung reduziert: im Ruhezustand werden keine Bilder berechnet', r1 === r2, `${r1} -> ${r2}`);
  await p6.click('.hab >> nth=1');
  await p6.waitForFunction(() => document.getElementById('stage').dataset.pending);
  ok('Bewegung reduziert: der Stein wartet trotzdem zum Platzieren (ohne Schweben)', !!(await pending(p6)));
  const [rx, ry] = await pending(p6); await p6.mouse.move(rx, ry); await p6.mouse.down(); await p6.mouse.move(rx + 30, ry, { steps: 3 }); await p6.mouse.up();
  await p6.waitForTimeout(250);
  const s6 = await stored(p6);
  ok('Bewegung reduziert: nach dem Loslassen liegt der Stein sofort, ohne Fallen', s6.stones[0].pose !== null && s6.stones[0].live === false && s6.stones[0].pose.dx > 15 && !(await pending(p6)), JSON.stringify(s6.stones[0].pose));
  await c6.close();
  const c7 = await newCtx(); await c7.addInitScript(seen);
  await c7.addInitScript(() => { window.__raf = 0; const r = window.requestAnimationFrame; window.requestAnimationFrame = (f) => { window.__raf++; return r(f); }; });
  const p7 = await c7.newPage();
  await p7.goto(base, { waitUntil: 'networkidle' }); await p7.waitForTimeout(1500);
  const d1 = Number(await p7.getAttribute('#stage', 'data-draws')); await p7.waitForTimeout(2000); const d2 = Number(await p7.getAttribute('#stage', 'data-draws'));
  ok(`Akku: im Ruhezustand höchstens etwa 30 gezeichnete Bilder pro Sekunde, aber lebendig (gemessen ${((d2 - d1) / 2).toFixed(0)})`, (d2 - d1) / 2 <= 36 && (d2 - d1) / 2 >= 8);
  await c7.close();

  // ============ Breiten ============
  const c8 = await newCtx(); await c8.addInitScript(seen);
  const p8 = await c8.newPage(); await p8.goto(base, { waitUntil: 'networkidle' });
  for (const [w, h] of [[320, 568], [375, 667], [430, 932], [768, 1024], [1024, 768], [844, 390]]) {
    await p8.setViewportSize({ width: w, height: h }); await p8.waitForTimeout(300);
    const fit = await p8.evaluate(() => { const bs = [...document.querySelectorAll('.hab, #edit, #mute')].map((e) => e.getBoundingClientRect()); return bs.every((r) => r.left >= -0.5 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5) && document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight + 1; });
    ok(`Bei ${w} x ${h}: alles im Bild, kein Scrollen`, fit);
  }
  await c8.close();
} finally {
  await browser.close();
  server.close();
}
if (fails) { console.log(`\n${fails} Prüfung(en) fehlgeschlagen.`); process.exit(1); }
console.log('\nBrowser-Abnahme bestanden');
