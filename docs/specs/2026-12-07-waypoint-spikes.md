# WAYPOINT Spike-Spezifikation

Zweck: Vier Annahmen belegen, bevor der Kernbau geplant wird. Jeder Spike endet mit einem Befund in `docs/spikes/` und einer Entscheidung. Kein Spike liefert Produktcode, der ungeprüft in den Kernbau wandert.

## Entscheidungen von Sir (bindend)
- Boarding-Pass-Design ist die Richtung.
- Community, Bewertungen, Konten, Server und Telemetrie entfallen. Alle Daten bleiben auf dem Gerät.
- Kein KI-Dienst. Optimierung läuft lokal und deterministisch.
- Texte der Oberfläche sind deutsch.

## Anforderungen
- **R1 Importer:** `parseShared` erkennt die Quelle und liefert, was sicher bekannt ist. Es wirft nie.
  - Quellen: TikTok, Instagram, Google Maps, Apple Maps, Freitext, leer, unbekannt.
  - Google-Maps-URLs mit `@lat,lng`, `!3dLAT!4dLNG` oder `q=lat,lng` liefern Koordinaten.
  - TikTok, Instagram und Freitext liefern keine Koordinaten und setzen `needsPlace`.
  - Kurzlinks (`maps.app.goo.gl`) setzen `needsPlace` und `needsResolve`, der Ort wird nie geraten.
  - Enthält die Eingabe mehrere URLs, gewinnt die erste mit Koordinaten, sonst die erste bekannte. Die übrigen stehen in `extraUrls`.
  - Die Kategorie (Essen, Aussicht, Kultur, Nachtleben, sonst) kommt aus deutschen und englischen Stichwörtern.
- **R2 QR:** `buildQr` erzeugt gültige Codes nach ISO 18004.
  - Byte-Modus, Fehlerkorrektur L oder M, Version 1 bis 10.
  - Der Routenlink von Kyoto (82 Bytes, M) ergibt Version 5 mit 37 Modulen.
  - Ein unabhängiger Decoder liest die Codes der drei Demo-Tage und erhält exakt den Eingabetext.
  - Text über der Kapazität von Version 10 wirft einen Fehler.
  - Der Export für die Prüfung nutzt eine Ruhezone von 4 Modulen und 8 Pixel je Modul.
- **R3 Offline-Karte:** Eine Karte wird einmal geladen, als Blob in IndexedDB gespeichert und von MapLibre gelesen.
  - Die `.pmtiles`-Datei ist höchstens 25 MB groß.
  - Nach dem Wechsel in den Offline-Modus rendert die Karte weiter, und es entsteht keine Netzanfrage nach der Datei.
  - Der Spike-Stil hat keine Beschriftung.
  - Der Demo-Ausschnitt ist Kyoto (34.95 bis 35.05 Nord, 135.70 bis 135.82 Ost).
  - Fehlt die Karte im Speicher, meldet die App einen klaren Fehler und zeigt keine leere Fläche.
  - Der Befund hält fest, ob der Service-Worker-Weg (Range-Anfragen) oder der Blob-Weg trägt, und nennt den iOS-Speicherplatz als ungeprüft.
- **R4 Öffnungszeiten:** Gemessen wird der Anteil benannter Orte in Kyoto mit Tag `opening_hours`.
  - Gruppen: Restaurant, Café, Bar, Museum, Sehenswürdigkeit.
  - Der Bereich ist derselbe Ausschnitt wie in R3.
  - Die Abfrage läuft einmal pro Gruppe, nicht pro Ort.
  - Mindestens 0,6 bei Restaurants und Cafés: Die Funktion kommt in den Kernbau, sonst nur manuelle Eingabe.
  - Ein Ort ohne Tag gilt nie als geöffnet.
  - Der Befund nennt Abfragezeitpunkt und Lizenz einer späteren Parser-Bibliothek.

## Nicht Teil dieser Spezifikation
Reiseliste, Optimizer, Boarding-Pass-UI, Service-Worker-App-Shell, Glyphen und Sprites, Apple-Maps-Export. Sie folgen in eigenen Plänen nach den Befunden.

## Randbedingungen
- Installationen und Netzaufrufe (npm, pip, PyPI, Overpass, Protomaps-Build) brauchen die ausdrückliche Freigabe von Sir und, wo der Proxy sie blockiert, eine Anpassung der Umgebung.
- Nur freie, selbst hostbare Werkzeuge. Lizenz jeder neuen Abhängigkeit im Befund notieren.
- Vor jedem Commit den gestagten Diff auf Geheimnisse und persönliche Daten prüfen.
