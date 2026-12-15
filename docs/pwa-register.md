# PWA-Register

Zu Sitzungsbeginn lesen (CLAUDE.md, `memory_protocol`). Ein Eintrag je PWA, sobald Sir sagt, dass er zufrieden ist. Nie Konto-ID, Subdomain, E-Mail oder Schlüssel eintragen.

Status: `IN ABNAHME` (gebaut, Sir prüft) → `ABGENOMMEN` (Sir ist zufrieden) → `ÜBERHOLT`.

## Eintrag: Vorlage

- Name, Pfad, Status mit Datum
- Stand: Branch, Commit, App-Version, Cache-Name
- Design und Kernentscheidungen
- Hosting: Weg, Bau- und Deploy-Schritte ohne Zugangsdaten, Prüfung
- Tests: Befehle und Zahlen
- Stolpersteine (was schiefging und die Regel daraus)
- Offen: Ungeprüftes, bekannte Lücken

## Nota (`apps/nota`): ABGENOMMEN am 2026-12-15 (Sir: "bin zufrieden")

- **Stand bei Abnahme:** Branch `claude/beautiful-thompson-f6tf1n`, Code-Stand `c718fc2`, App-Version 1.8.0, Cache `nota-v8`. Live ist v7 (1.6.0), v8 nicht deployt (Unterschied zu v7 nur der Text der Kurzbefehl-Anleitung). Branch ist nicht gemerged (Sir wählte Option 3, Basis `claude/main-jarvis-v3` nie bestätigt).
- **Design und Kern:** Design "Register" (Schweizer Karteikarten, Orange `#FF4A1C`, Ink, Papier, Arial Black plus Mono, 2-px-Konturen, harte Schatten). Vanilla ES-Module ohne Build, IndexedDB, Service Worker (cache-first, ohne skipWaiting, Toast "NEUE VERSION"), `textContent` statt `innerHTML`, CSP `default-src 'none'`, keine fremden Anfragen. Funktionen: ein Fach je Notiz, Zeitabschnitte, Papierkorb 30 Tage, Sicherung als Datei, Wisch-zum-Schließen, gleitende Karten, Erinnerung per Kurzbefehl an Apple Erinnerungen, iOS-Startbilder.
- **Hosting:** Cloudflare Worker `nota` (Free-Plan, workers.dev). Bauen: `python3 -B apps/nota/deploy/build-worker.py <Ordner außerhalb des Repos>/worker.js` (Ausgabedatei muss `worker.js` heißen, sonst Fehler 10021). Hochladen: PUT Multipart auf `accounts/<Konto-ID>/workers/scripts/nota` mit `metadata={"main_module":"worker.js","compatibility_date":"2025-01-01"}`, Konto-ID per GET `/accounts` holen, nie committen. Prüfen: Skript gelistet, der Abruf von `content/v2` enthält den lokalen Build (Multipart-Rahmen, deshalb nicht byteidentisch), Subdomain-Route aktiv. Live-Abruf aus der Sandbox ist geblockt. Vor jedem Deploy Sir fragen, bei jedem Update `CACHE` in `sw.js` erhöhen.
- **Tests:** `cd apps/nota && node --test` (Unit), `node tests/e2e.mjs [Screenshot-Ordner]` (Playwright, Chromium vorinstalliert). Stand: 126 Browser-Prüfungen, Unit grün, Mutationen für die neuen Pfade gefangen.
- **Stolpersteine:**
  - Neue Datei in `core/`: in `sw.js` FILES und in `tests/worker.test.js` SHIPPED eintragen, sonst bricht der Offline-Start.
  - Build nie in den App-Ordner schreiben (Bauskript nimmt die Ausgabedatei seit v3 nicht mehr mit).
  - Inline-`animation` am Dialog zurücksetzen spielt `sheetUp` erneut ab (auf `none` lassen).
  - Skript-Navigation zu `shortcuts://` blockiert iOS still: echte `a`-Links nutzen.
  - Kurzbefehl-Anleitung nur mit UI-Namen aus Sirs Screenshots schreiben, nicht aus dem Gedächtnis.
  - iOS merkt sich Startbilder beim Hinzufügen zum Home-Bildschirm: nach Änderung neu hinzufügen (vorher Sicherung ziehen).
- **Offen:** v8 deployen (nur auf Sirs Ja), Kurzbefehl-Kette bis Apple Erinnerungen nicht ausdrücklich bestätigt (Sir ist trotzdem zufrieden), echter iPhone-Eindruck der Bewegungen und der Startbilder, kein axe-Lauf, Branch-Integration entschieden offen.
