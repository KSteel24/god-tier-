# Befund Spike R3: Reisekarte offline

Datum: 2026-12-07. Plan: `docs/plans/2026-12-07-waypoint-spikes.md`, Aufgabe 3.

## Ergebnis
Der Blob-Weg trägt im getesteten Browser. Eine Karte wird als Blob in IndexedDB gespeichert, `FileSource` der Bibliothek `pmtiles` liest daraus, MapLibre rendert. Nach dem Wechsel in den Offline-Modus rendert die Karte an einem neuen Ort weiter.

## Messwerte
| Größe | Wert |
|---|---|
| Quelle | Protomaps-Build vom 2026-12-07, Basemap-Schema v4 (OSM-Daten) |
| Ausschnitt Kyoto | 34.95 bis 35.05 Nord, 135.70 bis 135.82 Ost, Zoom 0 bis 14 |
| Dateigröße | 5.620.305 Bytes (5,6 MB), 91 Kacheln, Budget 25 MB eingehalten |
| Netzanfragen nach der `.pmtiles`-Datei | 0 (vor und nach dem Offline-Sprung gleich) |
| Gegenprobe | `fetch('/')` im Offline-Modus wird blockiert, der Test ist also nicht wirkungslos |
| Fehlerzustand | Ohne importierte Karte zeigt die Seite "Karte fehlt", keine leere Fläche |

Test: `waypoint/e2e/offline-map.spec.ts` (Playwright 1.63, Chromium headless mit SwiftShader-WebGL, Dauer 1,7 s).

## Entscheidungen
- Eine eigene `BlobSource` entfällt. `FileSource` aus `pmtiles` schneidet genau `slice(offset, offset + length)`.
- Der Service-Worker-Weg mit Range-Anfragen wurde nicht getestet. Für die Karte ist er nicht nötig. Der Service Worker bleibt dem App-Shell-Plan vorbehalten.
- Der Spike-Stil hat keine Beschriftung. Für Ortsnamen sind Glyphen und Sprites nötig, die selbst gehostet werden müssen. Das ist ein eigener Plan.
- MapLibre 6 hat keinen Default-Export. Unter Vite muss `maplibre-gl` aus der Vorbündelung ausgenommen werden (`optimizeDeps.exclude`), sonst scheitert der Worker.

## Quellzugriff aus dem Browser: nicht möglich
Gemessen am 2026-12-07 gegen `build.protomaps.com`: Die Datei ist 140.221.665.074 Bytes groß (rund 140 GB), Teilabrufe liefern 206, aber es gibt keinen `access-control-allow-origin`-Header, und der Preflight (`OPTIONS` mit `Range`) liefert 403. Die Messung lief über den Proxy dieser Sitzung, ein Einfluss des Proxys ist nicht ausgeschlossen. Folgerung: Die App kann den Ausschnitt nicht selbst von dort holen.

Zwei Wege bleiben, die Entscheidung liegt bei Sir:
1. **Datei-Import** (erster Weg): Die App berechnet das Reisegebiet aus den Stopps (`regionForTrip`) und zeigt den Befehl (`extractCommand`). Der Ausschnitt wird am PC erzeugt und über eine Dateiauswahl importiert.
2. **Eigener Weiterleiter** (später, optional): Ein kleiner Worker reicht Teilabrufe weiter und setzt CORS. Dabei sieht der Betreiber die Kacheln, also das Reiseziel. Die Nutzungsbedingungen von Protomaps für diesen Weg sind ungeprüft.

## Ungeprüft
- iOS Safari (WebKit): Größe und Haltbarkeit von Blobs in IndexedDB, WebGL-Leistung. Playwright-WebKit ist in dieser Umgebung nicht installiert.
- Verhalten bei Reisen, deren Ausschnitt über 25 MB liegt (Zoomgrenze senken, Mechanismus steht in `extractCommand`).

## Lizenzen der Abhängigkeiten (aus den Paketen gelesen)
`maplibre-gl`: BSD-3-Clause, `pmtiles`: BSD-3-Clause, `dexie`: Apache-2.0, `fake-indexeddb`: Apache-2.0 (nur Tests). Kartendaten: OpenStreetMap, ODbL, die Quellenangabe "© OpenStreetMap-Mitwirkende" muss sichtbar bleiben.

## Nachbau der Datei
```bash
go install github.com/protomaps/go-pmtiles@latest   # Programm heißt dann go-pmtiles, die Release-Datei pmtiles
go-pmtiles extract https://build.protomaps.com/20261207.pmtiles waypoint/tools/out/kyoto.pmtiles --bbox=135.7,34.95,135.82,35.05 --maxzoom=14
cd waypoint && WAYPOINT_OFFLINE=1 npx playwright test e2e/offline-map.spec.ts --trace off
```
Die Kyoto-Datei wurde auf Wunsch von Sir gelöscht. Der Offline-Test läuft deshalb nur mit `WAYPOINT_OFFLINE=1` und der neu erzeugten Datei. Die Seite dazu ist `waypoint/offline.html`.
Die Datei ist per `.gitignore` ausgeschlossen, der Test meldet bei fehlender Datei einen klaren Fehler.
