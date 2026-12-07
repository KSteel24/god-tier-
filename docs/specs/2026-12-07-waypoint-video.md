# WAYPOINT Lokale Video-Analyse (Spezifikation)

Zweck: Sir wählt eine Videodatei vom Gerät. Eine kleine Bild-KI läuft im Browser, erkennt, welche Orte und Aktivitäten im Video gezeigt werden, und schlägt sie in der Prüfliste vor. Grundlagen: `docs/specs/2026-12-07-waypoint-import.md`.

## Entscheidungen von Sir (bindend)
- Die KI läuft lokal auf dem Gerät. Kein Server sieht das Video, kein Konto, keine Telemetrie, kein KI-Dienst.
- Analysiert wird nur, welche Orte und Aktivitäten gezeigt werden. Kein Abruf von TikTok.
- Neue Abhängigkeit freigegeben: `@huggingface/transformers`. Modell: MobileCLIP S0, Bildteil, 8 Bit.

## Anforderungen
- **R1 Bewertung:** `waypoint/src/lib/videoScore.ts` rechnet aus Bild-Vektoren und Etiketten-Vektoren eine Rangliste.
  - `scoreFrames(frames, labels)` liefert je Etikett `share` (Anteil der Bilder, in denen das Etikett vorn liegt) und `peak` (höchste Sicherheit).
  - Pro Bild entscheidet Softmax mit Faktor 100 über Cosinus-Ähnlichkeit. Ein Etikett gilt in einem Bild als erkannt, wenn es vorn liegt und mindestens 0,25 erreicht.
  - `pickSuggestions(scores, max)` nimmt Etiketten mit `share` ab 0,15 (mindestens 2 Bilder), sortiert nach `share` und liefert höchstens `max`.
  - Leere Eingaben liefern eine leere Liste. Vektoren mit Länge 0 oder verschiedener Länge werden abgelehnt.
- **R2 Etiketten:** `waypoint/src/lib/videoLabels.ts` enthält mindestens 40 deutsche Etiketten mit englischem Prompt und Kategorie.
  - Kategorien sind die der App (`food`, `view`, `culture`, `night`, `other`). Jedes Etikett hat eine eindeutige Kennung.
  - Das Bauskript `waypoint/tools/make-video-model.mjs` holt das Modell und rechnet die Etiketten-Vektoren einmal vor (`public/models/labels.json`).
- **R3 Analyse im Browser:** `waypoint/src/lib/videoAnalyze.ts` liest ein Video, nimmt bis zu 24 gleichmäßig verteilte Bilder und liefert Vorschläge.
  - Modell und Laufzeit kommen nur von der eigenen Adresse (`/models/`, `/ort/`), nie von Fremdhosts.
  - Fortschritt wird gemeldet, Abbruch ist möglich. Fehler (kein Video, Modell fehlt, zu groß) erscheinen als deutscher Satz.
  - Dateien über 300 MB oder länger als 10 Minuten werden abgelehnt.
- **R4 Oberfläche:** Knopf "Video analysieren" in der Reiseansicht.
  - Zeigt Fortschritt, dann Vorschläge mit Häkchen und Anteil. "Übernehmen" legt Stopps ohne Ort mit dem Etikett als Namen an.
  - Der Hinweis nennt klar: erkennt Arten von Orten und Aktivitäten, keine Namen von Läden.
  - Übernehmen ist rückgängig machbar.
- **R5 Auslieferung:** Modell, Laufzeit und Etiketten liegen unter `public/` und gehen mit dem Deploy in den eigenen Speicher.
  - Der Service-Worker legt Modelldateien nicht in die Startseiten-Hülle, die App startet ohne sie.
  - Der Deploy lädt Dateien bis 25 MB je Schlüssel.

## Abnahme
- R1: Drei Bilder, zwei davon "Ramen" vorn, ergeben `share` 0,67 für Ramen und das Etikett steht vorn.
- R1: Ein Etikett mit nur einem erkannten Bild fällt aus den Vorschlägen.
- R1: Vektoren verschiedener Länge werfen einen Fehler.
- R2: Alle Etiketten haben eindeutige Kennungen und eine gültige Kategorie.
- R3: Mit dem echten Modell läuft die Analyse in Chromium durch und liefert zu einer künstlichen Testgrafik gültige Zahlen.
- R3: Ein Fremdhost wird bei der Analyse nie angefragt.
- R4: Nach "Übernehmen" erscheinen die gewählten Vorschläge als Stopps ohne Ort, "Rückgängig" entfernt sie.
- R5: Der Deploy meldet das Modell als hochgeladen, die Datei ist unter 25 MB.

## Grenzen
- Das Modell erkennt Arten von Orten und Aktivitäten, keine einzelnen Läden und keine Straßennamen.
- Die Güte auf echten Videos ist nicht gemessen und hängt von Licht und Schnitt ab.
- Gesprochene Wörter und eingeblendeter Text werden nicht gelesen.
- Auf dem iPhone ist die Laufzeit nicht gemessen.
