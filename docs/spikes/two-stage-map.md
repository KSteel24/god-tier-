# Befund Spike R3: zweistufige Karte

Datum: 2026-12-07. Plan: `docs/plans/2026-12-07-waypoint-spikes.md`, Aufgabe 6.

## Ergebnis
Die Karte funktioniert in zwei Stufen. Stufe 1 ist eine in die App eingebaute Weltkarte (Zoom 0 bis 4), Stufe 2 lädt Details erst nach einer Bestätigung. Der Playwright-Test `waypoint/e2e/two-stage-map.spec.ts` belegt das in drei Phasen:

| Phase | Prüfung | Ergebnis |
|---|---|---|
| Start | Weltkarte rendert, Anfragen gehen nur an `localhost:4173` | bestanden |
| Ablehnen | Dialog nennt Host, "IP-Adresse" und "VPN an?", weiterhin nur `localhost:4173` | bestanden |
| Bestätigen | Anfragen an `tiles.openfreemap.org`, jede ohne `referer` und ohne `cookie`, Kartenmitte im Kyoto-Gebiet, Karte nicht leer | bestanden |

Der Test lief 15 von 15 Mal grün. Die Weltkarte kommt per Teilabruf (HTTP 206) aus der eigenen Datei.

## Messwerte
| Größe | Wert |
|---|---|
| Weltkarte bis Zoom 4 | 6.029.799 Bytes (6,0 MB), Protomaps-Build vom 2026-12-07 |
| Alternativen (Trockenlauf) | bis Zoom 3: 2,4 MB, bis Zoom 5: 15 MB, bis Zoom 6: 45 MB |
| Fremdanfragen nach Bestätigung | 13 an `tiles.openfreemap.org` (Stil, Symbole, Schriften, Kachelbeschreibung, Kacheln) |
| Anfragen an Fremdhosts vor der Bestätigung | 0 |

## Gefundene Fehler im eigenen Test (behoben)
- Der erste Test war grün, obwohl die Karte leer war: Er prüfte keine Pixel. Der Screenshot zeigte eine leere Fläche, die Weltkarte hatte nur eine Farbe im Messwert.
- Ursache der Einfarbigkeit: Ohne `preserveDrawingBuffer` liefert das Auslesen der Zeichenfläche leere Pixel. Der Spike setzt es, das ist im Kernbau eine Leistungsfrage.
- Ein Ausfall in einem Lauf: `loaded()` ist kurz nach dem Klick noch für die alte Weltkarte wahr. Der Test wartet jetzt, bis die Quelle `openmaptiles` im Stil existiert.

## Entscheidungen
- `createDetailGate` hält die Zustände `world`, `asking`, `detail`. Ablehnen und Fehler im Dialog gelten als Nein, ein zweiter Aufruf während `asking` öffnet keinen zweiten Dialog (7 Tests).
- Fremdanfragen laufen mit `referrerPolicy: 'no-referrer'` und `credentials: 'same-origin'`. Zusätzlich trägt die Seite `<meta name="referrer" content="no-referrer">`. MapLibre kennt für `credentials` nur `same-origin` und `include`, `same-origin` sendet an Fremdhosts keine Cookies.
- Die Weltkarte wird nicht eingecheckt (`tools/make-world.sh`). Ob sie im Kernbau als Git-LFS-Datei oder per Build-Schritt entsteht, ist offen.

## Was der Kartenserver sieht
Nach der Bestätigung: Kachelkoordinaten (also das Reisegebiet) und die IP. Nicht gesendet werden Stopps, Namen, Notizen, Cookies und Referrer. Mit aktivem VPN sieht der Server nur die VPN-IP. Eine Web-App kann nicht erkennen, ob das VPN läuft, der Dialog ist ein Hinweis und kein Schutz.

## Ungeprüft
- Die Nutzungsbedingungen von OpenFreeMap sind nicht vollständig gelesen. Die [Seite des Betreibers](https://openfreemap.org) nennt keine Grenzen, keine Schlüssel und keine Cookies, das ist seine Angabe. Die Passagen zu kommerzieller Nutzung und App-Quellenangabe habe ich nicht gesehen.
- iOS Safari: Verhalten von `referrerPolicy`, `window.confirm` in einer installierten PWA und WebGL-Leistung. WebKit ist in dieser Umgebung nicht installiert.
- Ob Zoom 4 für die Zielwahl genügt, ist Geschmack und nicht geprüft.
- Ein Ausfall oder eine Änderung von `tiles.openfreemap.org` lässt Stufe 2 scheitern. Der Spike hat dafür keinen Fehlerzustand.
- Die Quellenangabe von OpenFreeMap erscheint automatisch ("OpenFreeMap © OpenMapTiles Data from OpenStreetMap"). Ob das den Anforderungen genügt, ist nicht geprüft.

## Nachbau
```bash
PMTILES=/pfad/zu/go-pmtiles waypoint/tools/make-world.sh 20261207
cd waypoint && npx playwright test e2e/two-stage-map.spec.ts --trace off
```
