# Nota

Lokale Notiz-PWA im freigegebenen Design **Register** (Schweizer Karteikasten: Grau, Ink, Papier, Signalorange, Arial Black plus Mono, 2px-Konturen, harte Schatten, Tab-Leiste mit erhobenem Plus, Bottom-Sheets). Kein Build, keine Abhängigkeiten, keine Konten, keine Telemetrie, kein Netz.

## Funktionen
- **Register:** jede Notiz liegt in genau einem Fach (überlappender Stapel mit Anzahl und "+n HEUTE"). Rangfolge: im Editor gewähltes Fach, erster `#tag`, automatisches Stichwort (kochen, reisen, code, kaufen, sport, geld, arbeit, ideen, lernen), sonst "OHNE FACH". Angeheftete Notizen liegen oben.
- **Erinnerung:** pro Notiz Datum und Uhrzeit (Schnellwahl IN 1 STD, HEUTE 18:00, MORGEN 09:00). Fällige Notizen zeigt das Register als FÄLLIG. "An Erinnerungen senden" startet per `shortcuts://` einen Kurzbefehl, der in Apple Erinnerungen eine Aufgabe anlegt (Anleitung unter Mehr, einmal einrichten). Nota selbst benachrichtigt nicht: eine PWA kann Apple Erinnerungen nicht direkt ansprechen, und Web-Push bräuchte einen Server.
- **Ablage:** ALLE (NEU) und jede Fach-Ansicht gliedern nach FIX, HEUTE, DIESE WOCHE, DIESEN MONAT, ÄLTER. Karten zeigen ihr Fach als Chip.
- **Alle:** NEU, ALT, A-Z, FIX. **Suche:** alle Wörter müssen passen, `#tag` sucht exakt im Fach.
- **Editor als Sheet:** Autospeichern nach 400 ms, Checklisten (`- [ ]`, Enter setzt die Liste fort, HAKEN schaltet um), erzeugtes Cover je Notiz (sechs Muster, aus der ID).
- **Papierkorb:** 30 Tage, Rückgängig direkt nach dem Löschen.
- **Sicherung:** Teilen/Speichern als JSON, in die Zwischenablage kopieren, Wiederherstellen per Datei oder Text (prüft Form und Grenzen, neuere Fassung gewinnt).
- **Bewegung:** Start-Wischer (einmal je Sitzung), gestaffelter Aufstieg der Karten, Sheets fahren hoch, Seitenwechsel schiebt in Tab-Richtung, Stempel beim Anheften, Karte klappt beim Löschen ein, Cover driftet nur im geöffneten Editor. `prefers-reduced-motion` schaltet alles ab.
- **PWA:** Offline-Start, Versions-Cache, Hinweis "NEUE VERSION", Haptik (Android, iOS ab 17.4).

## Entwickeln
```bash
cd apps/nota
node --test                      # Logik- und Worker-Tests
node tests/e2e.mjs [Ordner]      # Browser-Durchlauf (Playwright, Chromium), optional mit Screenshots
python3 tools/make-icons.py      # Icons neu erzeugen (Pillow)
python3 -m http.server 8080      # lokal ansehen: http://localhost:8080
```
Aufbau: `core/` reine Logik ohne DOM (`notes.js`, `library.js`, `cover.js`), `store.js` IndexedDB, `app.js` Oberfläche, `cover-svg.js` Zeichner, `sw.js` Offline-Hülle, `boot.js` Start-Wischer-Schalter.

## Ausliefern (Cloudflare Worker, Free-Plan)
`python3 -B deploy/build-worker.py worker.mjs` baut alle App-Dateien in ein einziges Worker-Modul (nur GET/HEAD, Sicherheits-Header aus `_headers`, HSTS, `no-cache` auf allem, Entwicklungsdateien ausgeschlossen). Hochladen als Skript `nota`: Befehl im Kopf der Datei. Getestet von `tests/worker.test.js` (Bytegleichheit, Header, Pfad-Tricks). Bei jeder Auslieferung `CACHE` in `sw.js` erhöhen. Die Daten liegen pro Ursprung im Browser: Safari-Tab und Home-Bildschirm-App haben getrennten Speicher, Umzug über Sicherung kopieren und wiederherstellen.

## Datenschutz
Nutzertext wird nur per `textContent` gerendert. CSP `default-src 'none'`. Keine Fremd-Schriften, kein CDN, keine externen Anfragen (vom E2E-Test geprüft). Speicher nur lokal (IndexedDB). Löschen ist weich, endgültig nach 30 Tagen oder per "LEEREN".

**Startbilder (iOS):** `splash/` enthält Orange mit N-Zeichen für 11 iPhone-Größen (erzeugt mit `python3 tools/make-splash.py`, die `<link>`-Zeilen stehen in `index.html`). Ohne sie zeigt iOS beim Start Schwarz.
