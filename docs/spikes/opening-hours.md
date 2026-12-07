# Befund Spike R4: Öffnungszeiten in OSM

Datum: 2026-12-07. Plan: `docs/plans/2026-12-07-waypoint-spikes.md`, Aufgabe 4.

## Stand: Messung offen
Die Messung gegen Overpass konnte in dieser Sitzung nicht laufen. `overpass-api.de` ist in der Umgebung freigegeben, aber der Tunnel des Proxys bricht mitten im Austausch ab (`ws_closed_mid_exchange`, zwei Versuche). Zwei Spiegel (`z.overpass-api.de`, `lz4.overpass-api.de`) sowie `overpass.kumi.systems` sind nicht freigegeben (HTTP 403). Die Ursache ist nicht geklärt, es gibt daher **kein Messergebnis und keine Entscheidung**.

## Zweiter Versuch (2026-12-07, später am Tag)
`overpass.kumi.systems` wurde freigegeben und erreicht (HTTP 200), liefert aber eine Fehlerseite des Servers: `runtime error: open64: 2 No such file or directory /opt/osm/db//osm3s_osm_base`. Die Datenbank dieses Spiegels ist defekt, die Abfrage lieferte keine Daten. Auch dieser Weg gibt also kein Messergebnis. Der Node-`fetch` des Skripts nutzt außerdem den Proxy der Sitzung nicht von selbst, die Abfrage lief deshalb per `curl`.

## Zwischenentscheidung
Solange keine Messung vorliegt, gilt die vorsichtige Vorgabe: **Öffnungszeiten nur per manueller Eingabe.** Das entspricht der Regel der Spezifikation für den Fall unter 60 % und kann später nach einer echten Messung auf OSM-Daten erweitert werden. Es ist eine Vorgabe aus Vorsicht, kein Messergebnis.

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
