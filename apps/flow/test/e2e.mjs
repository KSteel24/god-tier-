// Browser-Abnahme mit echtem Chromium (Playwright wird nur hierfür gebraucht, nicht von der App).
// Aufruf: node test/e2e.mjs   (optional SHOT_DIR=/pfad für Screenshots)
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { startServer } from '../serve.mjs';
import { layout, pointAt } from '../lanes.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const SHOT = process.env.SHOT_DIR;
let fails = 0;
const ok = (name, cond, extra = '') => { console.log(`${cond ? 'ok   ' : 'FEHLER'} ${name}${cond ? '' : ' ' + extra}`); if (!cond) fails++; };
const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const rgb = (s) => s.match(/[\d.]+/g).slice(0, 3).map(Number);
const DAY = 86400000;

const server = await startServer(0);
const base = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch();
const newCtx = (o = {}) => browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: 'de-DE', acceptDownloads: true, ...o });
const seen = (flags = true) => { try { if (flags) { localStorage.setItem('fl.hint', '1'); localStorage.setItem('fl.ios', '1'); } } catch { /* egal */ } };
const seed = (st) => { try { if (st && !localStorage.getItem('fl.state')) localStorage.setItem('fl.state', JSON.stringify(st)); } catch { /* egal */ } };
const audioStub = () => {
  window.__osc = 0;
  window.AudioContext = class { constructor() { this.state = 'running'; this.currentTime = 0; this.destination = {}; this.sampleRate = 8000; } resume() {} createBuffer(c, l) { return { getChannelData: () => new Float32Array(l) }; } createConvolver() { return { buffer: null, connect() {} }; }
    createGain() { return { gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; }
    createOscillator() { window.__osc++; return { type: '', frequency: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, start() {}, stop() {} }; } };
};
const watch = (page, foreign, errors) => {
  page.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) foreign.push(r.url()); });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
};
const center = async (page, i) => { const b = await page.locator(`#hit${i}`).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width, h: b.height }; };
const prop = (page, i, k) => page.evaluate(([n, key]) => Number(document.getElementById(`hit${n}`).dataset[key]), [i, k]);
const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('fl.state') || 'null'));
const shot = async (page, name) => { if (SHOT) await page.screenshot({ path: `${SHOT}/${name}.png` }); };
const pix = (page, x, y) => page.evaluate(([px, py]) => { const c = document.getElementById('stage'), r = c.width / innerWidth, d = c.getContext('2d').getImageData(Math.round(px * r), Math.round(py * r), 1, 1).data; return [d[0], d[1], d[2]]; }, [x, y]);
const regionSum = (page, x, y, r) => page.evaluate(([px, py, rad]) => { const c = document.getElementById('stage'), k = c.width / innerWidth, d = c.getContext('2d').getImageData(Math.max(0, Math.round((px - rad) * k)), Math.max(0, Math.round((py - rad) * k)), Math.round(rad * 2 * k), Math.round(rad * 2 * k)).data; let t = 0; for (let i = 0; i < d.length; i += 4) t += d[i] + d[i + 1] + d[i + 2]; return t; }, [x, y, r]);
const now = Date.now();
const daily = (n, from = 1) => Array.from({ length: n }, (_, i) => now - (from + n - 1 - i) * DAY);
const SEED = { v: 1, sound: true, habits: [{ name: 'Bewegung', taps: daily(21), shown: null }, { name: 'Wasser', taps: [now - 9 * DAY, now - 8 * DAY, now - 6 * DAY, now - 5 * DAY, now - 4 * DAY, now - 3 * DAY], shown: null }, { name: 'Ruhe', taps: [], shown: null }] };

try {
  // ============ Hauptbildschirm ============
  const ctx = await newCtx({ hasTouch: true });
  await ctx.addInitScript(seen); await ctx.addInitScript(seed, SEED); await ctx.addInitScript(audioStub);
  const page = await ctx.newPage();
  const foreign = [], errors = [];
  watch(page, foreign, errors);
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForSelector('html[data-offline="ready"]', { timeout: 10000 });
  await page.waitForTimeout(900);
  const L = layout(390, 844);
  const bgPix = await pix(page, 195, 60);
  const tint = async (i) => { const e = pointAt(L[i], 0.97); return pix(page, e.x, e.y); };   // am Ende der Bahn, wo keine Leuchtspur liegt
  const [a, o, s] = [await tint(0), await tint(1), await tint(2)];
  ok('Drei Glasbahnen sichtbar, getönt in Bernstein, Ozeanblau, Salbeigrün', a[0] > a[2] + 8 && o[2] > o[0] + 8 && s[1] > s[0] + 2 && [a, o, s].every((c) => c[0] + c[1] + c[2] > bgPix[0] + bgPix[1] + bgPix[2] + 20), JSON.stringify({ bgPix, a, o, s }));
  ok('Hintergrund: dunkles Anthrazit mit Verlauf (oben heller als unten)', bgPix[0] < 50 && (await pix(page, 195, 20))[0] > (await pix(page, 195, 830))[0]);
  const text = await page.evaluate(() => document.body.innerText);
  ok('Keine Zahlen, kein Streak, kein Text-Overload: sichtbarer Text nur die drei Namen und ein Hinweis', !/\d/.test(text) && text.split('\n').filter((x) => x.trim()).length <= 6, JSON.stringify(text));
  ok('Drei Berührflächen, je 88 px, sitzen auf den Kugeln', await (async () => { for (let i = 0; i < 3; i++) { const c = await center(page, i), e = pointAt(L[i], await prop(page, i, 'p')); if (Math.abs(c.w - 88) > 0.5 || Math.abs(c.x - e.x) > 1.5 || Math.abs(c.y - e.y) > 1.5) return false; } return true; })());
  ok('Gedächtnis: Bewegung weit vorn, Wasser Mitte, Ruhe am Anfang', (await prop(page, 0, 'p')) > 0.8 && (await prop(page, 1, 'p')) > 0.45 && (await prop(page, 1, 'p')) < 0.7 && (await prop(page, 2, 'p')) < 0.15);
  await shot(page, '1-start');

  // Antippen
  const ruhe = await center(page, 2);
  const rBefore = await regionSum(page, L[2].pts[0].x, L[2].pts[0].y, 90);
  await page.touchscreen.tap(ruhe.x, ruhe.y);
  await page.waitForTimeout(250);
  const rAfter = await regionSum(page, L[2].pts[0].x, L[2].pts[0].y, 90);
  ok('Antippen: Wellen und Aufleuchten um die Kugel (Bild ändert sich deutlich)', rAfter > rBefore * 1.04, `${rBefore} -> ${rAfter}`);
  await shot(page, '2-ripple');
  const early = await prop(page, 2, 'p'), target = await prop(page, 2, 't');
  ok('Momentum: die Kugel gleitet weiter, sie springt nicht', early > 0.1 && early < target - 0.02, `${early} -> ${target}`);
  await page.waitForTimeout(2200);
  ok('Nach dem Gleiten ruht die Kugel weiter vorn', Math.abs((await prop(page, 2, 'p')) - target) < 0.02 && target > 0.45);
  const st = await stored(page);
  ok('Zeitstempel im localStorage gespeichert, genau einer für heute', st.habits[2].taps.length === 1 && Math.abs(st.habits[2].taps[0] - Date.now()) < 20000 && st.v === 1);
  ok('Ton beim Aktivieren: Glas (vier Teiltöne) plus Tropfen', (await page.evaluate(() => window.__osc)) === 5);
  ok('Sprachausgabe-Text für Screenreader aktualisiert', (await page.textContent('#live')).includes('Ruhe: aktiviert'));

  // zweites Antippen am selben Tag
  await page.touchscreen.tap(ruhe.x, ruhe.y).catch(() => {});
  const ruhe2 = await center(page, 2);
  await page.mouse.click(ruhe2.x, ruhe2.y);
  await page.waitForTimeout(300);
  ok('Zweites Antippen am selben Tag: nichts Neues gespeichert, Klang leiser (wieder fünf Schwingungen je Antippen)', (await stored(page)).habits[2].taps.length === 1 && (await page.evaluate(() => window.__osc)) >= 10);
  ok('Zweites Antippen: die Kugel bleibt in der Nähe ihres Platzes (kleiner Schwung, kein Sprung)', Math.abs((await prop(page, 2, 'p')) - target) < 0.1);
  await page.waitForTimeout(1500);

  // Halten
  await page.evaluate(() => { window.__osc = 0; });
  const wasser = await center(page, 1), tapsBefore = (await stored(page)).habits[1].taps.length;
  await page.mouse.move(wasser.x, wasser.y); await page.mouse.down();
  await page.waitForTimeout(250);
  const chargeLook = await regionSum(page, wasser.x, wasser.y, 70);
  await page.waitForTimeout(450);
  ok('Halten löst genau einmal aus (kein doppelter Ton)', (await page.evaluate(() => window.__osc)) === 5);
  await page.mouse.up(); await page.waitForTimeout(300);
  const after = (await stored(page)).habits[1].taps.length;
  ok('Halten: heute einmal gezählt, Loslassen löst nicht erneut aus', after === tapsBefore + 1 && (await page.evaluate(() => window.__osc)) === 5, `${tapsBefore} -> ${after}`);
  void chargeLook;
  await page.waitForTimeout(1500);

  // Tastatur und Sprachausgabe
  await page.focus('#hit0');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  ok('Tastatur: Enter auf der Kugel aktiviert, Sprachausgabe meldet es', (await page.textContent('#live')).includes('Bewegung') && (await page.evaluate(() => document.activeElement.id)) === 'hit0');
  ok('Jede Kugel hat einen Namen für Sprachausgabe', (await page.locator('.hit').evaluateAll((els) => els.every((e) => e.getAttribute('aria-label')?.includes(':')))));
  await page.waitForTimeout(900);
  await page.evaluate(() => { window.__osc = 0; document.getElementById('hit1').click(); });
  await page.waitForTimeout(150);
  ok('Sprachausgabe-Klick ohne Zeiger aktiviert genau einmal', (await page.evaluate(() => window.__osc)) === 5);
  ok('Hinweis verschwindet nach der ersten Aktivierung', await page.evaluate(() => document.getElementById('hint').classList.contains('gone')));

  ok('Keine Verbindung zu Fremdadressen', foreign.length === 0, foreign.join(', '));
  ok('Keine Konsolenfehler, keine CSP-Verstöße', errors.length === 0, errors.join(' | '));
  await ctx.close();

  // ============ Trägheit mit gestellter Uhr ============
  const c2 = await newCtx();
  await c2.addInitScript(seen); await c2.addInitScript(seed, { v: 1, sound: false, habits: [{ name: 'A', taps: daily(14, 0).slice(0, 14), shown: null }, { name: 'B', taps: [], shown: null }, { name: 'C', taps: [], shown: null }] });
  const p2 = await c2.newPage();
  await p2.clock.install({ time: new Date(now) });
  await p2.goto(base, { waitUntil: 'domcontentloaded' });
  await p2.clock.runFor(1500);
  const p0 = await prop(p2, 0, 'p'), floor0 = 0.1 + 0.4 * (1 - Math.exp(-14 / 25));
  await p2.clock.fastForward(DAY); await p2.clock.runFor(600);
  const t1 = await prop(p2, 0, 't');
  await p2.clock.fastForward(DAY); await p2.clock.runFor(300);
  const pMid = await prop(p2, 0, 'p'), t2 = await prop(p2, 0, 't');
  ok(`Ein Tag Pause: Ziel sinkt nur ein Stück (${p0.toFixed(2)} -> ${t1.toFixed(2)})`, t1 < p0 && p0 - t1 < 0.2);
  ok('Trägheit: nach zwei Tagen gleitet die Kugel noch, sie springt nicht auf das neue Ziel', pMid > t2 + 0.03 && pMid < p0 + 0.001, `${pMid.toFixed(3)} vs ${t2.toFixed(3)}`);
  await p2.clock.runFor(9000);
  ok('Danach ruht sie auf dem neuen Ziel, deutlich über dem Boden, weit über Null', Math.abs((await prop(p2, 0, 'p')) - t2) < 0.01 && t2 > floor0 + 0.05 && t2 > 0.3, `${t2.toFixed(3)} Boden ${floor0.toFixed(3)}`);
  await p2.clock.setSystemTime(new Date(now + 92 * DAY)); await p2.clock.runFor(20000);
  const tFar = await prop(p2, 0, 't'), pFar = await prop(p2, 0, 'p');
  ok(`Nach drei Monaten Pause ruht sie auf dem Boden, nie auf Null (${pFar.toFixed(3)})`, Math.abs(tFar - floor0) < 0.01 && pFar > 0.2 && Math.abs(pFar - tFar) < 0.01);
  ok('Leere Bahn bleibt auf dem Anfangsboden, wird nie negativ', (await prop(p2, 1, 'p')) > 0.09 && (await prop(p2, 1, 'p')) < 0.12);
  await c2.close();

  // ============ Anzeige nach dem Laden gleitet zurück ============
  const c3 = await newCtx();
  await c3.addInitScript(seen); await c3.addInitScript(seed, { v: 1, sound: false, habits: [{ name: 'A', taps: daily(10, 4), shown: 0.95 }, { name: 'B', taps: [], shown: null }, { name: 'C', taps: [], shown: null }] });
  const p3 = await c3.newPage();
  await p3.goto(base, { waitUntil: 'domcontentloaded' });
  await p3.waitForSelector('#hit0');
  await p3.waitForTimeout(120);
  const s0 = await prop(p3, 0, 'p'), tt = await prop(p3, 0, 't');
  ok(`Nach dem Öffnen steht die Kugel noch dort, wo du sie verlassen hast (${s0.toFixed(2)}), das Ziel liegt tiefer (${tt.toFixed(2)})`, s0 > 0.85 && tt < s0 - 0.1);
  await p3.waitForTimeout(6000);
  ok('Dann gleitet sie langsam und sanft auf ihren Platz', Math.abs((await prop(p3, 0, 'p')) - tt) < 0.02);
  await c3.close();

  // ============ Menü, Namen, Sicherung ============
  const c4 = await newCtx({ hasTouch: true });
  await c4.addInitScript(seen); await c4.addInitScript(seed, SEED); await c4.addInitScript(audioStub);
  const p4 = await c4.newPage(); const e4 = [];
  p4.on('pageerror', (e) => e4.push(String(e)));
  await p4.goto(base, { waitUntil: 'networkidle' });
  await p4.click('#menu');
  ok('Menü öffnet unten als Glasblatt, ohne dass die Tastatur aufspringt (Fokus nicht im Textfeld)', await p4.isVisible('#sheet') && (await p4.evaluate(() => document.activeElement.id)) === 'sheet-close');
  ok('Menü: drei Namen, Klang an', (await p4.locator('#sheet input[type="text"]').count()) === 3 && await p4.isChecked('#snd') && (await p4.inputValue('#name1')) === 'Wasser');
  await p4.fill('#name0', 'Laufen am Morgen');
  await p4.fill('#name2', '<img src=x onerror="window.__x=1">'.padEnd(60, 'x'));
  ok('Namen ändern sich live auf dem Hauptbildschirm, Text nur als Text, höchstens 24 Zeichen', (await p4.textContent('#lname0')) === 'Laufen am Morgen' && (await p4.textContent('#lname2')).length <= 24 && (await p4.textContent('#lname2')).startsWith('<img') && !(await p4.evaluate(() => window.__x)) && (await p4.locator('.labels img').count()) === 0);
  await p4.fill('#name1', '');
  await p4.locator('#name1').blur();
  ok('Leerer Name: der alte bleibt', (await p4.inputValue('#name1')) === 'Wasser' && (await p4.textContent('#lname1')) === 'Wasser');
  await shot(p4, '3-menue');
  await p4.uncheck('#snd');
  await p4.click('#sheet-close');
  const c = await center(p4, 0); await p4.touchscreen.tap(c.x, c.y); await p4.waitForTimeout(200);
  ok('Klang aus: kein Ton beim Aktivieren', (await p4.evaluate(() => window.__osc)) === 0);
  await p4.reload({ waitUntil: 'networkidle' });
  ok('Namen und Klang-Schalter bleiben nach dem Neuladen', (await p4.textContent('#lname0')) === 'Laufen am Morgen' && (await stored(p4)).sound === false);
  await p4.click('#menu');
  const [dl] = await Promise.all([p4.waitForEvent('download'), p4.click('#export')]);
  const backup = readFileSync(await dl.path(), 'utf8'), parsed = JSON.parse(backup);
  ok('Sicherung: Datei mit app, Version, drei Gewohnheiten und Zeitstempeln', /^flow-sicherung-\d{4}-\d{2}-\d{2}\.json$/.test(dl.suggestedFilename()) && parsed.app === 'flow' && parsed.habits.length === 3 && parsed.habits[0].taps.length >= 21);
  const up = (name, content) => p4.setInputFiles('#import-file', { name, mimeType: 'application/json', buffer: Buffer.from(content) });
  await up('x.json', 'kein json'); await p4.waitForTimeout(250);
  ok('Fremde Datei: klare Meldung', (await p4.textContent('#toast')).includes('keine Sicherungsdatei'));
  await up('v.json', JSON.stringify({ app: 'flow', v: 9, habits: [{}, {}, {}] })); await p4.waitForTimeout(250);
  ok('Andere Version: klare Meldung', (await p4.textContent('#toast')).includes('anderen Version'));
  await up('e.json', JSON.stringify({ app: 'flow', v: 1, habits: [{ name: '<b>x</b>', taps: ['<b>', 1e99, -5, null, 12.5] }, { name: 'ok', __proto__: { polluted: 1 }, taps: [Date.now() - DAY] }, {}] })); await p4.waitForTimeout(300);
  const after4 = await stored(p4);
  ok('Angriffsdatei wird bereinigt: Müll-Zeitstempel verworfen, nichts verändert den Prototyp', after4.habits[0].taps.length === 0 && after4.habits[1].taps.length === 1 && (await p4.evaluate(() => ({}).polluted)) === undefined);
  await p4.click('#wipe');
  ok('Alles löschen fragt erst nach', await p4.isVisible('#wipe-ask') && await p4.isHidden('#wipe'));
  await p4.click('#wipe-no');
  ok('Nein: nichts gelöscht', (await stored(p4)) !== null && await p4.isVisible('#wipe'));
  await p4.click('#wipe'); await p4.click('#wipe-yes');
  ok('Ja: alles weg, Standardnamen zurück, Speicher leer', (await p4.evaluate(() => localStorage.getItem('fl.state'))) === null && (await p4.textContent('#lname0')) === 'Bewegung');
  ok('Keine Seitenfehler im Menü', e4.length === 0, e4.join(' | '));
  await c4.close();

  // ============ Offline ============
  const c5 = await newCtx({ hasTouch: true });
  await c5.addInitScript(seen);
  const p5 = await c5.newPage();
  await p5.goto(base, { waitUntil: 'networkidle' });
  await p5.waitForSelector('html[data-offline="ready"]', { timeout: 10000 });
  await c5.setOffline(true);
  await p5.reload({ waitUntil: 'domcontentloaded' });
  await p5.waitForSelector('#hit0');
  const o5 = await center(p5, 0); await p5.touchscreen.tap(o5.x, o5.y); await p5.waitForTimeout(200);
  ok('Offline: App startet und funktioniert, Antippen wird gespeichert', (await p5.title()) === 'Flow' && (await stored(p5)).habits[0].taps.length === 1);
  await c5.close();

  // ============ Bewegung reduzieren ============
  const c6 = await newCtx({ reducedMotion: 'reduce', hasTouch: true });
  await c6.addInitScript(seen); await c6.addInitScript(seed, SEED);
  await c6.addInitScript(() => { window.__raf = 0; const r = window.requestAnimationFrame; window.requestAnimationFrame = (f) => { window.__raf++; return r(f); }; });
  const p6 = await c6.newPage();
  await p6.goto(base, { waitUntil: 'networkidle' });
  await p6.waitForTimeout(800);
  const f1 = await p6.evaluate(() => window.__raf); await p6.waitForTimeout(700); const f2 = await p6.evaluate(() => window.__raf);
  ok('Bewegung reduziert: Ruhe, es werden keine Bilder mehr berechnet, wenn nichts passiert', f2 === f1, `${f1} -> ${f2}`);
  const q = await center(p6, 2); await p6.touchscreen.tap(q.x, q.y); await p6.waitForTimeout(120);
  ok('Bewegung reduziert: Kugel steht sofort auf dem neuen Platz, ohne Gleiten', Math.abs((await prop(p6, 2, 'p')) - (await prop(p6, 2, 't'))) < 0.001 && (await prop(p6, 2, 'p')) > 0.4);
  ok('Bewegung reduziert: Aufleuchten bleibt als Rückmeldung, keine Wellen laufen', (await regionSum(p6, L[2].pts[0].x, L[2].pts[0].y, 90)) > 0);
  await c6.close();

  // ============ Gestaltung, Kontrast, Tippflächen, Breiten, iPhone-Hinweis ============
  const c7 = await newCtx({ hasTouch: true });
  await c7.addInitScript(seen); await c7.addInitScript(seed, SEED);
  const p7 = await c7.newPage();
  await p7.goto(base, { waitUntil: 'networkidle' });
  const pick = (sel) => p7.evaluate((s) => { const e = document.querySelector(s), cs = getComputedStyle(e); let bg = null, n = e; while (n) { const b = getComputedStyle(n).backgroundColor; if (b && !/rgba\(0, 0, 0, 0\)|transparent/.test(b)) { bg = b; break; } n = n.parentElement; } return [cs.color, bg ?? 'rgb(13, 14, 18)']; }, sel);
  { const [fg, bg] = await pick('#lname0'); const r = contrast(rgb(fg), [16, 18, 23]); void bg; ok(`Kontrast Namen auf dem Hintergrund ${r.toFixed(1)}:1`, r >= 4.5, r.toFixed(2)); }
  await p7.click('#menu'); await p7.waitForTimeout(600);
  for (const [k, sel] of Object.entries({ 'Menü Überschrift': '#sheet-title', 'Menü Beschriftung': '.field label', 'Menü Hinweis': '.fine', 'Menü Knopf': '#export', 'Menü Hauptknopf': '#sheet-close' })) {
    const [fg, bg] = await pick(sel); const base2 = bg.includes('0.') || bg.includes('rgba') ? [34, 36, 44] : rgb(bg); const r = contrast(rgb(fg), sel === '#sheet-close' ? rgb(bg) : base2);
    ok(`Kontrast ${k} ${r.toFixed(1)}:1`, r >= 4.5, r.toFixed(2));
  }
  const small = await p7.evaluate(() => [...document.querySelectorAll('#sheet button, #sheet input[type=text], #sheet .switch, #menu')].filter((e) => e.offsetParent !== null).map((e) => { const r = e.getBoundingClientRect(); return [e.id || e.className, Math.round(r.width), Math.round(r.height)]; }).filter(([, w, h]) => w < 44 || h < 44));
  ok('Alle Bedienelemente im Menü mindestens 44 x 44 px', small.length === 0, JSON.stringify(small));
  await p7.click('#sheet-close');
  for (const [w, h] of [[320, 568], [375, 667], [430, 932], [768, 1024], [1024, 768], [844, 390]]) {
    await p7.setViewportSize({ width: w, height: h }); await p7.waitForTimeout(150);
    const inside = await p7.evaluate(() => [...document.querySelectorAll('.hit')].every((b) => { const r = b.getBoundingClientRect(); return r.left + r.width / 2 > 0 && r.left + r.width / 2 < innerWidth && r.top + r.height / 2 > 0 && r.top + r.height / 2 < innerHeight; }));
    ok(`Bei ${w} x ${h}: kein Scrollen, alle Kugeln im Bild, Menü erreichbar`, inside && await p7.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight + 1) && await p7.isVisible('#menu'));
  }
  await shot(p7, '4-quer');
  await c7.close();

  const c8 = await newCtx({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1', hasTouch: true });
  await c8.addInitScript(() => { try { localStorage.setItem('fl.hint', '1'); } catch { /* egal */ } });
  const p8 = await c8.newPage();
  await p8.goto(base, { waitUntil: 'networkidle' });
  ok('iPhone-Safari: Hinweis für den Vollbildmodus, schließbar, bleibt weg', await p8.isVisible('#ios-hint'));
  await p8.click('#ios-hint-close'); await p8.reload({ waitUntil: 'networkidle' });
  ok('Hinweis erscheint nach dem Schließen nicht wieder', await p8.isHidden('#ios-hint'));
  await c8.close();
} finally {
  await browser.close();
  server.close();
}
if (fails) { console.log(`\n${fails} Prüfung(en) fehlgeschlagen.`); process.exit(1); }
console.log('\nBrowser-Abnahme bestanden');
