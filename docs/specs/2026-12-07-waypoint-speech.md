# WAYPOINT Sprache und Texteinblendung im Video (Spezifikation)

Zweck: Zusätzlich zur Bilderkennung liest die App gesprochenen Text und eingeblendeten Text aus dem Video und findet daraus Ortsnamen. Alles läuft lokal. Grundlagen: `docs/specs/2026-12-07-waypoint-video.md`.

## Entscheidungen von Sir (bindend)
- Lokal auf dem Gerät, kein Server, kein Konto, keine Telemetrie, kein KI-Dienst, Video bleibt auf dem Gerät.
- Sprache und Texteinblendung sind freigegeben. Neue Abhängigkeiten: `tesseract.js` mit Sprachdaten Deutsch und Englisch, Whisper tiny über `@huggingface/transformers`.
- Gefundene Namen gehen wie alle Orte durch die Rückfrage, die Ortssuche, den 30-km-Wächter und die Prüfliste.

## Anforderungen
- **R1 Ortsnamen aus freiem Text:** `waypoint/src/lib/placeNames.ts` liefert `placeNamesFromText(text)`.
  - Kandidaten sind großgeschriebene Wortgruppen aus 1 bis 4 Wörtern, auch mit Bindestrich, Apostroph und Wörtern wie "no", "de", "of", "von", "am".
  - Satzanfänge, Wochentage, Monate, Füllwörter (deutsch und englisch) und Wörter unter 3 Zeichen zählen nicht.
  - Höchstens 25 Kandidaten, ohne Dubletten (Groß- und Kleinschreibung egal), häufigste und längste zuerst.
  - Leerer Text liefert eine leere Liste.
- **R2 Große Dateien teilen:** `waypoint/tools/deploy.mjs` und `waypoint/src/lib/chunked.ts`.
  - Der Deploy teilt Dateien über 24 MiB in Teile `name.part0`, `name.part1` und so weiter und legt ein Verzeichnis `name.parts.json` mit Größe und Anzahl an.
  - `fetchChunked(url, fetchFn)` lädt das Verzeichnis, holt die Teile und liefert die zusammengesetzten Bytes. Fehlt ein Teil, wirft es einen Fehler.
  - Ohne Verzeichnis lädt es die Datei am Stück.
- **R3 Texterkennung:** `waypoint/src/lib/videoOcr.ts` liest Text aus Bildern des Videos.
  - Läuft lokal mit `tesseract.js`, Kern und Sprachdaten von der eigenen Adresse, nie von Fremdhosts.
  - Nutzt höchstens 12 Bilder, liefert den zusammengeführten Text ohne Dubletten je Zeile.
- **R4 Sprache:** `waypoint/src/lib/videoSpeech.ts` wandelt die Tonspur in Text um.
  - Whisper tiny (8 Bit) aus der eigenen Adresse. Tonspur wird im Browser dekodiert, auf 16 kHz Mono gebracht und auf höchstens 3 Minuten gekürzt.
  - Dateien über 150 MB überspringen die Sprache mit einem Hinweis. Fehlt die Tonspur, kommt ein Hinweis statt eines Fehlers.
- **R5 Oberfläche:** Der Abschnitt "Video analysieren" zeigt drei Stufen mit Fortschritt: Bilder, Text im Bild, Sprache.
  - Gefundene Namen aus Sprache und Text laufen durch die Ortssuche (mit Rückfrage) in die Prüfliste.
  - Aktivitäten aus den Bildern bleiben als Vorschläge ohne Ort.
  - Jede Stufe darf einzeln fehlschlagen, ohne die anderen zu stoppen.

## Abnahme
- R1: "Wir waren im Fushimi Inari und danach im Nishiki Market" liefert beide Namen und keine Füllwörter.
- R1: Satzanfang "Heute" und Wochentag "Montag" werden nicht geliefert.
- R1: Doppelt genannter Name erscheint einmal.
- R2: Eine Datei von 60 MiB wird in 3 Teile von höchstens 24 MiB geteilt und beim Laden identisch zusammengesetzt.
- R2: Fehlt ein Teil, wirft das Laden einen Fehler.
- R3: Ein im Browser erzeugtes Bild mit dem Text "Fushimi Inari" liefert Text, der "Fushimi" enthält.
- R3: Es wird kein Fremdhost angefragt.
- R4: Eine stille Tonspur liefert leeren Text ohne Fehler.
- R4: Ein Video ohne Tonspur liefert den Hinweis statt eines Fehlers.
- R5: Mit Attrappen für die drei Stufen erscheinen Namen in der Prüfliste und Aktivitäten als Vorschläge.
- R5: Fällt eine Stufe aus, zeigt die Oberfläche die anderen und einen Hinweis.

## Grenzen
- Whisper tiny verhört Ortsnamen oft. Die Ortssuche und die Prüfliste fangen das ab, aber nicht alles.
- Die Güte auf echten Videos und die Laufzeit auf dem iPhone sind nicht gemessen.
- Texterkennung liest keine Schrift in stark gedrehten oder bewegten Einblendungen sicher.
- Mein Test für Sprache nutzt eine stille und eine tonlose Datei, weil hier keine Sprachaufnahme erzeugt werden kann.
