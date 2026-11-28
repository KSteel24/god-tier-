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

// Wer die App schon kennt: Einführung und iPhone-Hinweis wurden bereits gesehen
const seen = () => { try { localStorage.setItem('anon.onboarded', '1'); localStorage.setItem('anon.iosHint', '1'); } catch { /* egal */ } };

const server = await startServer(0);
const base = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch();

// Text eingeben und ins Dokument wechseln (Prüfen)
async function put(page, text) {
  if (await page.isVisible('#doc')) await page.click('#edit');
  await page.fill('#src', text);
  await page.click('#go');
  await page.waitForSelector('#doc:not([hidden])');
}
const result = (page) => page.getAttribute('#doc', 'data-result');

try {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 1, permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.addInitScript(seen);
  const page = await ctx.newPage();
  const foreign = [], errors = [];
  page.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('data:')) foreign.push(r.url()); });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));

  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForSelector('#offline:not([hidden])', { timeout: 10000 });
  ok('Offline-Hinweis erscheint nach Service-Worker-Start', true);

  // Leerer Zustand: erste Handlung ist Einfügen
  ok('leerer Zustand: Hinweis, Einfügen ist Hauptaktion, Prüfen gesperrt',
    (await page.textContent('#summary')).includes('Füge einen Text ein') && await page.isDisabled('#go')
    && await page.evaluate(() => document.getElementById('paste').classList.contains('primary')));

  ok('Leerer Zustand zeigt die kleine Szene (Marker, Balken, Stempel)', await page.isVisible('#hero') && (await page.locator('#hero .a-bar').count()) === 1);
  ok('Szene läuft als Endlosschleife', await page.evaluate(() => { const a = getComputedStyle(document.querySelector('#hero .a-bar')); return a.animationName !== 'none' && a.animationIterationCount === 'infinite'; }));

  // Hauptweg auf dem iPhone: Einfügen aus der Zwischenablage
  await page.evaluate((t) => navigator.clipboard.writeText(t), SAMPLE);
  await page.click('#paste');
  await page.waitForSelector('#doc:not([hidden])');
  ok('Beim Öffnen ziehen die Marker ein, die Szene verschwindet', await page.evaluate(() => document.getElementById('doc').classList.contains('enter')) && await page.isHidden('#hero'));
  ok('Einfügen aus Zwischenablage zeigt sofort das Dokument', (await page.locator('#doc .hit').count()) === 7, String(await page.locator('#doc .hit').count()));
  ok('Dokument zeigt das Original unverändert', (await page.textContent('#doc')) === SAMPLE);
  ok('Aktenkopf: Aktenzeichen und Sicherheitsstufe STRENG GEHEIM (IBAN im Text)', /^AKTE AZ \d{2}-\d{4}-\d{2}$/.test(await page.textContent('#az')) && (await page.textContent('#level')) === 'STUFE STRENG GEHEIM' && (await page.getAttribute('#paper', 'data-level')) === 'STRENG GEHEIM', `${await page.textContent('#az')} | ${await page.textContent('#level')}`);
  ok('Selbstvernichtungs-Zähler läuft (Standard 60 Minuten)', /Vernichtung in (59|60) Min/.test(await page.textContent('#ttlbadge')), await page.textContent('#ttlbadge'));
  const pre = await result(page);
  ok('Vorschau-Ergebnis hat Platzhalter, keine Originaldaten',
    /<EMAIL_1>/.test(pre) && /<IBAN_1>/.test(pre) && /<NAME_1>/.test(pre) && /<ADRESSE_1>/.test(pre) && /<IP_1>/.test(pre) && /<TELEFON_1>/.test(pre) && /<NUMMER_1>/.test(pre)
    && !/Mustermann|info@|DE89|KD-48213977|203\.0\.113\.7|Musterstraße|1234567/.test(pre), pre);

  // Antippen im Dokument und Liste
  await page.click('.hit:has-text("203.0.113.7")');
  ok('Tipp auf gelbe Stelle lässt sie sichtbar', (await page.locator('.hit.skipped').count()) === 1 && (await result(page)).includes('203.0.113.7'));
  await page.click('.hit:has-text("203.0.113.7")');
  ok('Zweiter Tipp schwärzt sie wieder', (await page.locator('.hit.skipped').count()) === 0 && !(await result(page)).includes('203.0.113.7'));
  await page.click('#details summary');
  await page.uncheck('#findings li:has-text("IP-Adresse") input');
  ok('Liste (Tastaturweg) wirkt auf das Dokument', (await page.locator('.hit.skipped').count()) === 1);
  await page.check('#findings li:has-text("IP-Adresse") input');
  await page.click('.w:text-is("Bitte")');
  ok('Tipp auf Wort schwärzt es zusätzlich', (await page.locator('#doc .hit').count()) === 8 && (await result(page)).includes('<TEXT_1>') && (await page.textContent('#toast')).includes('mitgeschwärzt'));

  // Stift: mit gedrückter Maus (= Finger) über zwei Wörter ziehen
  await page.click('#pen');
  ok('Stift lässt sich einschalten', (await page.getAttribute('#pen', 'aria-pressed')) === 'true' && await page.evaluate(() => document.getElementById('doc').classList.contains('pen')));
  const a = await page.locator('.w:text-is("Rückfragen")').boundingBox();
  const b = await page.locator('.w:text-is("an")').boundingBox();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move((a.x + b.x) / 2 + 4, a.y + a.height / 2, { steps: 4 });
  await page.evaluate(() => document.querySelector('.w.inked') && 0);
  ok('Beim Ziehen färbt sich das Wort sofort schwarz', (await page.locator('.w.inked').count()) >= 1);
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 4 });
  await page.mouse.up();
  ok('Stift schwärzt die ganze Wortfolge als eine Stelle', (await page.locator('#doc .hit.inked').count()) >= 2 && (await result(page)).includes('<TEXT_2>') && !(await result(page)).includes('Rückfragen an'), await result(page));
  ok('Selbst Geschwärztes ist schwarz, Vorschläge bleiben gelb', (await page.locator('.hit.inked').count()) === 2 && (await page.locator('.hit:not(.inked):not(.skipped)').count()) === 7);
  await page.click('#pen');

  // Schwärzen und kopieren
  await page.click('#go');
  await page.waitForSelector('#doc .chip');
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  ok('Zwischenablage enthält den geschwärzten Text', clip === (await result(page)) && clip.includes('<EMAIL_1>') && clip.includes('<TEXT_1>') && clip.includes('<TEXT_2>'));
  ok('Dokument zeigt jetzt Balken statt Angaben', (await page.locator('#doc .chip').count()) === 9 && (await page.locator('#doc .hit').count()) === 0 && (await page.textContent('#doc')) === clip);
  await page.waitForSelector('#stamp:not([hidden])');
  await page.waitForTimeout(600);
  ok('Stempel verdeckt keinen Balken und keinen Text', await page.evaluate(() => {
    const st = document.getElementById('stamp').getBoundingClientRect();
    const hit = (r) => !(r.right < st.left + 6 || r.left > st.right - 6 || r.bottom < st.top + 6 || r.top > st.bottom - 6);
    const docEnd = document.getElementById('doc'); const range = document.createRange(); range.selectNodeContents(docEnd);
    return ![...range.getClientRects()].some(hit);
  }));
  ok('Stufe nach dem Schwärzen: STRENG GEHEIM → OFFEN', (await page.textContent('#level')) === 'STUFE STRENG GEHEIM → OFFEN' && (await page.getAttribute('#paper', 'data-level')) === 'OFFEN', await page.textContent('#level'));
  ok('Stempel GESCHWÄRZT mit Anzahl', /GESCHWÄRZT\s+9 Stellen/.test(await page.textContent('#stamp')), await page.textContent('#stamp'));
  ok('Knöpfe wechseln: Erneut kopieren und Zurück zum Prüfen', (await page.textContent('#go')) === 'Erneut kopieren' && await page.isVisible('#back'));
  const stored = await page.evaluate(() => sessionStorage.getItem('anon.vault'));
  ok('Merkliste liegt nur in der Sitzung', !!stored && JSON.parse(stored).byPh['<NAME_1>'] === 'Mustermann');
  ok('Im dauerhaften Speicher liegen nur Einstellungen, nie Inhalte', await page.evaluate(() => Object.keys(localStorage).every((k) => ['anon.terms', 'anon.ttl', 'anon.onboarded', 'anon.iosHint'].includes(k)) && !Object.values(localStorage).join('').includes('Mustermann')));
  if (SHOT) await page.screenshot({ path: `${SHOT}/375-geschwaerzt.png`, fullPage: true });
  await page.click('#back');
  ok('Zurück zum Prüfen zeigt wieder die Markierungen und versteckt den Stempel', (await page.locator('#doc .hit').count()) === 9 && await page.isHidden('#stamp'));
  await page.click('#go');
  await page.waitForSelector('#doc .chip');

  // Zurückholen, auch nach Neuladen
  await page.reload({ waitUntil: 'networkidle' });
  await page.click('#t-restore');
  ok('Merkliste überlebt Neuladen', (await page.textContent('#vaultinfo')).includes('9 Platzhalter'), await page.textContent('#vaultinfo'));
  await page.fill('#ai', 'Antwort an <NAME_1>: bitte <IBAN_1> prüfen. Unbekannt: <EMAIL_9>.');
  ok('Vorab-Hinweis nennt erkannte und unbekannte Platzhalter', /2 Platzhalter erkannt/.test(await page.textContent('#restore-summary')) && (await page.textContent('#restore-summary')).includes('<EMAIL_9>'), await page.textContent('#restore-summary'));
  await page.click('#do-restore');
  await page.waitForSelector('#rdoc:not([hidden])');
  const restored = await page.getAttribute('#rdoc', 'data-text');
  ok('Echte Angaben kommen zurück', restored.includes('Mustermann') && restored.includes('DE89 3704 0044 0532 0130 00'), restored); // leak-ok: Muster-IBAN
  ok('Aufgedeckte Stellen markiert, Unbekanntes bleibt als Balken markiert', (await page.locator('#rdoc .val').count()) === 2 && (await page.locator('#rdoc .chip.unknown').count()) === 1);
  await page.waitForSelector('#rstamp:not([hidden])');
  ok('Stempel ENTSCHLÜSSELT', /ENTSCHLÜSSELT\s+2 Stellen/.test(await page.textContent('#rstamp')), await page.textContent('#rstamp'));
  await page.waitForTimeout(1500);   // Entschlüsselung abwarten
  ok('Nach der Entschlüsselung steht der echte Text da', (await page.textContent('#rdoc')) === restored, await page.textContent('#rdoc'));
  ok('Textfeld macht dem Ergebnis Platz', await page.isHidden('#ai') && (await page.textContent('#do-restore')) === 'Ergebnis kopieren');
  await page.click('#do-restore');
  ok('Ergebnis kopieren legt den Text in die Zwischenablage', (await page.evaluate(() => navigator.clipboard.readText())) === restored);
  if (SHOT) await page.screenshot({ path: `${SHOT}/375-zurueck.png`, fullPage: true });
  await page.click('#r-edit');
  ok('Bearbeiten bringt das Textfeld zurück', await page.isVisible('#ai'));

  // Einfügen in Zurückholen aus der Zwischenablage
  await page.evaluate(() => navigator.clipboard.writeText('Hallo <NAME_1>'));
  await page.click('#paste-ai');
  await page.waitForSelector('#rdoc:not([hidden])');
  ok('Einfügen bei Zurückholen deckt sofort auf', (await page.getAttribute('#rdoc', 'data-text')) === 'Hallo Mustermann');
  await page.click('#t-protect');

  // Eingeschleuste Zeichen werden nie als HTML gelesen
  await put(page, '<img src=x onerror="document.title=\'x\'"> <script>document.title="x"</script> a@example.com'); // leak-ok
  ok('HTML im Text bleibt Text (kein img, kein script, Titel unverändert)', await page.evaluate(() => !document.querySelector('#doc img, #doc script, #findings img') && document.title === 'Anonymisierer'));

  // Angriffsmuster: nichts davon darf als HTML, Skript oder Navigation ankommen
  let dialogs = 0;
  page.on('dialog', (d) => { dialogs++; d.dismiss(); });
  const payloads = ['"><img src=x onerror=alert(1)>', '<svg onload=alert(1)>', '</script><script>alert(1)</script>', '<a href="javascript:alert(1)">x</a>', '<iframe srcdoc="<script>alert(1)</script>">', '<style>*{display:none}</style>', '{{constructor.constructor("alert(1)")()}}', '<__proto__>_1 <constructor_1> $& $1 \\1'];
  for (const pl of payloads) {
    await put(page, `${pl} a@example.com`); // leak-ok
    const bad = await page.evaluate(() => document.querySelectorAll('#doc img, #doc svg, #doc script, #doc iframe, #doc a, #doc style, #findings img, #findings a').length);
    if (bad) ok(`Angriffsmuster bleibt Text: ${pl.slice(0, 30)}`, false, `${bad} Fremdelemente`);
  }
  await page.waitForTimeout(300);
  ok(`${payloads.length} Angriffsmuster bleiben Text: keine Fremdelemente, kein Dialog, Seite unverändert`, dialogs === 0 && (await page.title()) === 'Anonymisierer' && await page.evaluate(() => getComputedStyle(document.body).display !== 'none'));

  // Platzhalter im Originaltext werden nicht verfälscht
  await put(page, 'Siehe <NAME_1> und Herr Mustermann.');
  ok('Platzhalter im Originaltext kollidiert nicht (der echte Name bekommt NAME_2 oder höher)', !(await result(page)).includes('Herr <NAME_1>') && (await result(page)).startsWith('Siehe <NAME_1> und Herr <NAME_'), await result(page));

  // Eigene Begriffe
  await page.click('#t-more');
  await page.fill('#terms', 'Montag');
  await page.waitForTimeout(500);
  await page.click('#t-protect');
  await put(page, 'Treffen mit Zebra Quartz am Montag.');
  ok('Eigene Begriffe wirken', (await page.locator('#doc .hit:has-text("Montag")').count()) === 1 && /<NAME_\d+>/.test(await result(page)), await result(page));

  // Große Eingabe: Prüfen und Schwärzen
  await page.click('#edit');
  const big = (SAMPLE + '\n').repeat(2000);
  await page.evaluate((v) => { const t = document.getElementById('src'); t.value = v; t.dispatchEvent(new Event('input')); }, big);
  let t0 = Date.now();
  await page.click('#go');
  await page.waitForSelector('#doc .hit', { timeout: 20000 });
  const tReview = Date.now() - t0;
  t0 = Date.now();
  await page.click('#go');
  await page.waitForSelector('#doc .chip', { timeout: 20000 });
  const tCover = Date.now() - t0;
  ok(`Große Eingabe (${big.length} Zeichen, 14000 Treffer): Prüfen ${tReview} ms, Schwärzen ${tCover} ms, je unter 5 s`, tReview < 5000 && tCover < 5000);

  // Offline
  await ctx.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await put(page, 'Mail an x@example.com'); // leak-ok
  ok('Funktioniert ohne Netz nach Neuladen', (await result(page)).includes('<EMAIL_'));
  await ctx.setOffline(false);

  // Handy-Maße (Fließtext-Elemente sind vom Mindestmaß ausgenommen)
  await page.click('#edit');
  const m = await page.evaluate(() => {
    const small = [...document.querySelectorAll('button:not([disabled]), [role=tab], .findings label, textarea, summary')]
      .filter((e) => e.offsetParent && !e.closest('#doc')).map((e) => { const r = e.getBoundingClientRect(); return { id: e.id || e.textContent.slice(0, 20), h: Math.round(r.height), w: Math.round(r.width) }; })
      .filter((x) => x.h < 44 || x.w < 44);
    return { small, overflow: document.documentElement.scrollWidth - innerWidth, font: parseFloat(getComputedStyle(document.getElementById('src')).fontSize) };
  });
  ok('Alle Bedienelemente mindestens 44 px', m.small.length === 0, JSON.stringify(m.small));
  ok('Kein seitliches Scrollen bei 375 px', m.overflow <= 0, String(m.overflow));
  ok('Eingabefelder mindestens 16 px (kein Zoom auf dem iPhone)', m.font >= 16, String(m.font));

  // Tastatur: Reiter per Pfeiltaste
  await page.focus('#t-protect');
  await page.keyboard.press('ArrowRight');
  ok('Reiterwechsel per Pfeiltaste', await page.evaluate(() => document.getElementById('t-restore').getAttribute('aria-selected') === 'true' && !document.getElementById('p-restore').hidden));
  await page.click('#t-protect');

  // Tastatur im Dokument: Stelle mit Enter umschalten, Fokus bleibt
  await put(page, SAMPLE);
  await page.focus('.hit:has-text("info@example.com")');
  await page.keyboard.press('Enter');
  ok('Tastatur: Enter schaltet Stelle um und behält den Fokus', (await page.locator('.hit.skipped').count()) === 1 && await page.evaluate(() => document.activeElement?.classList.contains('hit') && document.activeElement.textContent.includes('info@')));
  await page.keyboard.press('Enter');

  // Kontrast hell und dunkel, im Prüfen- und im Balken-Zustand (vorher ein Wort selbst schwärzen, damit Edding sichtbar ist)
  await page.click('.w:text-is("Bitte")');
  await page.waitForSelector('.hit.inked');
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: scheme });
    if (await page.isVisible('#back')) await page.click('#back');
    const pick = (sel) => page.evaluate((s) => {
      const rgb = (x) => x.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number);
      const bgOf = (e) => { let n = e; while (n) { const b = getComputedStyle(n).backgroundColor; if (!/rgba\(.*, 0\)|transparent/.test(b)) return b; n = n.parentElement; } return 'rgb(255,255,255)'; };
      const e = document.querySelector(s); return [rgb(getComputedStyle(e).color), rgb(bgOf(e))];
    }, sel);
    const c = { Titel: await pick('h1'), Aktenkopf: await pick('#az'), Stufe: await pick('#level'), Text: await pick('#doc'), 'Gedämpft auf Schreibtisch': await pick('.sub'), 'Gedämpft auf Ordner': await pick('#summary'), Markierung: await pick('.hit:not(.skipped):not(.inked)'), Edding: await pick('.hit.inked'), Hauptknopf: await pick('#go'), 'Reiter gewählt': await pick('#t-protect'), 'Reiter ungewählt': await pick('#t-restore') };
    await page.click('#go');
    await page.waitForSelector('#doc .chip');
    await page.waitForTimeout(500);
    c.Balken = await pick('#doc .chip');
    c.Stempel = await pick('#stamp');
    for (const [k, [fg, bg]] of Object.entries(c)) { const r = contrast(fg, bg); ok(`Kontrast ${k} (${scheme}) ${r.toFixed(1)}:1`, r >= 4.5, r.toFixed(2)); }
    if (SHOT) await page.screenshot({ path: `${SHOT}/375-${scheme}.png`, fullPage: true });
  }

  // Löschen
  await page.click('#t-more');
  const wipeContrast = contrast(...(await page.evaluate(() => { const rgb = (x) => x.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number); const e = document.getElementById('wipe'); return [rgb(getComputedStyle(e).color), rgb(getComputedStyle(e).backgroundColor)]; })));
  ok(`Kontrast Löschen-Knopf ${wipeContrast.toFixed(1)}:1`, wipeContrast >= 4.5);
  await page.click('#wipe');
  await page.waitForFunction(() => sessionStorage.getItem('anon.vault') === null && document.getElementById('src').value === '', null, { timeout: 5000 });
  ok('Akte vernichten leert Merkliste und Felder, Eingabe ist wieder offen', await page.evaluate(() => sessionStorage.getItem('anon.vault') === null && document.getElementById('src').value === '' && !document.getElementById('src').hidden));

  // Sicherheitsstufe nach dem Schwärzen, wenn etwas sichtbar bleibt
  await page.click('#t-protect');
  await put(page, 'Konto DE89 3704 0044 0532 0130 00 und a@example.com'); // leak-ok
  await page.click('.hit:has-text("DE89")');
  await page.click('#go');
  await page.waitForSelector('#doc .chip');
  ok('Bleibt die IBAN sichtbar, bleibt die Stufe STRENG GEHEIM (kein Pfeil)', (await page.textContent('#level')) === 'STUFE STRENG GEHEIM' && (await page.getAttribute('#paper', 'data-level')) === 'STRENG GEHEIM', await page.textContent('#level'));
  await page.click('#back');

  // Aktenvernichter über den Knopf beim Zurückholen
  await page.click('#go');
  await page.waitForSelector('#doc .chip');
  await page.click('#t-restore');
  await page.evaluate(() => navigator.clipboard.writeText('Hallo <EMAIL_1>'));
  await page.click('#paste-ai');
  await page.waitForSelector('#rpaper:not([hidden])');
  ok('Knopf Akte vernichten erscheint erst nach dem Aufdecken', await page.isVisible('#r-destroy'));
  await page.click('#do-restore');   // Ergebnis kopieren: jetzt liegen echte Daten in der Zwischenablage
  ok('Zwischenablage enthält die echten Daten', (await page.evaluate(() => navigator.clipboard.readText())).includes('@'));
  await page.click('#r-destroy');
  await page.waitForSelector('#rpaper.shred', { state: 'attached', timeout: 2000 });
  await page.waitForSelector('.shreds .strip', { state: 'attached', timeout: 2000 });
  ok('Aktenvernichter: 16 Streifen fallen, keine doppelten Kennungen', await page.evaluate(() => document.querySelectorAll('.shreds .strip').length === 16 && document.querySelectorAll('#rdoc').length === 1 && document.querySelectorAll('[id]').length === new Set([...document.querySelectorAll('[id]')].map((e) => e.id)).size));
  ok('Jeder Streifen fällt anders (Verzögerung, Drehung, Versatz)', await page.evaluate(() => { const v = (n) => new Set([...document.querySelectorAll('.shreds .strip')].map((e) => e.style.getPropertyValue(n))).size; return v('--d') > 8 && v('--r') > 8 && v('--x') > 8; }));
  await page.waitForFunction(() => sessionStorage.getItem('anon.vault') === null && document.getElementById('ai').value === '' && !document.getElementById('ai').hidden, null, { timeout: 5000 });
  ok('Danach ist alles vernichtet und das Eingabefeld wieder offen', true);
  ok('Echte Daten sind auch aus der Zwischenablage verschwunden', (await page.evaluate(() => navigator.clipboard.readText())).trim() === '');

  // Selbstvernichtung nach Pause
  await page.click('#t-more');
  await page.selectOption('#ttl', '15');
  await page.click('#t-protect');
  await put(page, SAMPLE);
  ok('Zähler zeigt die gewählte Pause (15 Minuten)', /Vernichtung in (14|15) Min/.test(await page.textContent('#ttlbadge')), await page.textContent('#ttlbadge'));
  await page.click('#go');
  await page.waitForSelector('#doc .chip');
  await page.evaluate(() => { sessionStorage.setItem('anon.deadline', String(Date.now() - 1000)); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForSelector('#paper.shred', { state: 'attached', timeout: 2000 });
  ok('Nach Ablauf der Pause schreddert sich die Akte von selbst', true);
  await page.waitForFunction(() => sessionStorage.getItem('anon.vault') === null && document.getElementById('src').value === '', null, { timeout: 5000 });
  ok('Selbstvernichtung: Merkliste und Text sind weg, Hinweis erscheint', (await page.textContent('#toast')).includes('Selbstvernichtung'), await page.textContent('#toast'));
  await page.click('#t-more');
  await page.selectOption('#ttl', '0');
  await page.click('#t-protect');
  await put(page, SAMPLE);
  ok('Auf "Nie" gestellt verschwindet der Zähler', await page.isHidden('#ttlbadge'));

  // App-Rahmen: Metadaten, Startbilder und Symbole sind wirklich erreichbar
  const metaUrls = await page.evaluate(() => ({
    links: [...document.querySelectorAll('link[rel="apple-touch-startup-image"], link[rel="apple-touch-icon"], link[rel="manifest"], link[rel="icon"]')].map((l) => l.href),
    manifest: document.querySelector('link[rel="manifest"]').href,
  }));
  const metaBad = []; let pngs = 0;
  for (const u of metaUrls.links) { const r = await ctx.request.get(u); if (!r.ok()) metaBad.push(`${r.status()} ${u}`); else if ((r.headers()['content-type'] || '').includes('png')) pngs++; }
  const mf = await (await ctx.request.get(metaUrls.manifest)).json();
  for (const i of mf.icons) { const r = await ctx.request.get(new URL(i.src, metaUrls.manifest).href); if (!r.ok()) metaBad.push(`${r.status()} ${i.src}`); }
  ok(`Manifest, Symbole und alle ${pngs - 2} Startbilder sind erreichbar (kein 404)`, metaBad.length === 0 && pngs === 20 && mf.id === './', JSON.stringify({ metaBad, pngs, id: mf.id }));
  ok('Statusleiste und Seitenfarbe folgen dem Hell- und Dunkelmodus', await page.evaluate(() => [...document.querySelectorAll('meta[name="theme-color"]')].map((m) => m.media).join() === '(prefers-color-scheme: light),(prefers-color-scheme: dark)'));

  // Zugänglichkeit im gerenderten Zustand: Namen, Landmarken, Fokus
  const a11y = await page.evaluate(() => {
    const name = (e) => e.getAttribute('aria-label') || (e.labels?.[0]?.textContent) || e.textContent.trim() || document.getElementById(e.getAttribute('aria-labelledby') || '')?.textContent || '';
    const unnamed = [...document.querySelectorAll('button, [role=tab], input, textarea, select, summary')].filter((e) => !name(e).trim()).map((e) => e.id || e.tagName);
    return { unnamed, header: !!document.querySelector('header'), main: !!document.querySelector('main'), h1: document.querySelectorAll('h1').length, lang: document.documentElement.lang, live: document.querySelectorAll('[role=status]').length };
  });
  ok('Zugänglichkeit: jedes Bedienelement hat einen Namen, Landmarken, genau eine Hauptüberschrift, Sprache de', a11y.unnamed.length === 0 && a11y.header && a11y.main && a11y.h1 === 1 && a11y.lang === 'de' && a11y.live >= 3, JSON.stringify(a11y));
  await page.evaluate(() => { document.documentElement.style.fontSize = '24px'; });
  const grown = await page.evaluate(() => ['h1', '.sub', '#summary', '#src', '.btn', '.tabs [role=tab]'].map((q) => parseFloat(getComputedStyle(document.querySelector(q)).fontSize)));
  await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
  ok('Schrift wächst mit der Systemgröße: bei 24 px Basis sind alle Texte mindestens 20 px', grown.every((v) => v >= 20), grown.join(', '));

  // Tastenkürzel: Strg+Enter löst die Hauptaktion aus
  await put(page, SAMPLE);
  await page.keyboard.press('Control+Enter');
  await page.waitForSelector('#doc .chip');
  ok('Strg+Enter schwärzt und kopiert (Hauptaktion per Tastatur)', (await page.textContent('#go')) === 'Erneut kopieren');
  await page.click('#back');

  // Fehlerfänger: ruhiger Hinweis, keine Inhalte
  await page.evaluate(() => window.dispatchEvent(new ErrorEvent('error', { message: 'GEHEIM-INHALT', error: new Error('GEHEIM-INHALT') })));
  const tmsg = await page.textContent('#toast');
  ok('Unerwarteter Fehler: ruhiger Hinweis ohne Inhalte', tmsg.includes('schiefgelaufen') && !tmsg.includes('GEHEIM'), tmsg);
  errors.length = 0;   // der absichtlich ausgelöste Fehler zählt nicht

  // Update-Hinweis: nach dem Neuladen steht ein Service Worker, ein Wechsel meldet die neue Version
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('#offline:not([hidden])');
  ok('Update-Hinweis ist anfangs unsichtbar', await page.isHidden('#update'));
  await page.evaluate(() => navigator.serviceWorker.dispatchEvent(new Event('controllerchange')));
  ok('Neue Version: Hinweis mit Neu-laden-Knopf', await page.isVisible('#update') && await page.isVisible('#update-reload'));

  // Einführung beim ersten Start (frischer Kontext ohne "kenne ich schon")
  const fctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
  const fp = await fctx.newPage();
  await fp.goto(base, { waitUntil: 'networkidle' });
  ok('Erster Start: Einführung öffnet sich als Dialog mit drei Schritten und Datenschutzzusage', await fp.evaluate(() => { const d = document.getElementById('onboarding'); return d.open && d.querySelectorAll('.steps li').length === 3 && d.textContent.includes('Nichts wird gesendet'); }));
  ok('Dialog ist modal: Hintergrund ist nicht bedienbar', await fp.evaluate(() => document.getElementById('onboarding').matches(':modal')));
  await fp.click('#ob-start');
  ok('Los geht\'s schließt die Einführung', await fp.evaluate(() => !document.getElementById('onboarding').open));
  await fp.reload({ waitUntil: 'networkidle' });
  ok('Beim zweiten Start bleibt sie zu', await fp.evaluate(() => !document.getElementById('onboarding').open));
  await fp.click('#help');
  ok('Hilfe-Knopf öffnet sie wieder', await fp.evaluate(() => document.getElementById('onboarding').open));
  await fp.keyboard.press('Escape');
  ok('Escape schließt sie (Tastatur)', await fp.evaluate(() => !document.getElementById('onboarding').open));
  await fp.click('#t-more'); await fp.click('#help2');
  ok('Auch unter Mehr gibt es den Weg zur Einführung', await fp.evaluate(() => document.getElementById('onboarding').open));
  await fctx.close();

  // iPhone-Hinweis nur auf iOS im Browser, einmal wegklicken genügt
  const ictx = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1' });
  await ictx.addInitScript(() => { try { if (!localStorage.getItem('anon.onboarded')) localStorage.setItem('anon.onboarded', '1'); } catch { /* egal */ } });
  const ip = await ictx.newPage();
  await ip.goto(base, { waitUntil: 'networkidle' });
  ok('iPhone im Browser: Hinweis "Zum Home-Bildschirm" erscheint', await ip.isVisible('#ios-hint') && (await ip.textContent('#ios-hint')).includes('Home-Bildschirm'));
  await ip.click('#ios-hint-close');
  await ip.reload({ waitUntil: 'networkidle' });
  ok('Weggeklickt bleibt er weg', await ip.isHidden('#ios-hint'));
  await ictx.close();
  ok('Auf anderen Geräten gibt es keinen iPhone-Hinweis', await page.isHidden('#ios-hint'));

  // Reduzierte Bewegung: alles Wesentliche funktioniert, aber ohne Animation
  const rctx = await browser.newContext({ viewport: { width: 375, height: 812 }, reducedMotion: 'reduce', permissions: ['clipboard-read', 'clipboard-write'] });
  await rctx.addInitScript(seen);
  const rp = await rctx.newPage();
  await rp.goto(base, { waitUntil: 'networkidle' });
  await put(rp, SAMPLE);
  await rp.click('#go');
  await rp.waitForSelector('#doc .chip');
  await rp.waitForSelector('#stamp:not([hidden])');
  ok('Reduzierte Bewegung: Balken und Stempel stehen sofort, ohne Animation', await rp.evaluate(() => ['#doc .chip', '#stamp', '#paper'].every((q) => getComputedStyle(document.querySelector(q)).animationName === 'none')));
  ok('Reduzierte Bewegung: Szene im leeren Zustand steht still', await rp.evaluate(() => { document.getElementById('clear').click(); return getComputedStyle(document.querySelector('#hero .a-bar')).animationName === 'none'; }));
  await put(rp, SAMPLE);
  await rp.click('#go');
  await rp.waitForSelector('#doc .chip');
  await rp.click('#t-restore');
  await rp.evaluate(() => navigator.clipboard.writeText('Hallo <NAME_1>'));
  await rp.click('#paste-ai');
  await rp.waitForSelector('#rpaper:not([hidden])');
  await rp.click('#r-destroy');
  const sawShreds = await rp.evaluate(async () => { let seen = false; for (let i = 0; i < 12; i++) { if (document.querySelector('.shreds')) seen = true; await new Promise((r) => setTimeout(r, 40)); } return seen; });
  await rp.waitForFunction(() => sessionStorage.getItem('anon.vault') === null, null, { timeout: 3000 });
  ok('Reduzierte Bewegung: Vernichten sofort, ohne Streifen-Animation', !sawShreds);
  await rctx.close();

  // Desktop
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.click('#t-protect');
  await put(page, SAMPLE);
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
