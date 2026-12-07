# WAYPOINT Besser-als-Rhyme: Abschluss des Pakets (Spezifikation)

Zweck: Die Lücken zwischen dem Auftrag von Sir ("Besser-als-Rhyme"-Paket) und dem Stand der Anwendung schließen. Grundlagen sind `docs/specs/2026-12-07-waypoint-app.md` und `docs/specs/2026-12-07-waypoint-import.md`.

## Bestand (umgesetzt und belegt, nicht Teil dieses Plans)
- Deploy-Skript `waypoint/tools/deploy.mjs` mit Hash-Abgleich, dynamischer Konto- und Namespace-Suche, Altschlüssel-Bereinigung.
- Import mit Inbox, Geo-Guard, Dubletten, Kurzlinks, TikTok-oEmbed, JSON-LD, Ortssuche nach Bestätigung.
- Planer mit 2-opt, Fixierpunkten, Umwegfaktor 1,28, ÖPNV-Hinweis ab 2,8 km, Tempo, Mittagspause, Öffnungszeiten mit Ruhetagen, Begründung je Stopp.
- Heute-Karte, Rückgängig-Stapel, Reise sichern und importieren, Wake Lock, Update-Hinweis.
- Die Dateinamen im Auftrag (`rhymeImport.ts`, `inboxWire.ts`, `todayMode.ts`, `pwaGodTier.ts`) bleiben die bestehenden Module (`inbox.ts`, `api.ts`, `today.ts`, `updater.ts`, `wake.ts`). Umbenennen ändert kein Verhalten.

## Entscheidungen von Sir (bindend)
- Kein Konto, kein Server außer dem eigenen Worker, keine Telemetrie, kein KI-Dienst, keine Community.
- Alle Daten bleiben auf dem Gerät. Dokumente liegen nur in IndexedDB.
- Texte sind deutsch und stehen in `waypoint/src/app/texts.ts`. Stil: Boarding-Pass.

## Anforderungen
- **R1 Boarding-Pass-Rückfrage:** `waypoint/src/app/confirmSheet.ts` ersetzt `window.confirm`.
  - `createConfirm(view)` liefert eine Funktion `ask(req)`, die genau einmal mit `true` oder `false` antwortet.
  - Mehrere gleichzeitige Fragen laufen nacheinander, die zweite erscheint erst nach der Antwort auf die erste.
  - Schließen ohne Antwort (Escape, Tipp neben das Blatt) ergibt `false`. Ein Fehler beim Anzeigen ergibt `false`.
  - `domConfirmView(doc)` zeigt ein Blatt am unteren Rand mit Titel, Text (Zeilen als Absätze), den Knöpfen "Nein" und "Ja". "Nein" hat den Fokus. Das Blatt hat `role="alertdialog"`, `aria-modal="true"`, hält den Fokus im Blatt und gibt ihn danach zurück.
  - Ortssuche (`apiDeps` in `main.ts`) und Kartendetails (`mapSheet.ts`) fragen über dieses Blatt. Der Text der Ortssuche nennt `nominatim.openstreetmap.org` und endet auf "VPN an?".
- **R2 Dokumenten-Tresor:** `waypoint/src/lib/documents.ts`, IndexedDB, nur auf dem Gerät.
  - Erlaubt sind PDF, PNG, JPEG, WebP, GIF, HEIC und HEIF. Der Typ kommt aus dem Dateityp, bei leerem Typ aus der Endung. SVG, HTML und alles andere wird abgelehnt.
  - Höchstens 10 MB je Datei und 60 MB je Reise. Namen sind höchstens 120 Zeichen, ohne Pfadteile und Steuerzeichen.
  - Notizen haben Titel (höchstens 120 Zeichen) und Text (höchstens 20000 Zeichen), beide nicht leer.
  - `createVault(dbName)` liefert `addFile`, `addNote`, `list`, `get`, `remove`, `removeTrip`, `usage`. Dokumente verschiedener Reisen bleiben getrennt.
  - `requestPersistence()` bittet den Browser um dauerhaften Speicher und liefert `false`, wenn das nicht geht.
- **R3 Export und Import mit Dokumenten:** `waypoint/src/app/tripFile.ts`, Format bleibt `waypoint-trip` Version 1 mit optionalem Feld `documents`.
  - Der Export enthält Notizen immer und Dateien als Base64, solange die Datei höchstens 12 MB groß bleibt. Weitere Dateien werden weggelassen und gezählt.
  - Der Import prüft jede Datei neu (Typ, Größe, Base64) und verwirft Ungültiges mit Zählung. Höchstens 40 Dokumente, Obergrenze der Importdatei 24 MB.
  - Beim Import landen Dokumente über dieselben Prüfungen wie beim Hinzufügen im Tresor der Reise.
- **R4 Dokumente in der Oberfläche:** Abschnitt "Dokumente" in der Reiseansicht.
  - Liste mit Name, Größe und Knöpfen "Öffnen" und "Entfernen". Notizen zeigen den Text als reinen Text.
  - "Datei hinzufügen" (nur PDF und Bilder) und eine Notiz mit Titel und Text.
  - Dateien öffnen über eine Blob-Adresse in einem neuen Tab. Namen und Texte werden maskiert.
  - Fehler (zu groß, falscher Typ, Speicher voll) erscheinen als deutscher Satz.
- **R5 Rückgängig bei jeder Änderung:** Auch Planeinstellungen und "Ab jetzt neu takten" sind rückgängig machbar. Der Knopf "Rückgängig" ist nur aktiv, wenn es etwas zurückzunehmen gibt.
- **R6 iOS-Safari:** `waypoint/index.html`, `waypoint/public/`, `waypoint/src/app/style.css`.
  - `apple-touch-icon` ist eine PNG-Datei mit 180 mal 180 Pixeln, das Manifest nennt zusätzlich PNG-Symbole mit 192 und 512 Pixeln.
  - Eingabefelder, Auswahllisten und Textfelder haben mindestens 16 px Schrift, damit Safari nicht zoomt.
  - `viewport-fit=cover` und die Sicherheitsabstände (`env(safe-area-inset-*)`) bleiben aktiv.
  - Der Update-Hinweis lautet "Neue Version verfügbar" mit dem Knopf "Jetzt laden".
- **R7 Auslieferung:** Nachweis und Veröffentlichung.
  - Alle bestehenden Tests bleiben grün, neue Tests decken R1 bis R6 ab.
  - Vor dem Commit läuft `git diff --cached` auf Geheimnisse und persönliche Daten, `plan_gate.py` und `verify_gate.py check`.
  - Auslieferung mit `node waypoint/tools/deploy.mjs`, Push auf `claude/gifted-archimedes-iuh35h` ohne Force.

## Abnahme
- R1: Der Test mit zwei gleichzeitigen Fragen zeigt die zweite erst nach der Antwort auf die erste.
- R1: In der App erscheint kein Systemdialog mehr, Ortssuche und Kartendetails fragen über das Blatt.
- R2: SVG und `text/html` werden abgelehnt, 10 MB plus 1 Byte ebenfalls.
- R2: Der siebte 10-MB-Eintrag einer Reise scheitert am Kontingent von 60 MB.
- R3: Ein Export mit Notiz und kleiner Datei lässt sich importieren und liefert beide zurück.
- R3: Kaputtes Base64 verwirft nur das betroffene Dokument und wird gezählt.
- R4: Eine hinzugefügte Datei bleibt nach dem Neuladen der Seite sichtbar.
- R5: Tempo auf "zügig" stellen und "Rückgängig" tippen setzt die Auswahl zurück.
- R6: Der Vertragstest liest die PNG-Größe 180 mal 180 aus dem Dateikopf.
- R6: Der Vertragstest findet `font-size: 16px` für Eingabefelder im Stylesheet.
- R7: Ein Test findet weder `window.confirm` noch Fremd-CDNs im Quelltext der App.
- R7: `tsc`, `vitest`, Deploy-Selbsttest und `vite build` laufen ohne Fehler.
- R7: Die Live-Adresse meldet nach dem Deploy die neue Build-Kennung.
