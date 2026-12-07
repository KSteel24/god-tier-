# WAYPOINT Spike-Spezifikation

Zweck: Vier Annahmen belegen, bevor der Kernbau geplant wird. Jeder Spike endet mit einem Befund in `docs/spikes/` und einer Entscheidung. Kein Spike liefert Produktcode, der ungeprüft in den Kernbau wandert.

## Entscheidungen von Sir (bindend)
- Boarding-Pass-Design ist die Richtung.
- Community, Bewertungen, Konten, Server und Telemetrie entfallen. Alle Daten bleiben auf dem Gerät.
- Kein KI-Dienst. Optimierung läuft lokal und deterministisch.
- Texte der Oberfläche sind deutsch.
- Die Karte lädt erst nach Zielwahl und Bestätigung, ohne dass Sir etwas herunterlädt. Ziele ansehen verrät nichts nach außen. Sir nutzt ein VPN.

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
- **R3 Zweistufige Karte:** Ziele ansehen verrät nichts, Details laden erst nach Bestätigung.
  - Stufe 1: Weltkarte Zoom 0 bis 4 aus einer eigenen `.pmtiles`-Datei der App (rund 6 MB, Protomaps-Basemap). Vor der Bestätigung geht keine Anfrage an einen anderen Host als den der App, auch nicht beim Start.
  - Stufe 2: Nach "Reise anlegen" und Bestätigung lädt der Stil von `tiles.openfreemap.org` (Kacheln, Schriften, Symbole). Die Ansicht springt auf `regionForTrip` der Stopps.
  - `createDetailGate(confirm)` kennt die Zustände `world`, `asking` und `detail`. Bestätigen führt zu `detail`, Ablehnen und ein Fehler im Dialog führen zurück zu `world`. Ein zweiter Aufruf während `asking` öffnet keinen zweiten Dialog. In `detail` fragt die App nicht erneut.
  - Der Dialog nennt den Host, sagt, dass der Anbieter Gebiet und IP sieht, und fragt "VPN an?". Die Texte sind deutsch.
  - Anfragen an Fremdhosts senden keinen Referrer und keine Cookies.
  - Der Nachweis läuft in drei Phasen: nach dem Start, nach Ablehnen und nach Bestätigen. Nur die dritte darf Fremdhosts erreichen.
  - Nach Bestätigen liegt die Kartenmitte im Reisegebiet der Stopps.
  - Die Weltkarte zeigt Länder und Meere ohne Beschriftung, weil Schriften erst mit Stufe 2 kommen.
  - Der Hinweisdialog ist im Spike `window.confirm`, im Kernbau ein eigenes Sheet.
  - `regionForTrip` berechnet aus allen Stopps eine Bounding Box plus Rand (Vorgabe 5 km). Ohne Stopps wirft die Funktion einen Fehler. Ein einzelner Stopp ergibt eine nicht leere Box.
  - Der Rand in Grad ist `km / 110,57` für die Breite und `km / (111,32 · cos(mittlere Breite))` für die Länge. Die Box wird auf Breite ±85,05 und Länge ±180 begrenzt.
  - Stopps über die Datumsgrenze (Längenspanne über 180 Grad) werfen einen Fehler, statt eine falsche Box zu liefern.
  - Die Weltkarte entsteht per Skript und wird nicht eingecheckt. Die Ablage im Kernbau bleibt offen.
  - Die Quellenangabe "© OpenStreetMap-Mitwirkende" bleibt in beiden Stufen sichtbar.
  - Gemessen am 2026-12-07: Weltkarte bis Zoom 4 rund 6,0 MB, bis Zoom 5 rund 15 MB, bis Zoom 6 rund 45 MB. Die Nutzungsbedingungen von OpenFreeMap sind nicht vollständig gelesen.
- **R4 Öffnungszeiten:** Gemessen wird der Anteil benannter Orte in Kyoto mit Tag `opening_hours`.
  - Gruppen: Restaurant, Café, Bar, Museum, Sehenswürdigkeit.
  - Der Bereich ist der Demo-Ausschnitt Kyoto (34.95 bis 35.05 Nord, 135.70 bis 135.82 Ost).
  - Die Abfrage läuft einmal pro Gruppe, nicht pro Ort.
  - Mindestens 0,6 bei Restaurants und Cafés: Die Funktion kommt in den Kernbau, sonst nur manuelle Eingabe.
  - Ein Ort ohne Tag gilt nie als geöffnet.
  - Der Befund nennt Abfragezeitpunkt und Lizenz einer späteren Parser-Bibliothek.

- **R5 Offline-Speicher (optional, später):** Ein Kartenausschnitt kann als Blob in IndexedDB liegen und von MapLibre gelesen werden.
  - Der Ausschnitt gehört zu einer Reise, die Reise-ID ist die Kennung. Er ist höchstens 25 MB groß.
  - Nach dem Wechsel in den Offline-Modus rendert die Karte weiter, und es entsteht keine Netzanfrage nach der Datei.
  - Fehlt die Karte im Speicher, meldet die App einen klaren Fehler und zeigt keine leere Fläche.
  - Für den Datei-Weg erzeugt die App den Befehl `pmtiles extract <Quelle> reise.pmtiles --bbox=west,south,east,north --maxzoom=<z>`, Werte auf vier Nachkommastellen gerundet.
  - Gemessen am 2026-12-07: Der Protomaps-Build (140 GB) unterstützt Teilabrufe, sendet aber keine CORS-Header, der Preflight liefert 403. Ein Kyoto-Ausschnitt ist bis Zoom 14 genau 5,6 MB groß. Der Befund hält fest, dass der Blob-Weg trägt und der iOS-Speicherplatz ungeprüft ist.

## Nicht Teil dieser Spezifikation
Reiseliste, Optimizer, Boarding-Pass-UI, Service-Worker-App-Shell, Glyphen und Sprites, Apple-Maps-Export. Sie folgen in eigenen Plänen nach den Befunden.

## Randbedingungen
- Installationen und Netzaufrufe (npm, pip, PyPI, Overpass, Protomaps-Build) brauchen die ausdrückliche Freigabe von Sir und, wo der Proxy sie blockiert, eine Anpassung der Umgebung.
- Nur freie, selbst hostbare Werkzeuge. Lizenz jeder neuen Abhängigkeit im Befund notieren.
- Vor jedem Commit den gestagten Diff auf Geheimnisse und persönliche Daten prüfen.
