# Nota

Lokale Notiz-PWA im freigegebenen Design **Register** (Schweizer Karteikasten: Grau, Ink, Papier, Signalorange, Arial Black plus Mono, 2px-Konturen, harte Schatten, Tab-Leiste mit erhobenem Plus, Bottom-Sheets). Kein Build, keine Abhängigkeiten, keine Konten, keine Telemetrie, kein Netz.

## Funktionen
- **Register:** `#tag` im Text legt ein Fach an (überlappender Stapel mit Anzahl und "+n HEUTE"), "OHNE FACH" sammelt den Rest, angeheftete Notizen liegen oben.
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
