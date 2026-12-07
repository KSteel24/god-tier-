# Befund Spike R4: Öffnungszeiten in OSM

Datum: 2026-12-07. Plan: `docs/plans/2026-12-07-waypoint-spikes.md`, Aufgabe 4.

## Stand: Messung offen
Die Messung gegen Overpass konnte in dieser Sitzung nicht laufen. `overpass-api.de` ist in der Umgebung freigegeben, aber der Tunnel des Proxys bricht mitten im Austausch ab (`ws_closed_mid_exchange`, zwei Versuche). Zwei Spiegel (`z.overpass-api.de`, `lz4.overpass-api.de`) sowie `overpass.kumi.systems` sind nicht freigegeben (HTTP 403). Die Ursache ist nicht geklärt, es gibt daher **kein Messergebnis und keine Entscheidung**.

## Was fertig und geprüft ist
- `hoursState` und `coverage` in `waypoint/spikes/opening-hours.mjs`, 5 Tests grün. Ein Ort ohne Tag oder mit leerem Tag hat den Zustand `none`, nie "geöffnet".
- `waypoint/spikes/measure.mjs` fragt je Gruppe (Restaurant, Café, Bar, Museum, Sehenswürdigkeit) einmal ab, nacheinander mit 2 Sekunden Pause, und wendet die Regel aus der Spezifikation an: mindestens 60 % bei Restaurants und Cafés zusammen, sonst nur manuelle Eingabe.
- Das Skript wurde gegen einen lokalen Mock-Server geprüft (Tabelle und Entscheidung korrekt) und scheitert ohne Netz sauber mit Exit 2. Gegen das echte Overpass lief es nie.

## Messung selbst ausführen
Auf einem Rechner mit freiem Internet (kein Konto, nichts Persönliches wird gesendet, nur die Kyoto-Bounding-Box):
```bash
node waypoint/spikes/measure.mjs
```
Das Ergebnis (Tabelle plus Zeile "ENTSCHEIDUNG") gehört hier unter einer neuen Überschrift "Messergebnis" eingetragen, mit Abfragezeitpunkt.

## Offene Punkte für die Entscheidung
- Die Schwelle 0,6 ist ein Vorschlag, kein belegter Wert.
- Kyoto ist ein Beispiel. Die Abdeckung kann in anderen Regionen deutlich abweichen, das Ergebnis gilt nur für diesen Ausschnitt.
- Ein Parser für das Tag-Format (`opening_hours`) fehlt noch. Seine Lizenz ist vor einer Übernahme zu prüfen, sie ist nicht gelesen.
