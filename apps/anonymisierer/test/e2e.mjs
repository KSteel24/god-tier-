// Browser-Abnahme mit echtem Chromium (Playwright wird nur hierfür gebraucht, nicht von der App).
// Aufruf: node test/e2e.mjs   (optional SHOT_DIR=/pfad für Screenshots)
import { createRequire } from 'node:module';
import { startServer } from '../serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const SHOT = process.env.SHOT_DIR;
let fails = 0;
const ok = (name, cond, extra = '') => { console.log(`${cond ? 'ok   ' : 'FEHLER'} ${name}${cond ? '' : ' ' + extra}`); if (!cond) fails++; };

const SAMPLE = [
  'Sehr geehrter Herr Mustermann,',
  'Ihre Kundennummer: KD-48213977. Bitte überweisen Sie auf DE89 3704 0044 0532 0130 00.', // leak-ok
  'Rückfragen an info@example.com oder +49 170 1234567.', // leak-ok
  'Musterstraße 12, 10115 Berlin. Server 203.0.113.7.',
].join('\n');

const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const server = await startServer(0);
const base = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch();

try {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 1, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage();
  const foreign = [], errors = [];
  page.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('data:')) foreign.push(r.url()); });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));

  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForSelector('#offline:not([hidden])', { timeout: 10000 });
  ok('Offline-Hinweis erscheint nach Service-Worker-Start', true);

  // Leerer Zustand
  ok('leerer Zustand: Hinweis, Kopieren gesperrt', (await page.textContent('#summary')).includes('Füge einen Text ein') && await page.isDisabled('#copy'));

  // Erkennen
  await page.fill('#src', SAMPLE);
  await page.waitForFunction(() => document.querySelectorAll('#findings li').length >= 7);
  const out = await page.textContent('#out');
  ok('Ergebnis enthält Platzhalter', /<EMAIL_1>/.test(out) && /<IBAN_1>/.test(out) && /<NAME_1>/.test(out) && /<ADRESSE_1>/.test(out) && /<IP_1>/.test(out) && /<TELEFON_1>/.test(out) && /<NUMMER_1>/.test(out), out);
  ok('Ergebnis enthält keine Originaldaten', !/Mustermann|info@|DE89|KD-48213977|203\.0\.113\.7|Musterstraße|1234567/.test(out), out);

  // Abwählen
  await page.uncheck('#findings li:has-text("IP-Adresse") input');
  ok('Abgewählte Angabe bleibt sichtbar', (await page.textContent('#out')).includes('203.0.113.7'));
  await page.check('#findings li:has-text("IP-Adresse") input');
  ok('Wieder angewählt, wieder ersetzt', !(await page.textContent('#out')).includes('203.0.113.7'));

  // Kopieren und Merkliste
  await page.click('#copy');
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  ok('Zwischenablage enthält den bereinigten Text', clip === (await page.textContent('#out')) && clip.includes('<EMAIL_1>'));
  const stored = await page.evaluate(() => sessionStorage.getItem('anon.vault'));
  ok('Merkliste liegt nur in der Sitzung', !!stored && JSON.parse(stored).byPh['<NAME_1>'] === 'Mustermann');
  ok('Nichts in localStorage außer den eigenen Begriffen', await page.evaluate(() => Object.keys(localStorage).every((k) => k === 'anon.terms')));

  // Zurückholen, auch nach Neuladen
  await page.reload({ waitUntil: 'networkidle' });
  await page.click('#t-restore');
  ok('Merkliste überlebt Neuladen', (await page.textContent('#vaultinfo')).includes('7 Platzhalter'), await page.textContent('#vaultinfo'));
  await page.fill('#ai', 'Antwort an <NAME_1>: bitte <IBAN_1> prüfen. Unbekannt: <EMAIL_9>.');
  await page.click('#do-restore');
  const restored = await page.textContent('#restored');
  ok('Echte Angaben kommen zurück', restored.includes('Mustermann') && restored.includes('DE89 3704 0044 0532 0130 00'), restored); // leak-ok: Muster-IBAN bzw. Testwert
  ok('Unbekannter Platzhalter wird gemeldet', (await page.textContent('#restore-summary')).includes('<EMAIL_9>'));

  // Eingeschleuste Zeichen werden nie als HTML gelesen
  await page.click('#t-protect');
  await page.fill('#src', '<img src=x onerror="document.title=\'x\'"> <script>document.title="x"</script> a@example.com'); // leak-ok
  await page.waitForFunction(() => document.querySelector('#out').textContent.includes('<EMAIL_'));
  ok('HTML im Text bleibt Text (kein img, kein script, Titel unverändert)', await page.evaluate(() => !document.querySelector('#out img, #findings img, #out script') && document.title === 'Anonymisierer'));

  // Markierte Stelle ersetzen
  await page.fill('#src', 'Treffen mit Zebra Quartz am Montag.');
  await page.waitForFunction(() => document.querySelector('#summary').textContent.includes('Nichts Auffälliges'));
  await page.evaluate(() => { const t = document.getElementById('src'); t.focus(); t.setSelectionRange(12, 24); document.dispatchEvent(new Event('selectionchange')); });
  ok('Knopf für markierte Stelle wird aktiv', await page.isEnabled('#manual'));
  await page.click('#manual');
  ok('Markierte Stelle wird ersetzt', (await page.textContent('#out')).includes('<TEXT_1>') && !(await page.textContent('#out')).includes('Zebra Quartz'), await page.textContent('#out'));

  // Eigene Begriffe
  await page.click('#t-more');
  await page.fill('#terms', 'Montag');
  await page.waitForTimeout(500);
  await page.click('#t-protect');
  ok('Eigene Begriffe wirken', /<NAME_\d+>/.test(await page.textContent("#out")), await page.textContent("#out"));

  // Große Eingabe
  const big = (SAMPLE + '\n').repeat(2000);
  const t0 = Date.now();
  await page.evaluate((v) => { const t = document.getElementById('src'); t.value = v; t.dispatchEvent(new Event('input')); }, big);
  await page.waitForFunction(() => document.querySelector('#summary').textContent.includes('gefunden'), null, { timeout: 15000 });
  ok(`Große Eingabe (${big.length} Zeichen, 14000 Treffer) in unter 5 s`, Date.now() - t0 < 5000, `${Date.now() - t0} ms`);
  await page.fill('#src', SAMPLE);
  await page.waitForFunction(() => document.querySelectorAll('#findings li').length >= 7);

  // Offline
  await ctx.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.fill('#src', 'Mail an x@example.com'); // leak-ok
  await page.waitForFunction(() => document.querySelector('#out').textContent.includes('<EMAIL_'));
  ok('Funktioniert ohne Netz nach Neuladen', true);
  await ctx.setOffline(false);

  // Handy-Maße
  const m = await page.evaluate(() => {
    const small = [...document.querySelectorAll('button:not([disabled]), [role=tab], .findings label, textarea')].filter((e) => e.offsetParent).map((e) => { const r = e.getBoundingClientRect(); return { id: e.id || e.textContent.slice(0, 20), h: Math.round(r.height), w: Math.round(r.width) }; }).filter((x) => x.h < 44 || x.w < 44);
    return { small, overflow: document.documentElement.scrollWidth - innerWidth, font: parseFloat(getComputedStyle(document.getElementById('src')).fontSize) };
  });
  ok('Alle Bedienelemente mindestens 44 px', m.small.length === 0, JSON.stringify(m.small));
  ok('Kein seitliches Scrollen bei 375 px', m.overflow <= 0, String(m.overflow));
  ok('Eingabefelder mindestens 16 px (kein Zoom auf dem iPhone)', m.font >= 16, String(m.font));
  if (SHOT) await page.screenshot({ path: `${SHOT}/375-hell.png`, fullPage: true });

  // Tastatur: Reiter per Pfeiltaste, sichtbarer Fokus
  await page.focus('#t-protect');
  await page.keyboard.press('ArrowRight');
  ok('Reiterwechsel per Pfeiltaste', await page.evaluate(() => document.getElementById('t-restore').getAttribute('aria-selected') === 'true' && !document.getElementById('p-restore').hidden));
  await page.click('#t-protect');

  // Kontrast hell und dunkel
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: scheme });
    const c = await page.evaluate(() => {
      const rgb = (s) => s.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number);
      const bgOf = (e) => { let n = e; while (n) { const b = getComputedStyle(n).backgroundColor; if (!/rgba\(.*, 0\)|transparent/.test(b)) return b; n = n.parentElement; } return 'rgb(255,255,255)'; };
      const pair = (sel) => { const e = document.querySelector(sel); return [rgb(getComputedStyle(e).color), rgb(bgOf(e))]; };
      return { Text: pair('#out'), Gedämpft: pair('.sub'), Platzhalter: pair('.ph'), Hauptknopf: pair('#copy'), Reiter: pair('#t-protect'), Markiert: pair('.findings mark'), Warnknopf: (document.querySelector('#t-more').click(), pair('#wipe')) };
    });
    for (const [k, [fg, bg]] of Object.entries(c)) { const r = contrast(fg, bg); ok(`Kontrast ${k} (${scheme}) ${r.toFixed(1)}:1`, r >= 4.5, r.toFixed(2)); }
    await page.click('#t-protect');
    if (SHOT) await page.screenshot({ path: `${SHOT}/375-${scheme}.png`, fullPage: true });
  }

  // Löschen
  await page.click('#t-more');
  await page.click('#wipe');
  ok('Löschen leert Merkliste und Felder', await page.evaluate(() => sessionStorage.getItem('anon.vault') === null && document.getElementById('src').value === ''));

  // Desktop
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.click('#t-protect');
  await page.fill('#src', SAMPLE);
  await page.waitForFunction(() => document.querySelectorAll('#findings li').length >= 7);
  if (SHOT) await page.screenshot({ path: `${SHOT}/1440.png`, fullPage: true });
  ok('Desktop: Inhalt bleibt lesbar schmal (max 720 px)', await page.evaluate(() => document.querySelector('main').getBoundingClientRect().width <= 720));

  ok('Keine Verbindung zu Fremdadressen', foreign.length === 0, foreign.join(', '));
  ok('Keine Konsolenfehler, keine CSP-Verstöße', errors.length === 0, errors.join(' | '));
} finally {
  await browser.close();
  server.close();
}
console.log(fails === 0 ? 'Browser-Abnahme bestanden' : `Browser-Abnahme FEHLGESCHLAGEN (${fails})`);
process.exit(fails ? 1 : 0);
