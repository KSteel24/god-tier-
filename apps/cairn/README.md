# Cairn

Jede Gewohnheit setzt einen Stein. Ein Steinturm wächst im ruhigen Wasser, eine Woche lang. Eine Offline-App für das iPhone und den Browser: ohne Konto, ohne Server, ohne Abhängigkeiten.

## Die Idee

Ein Cairn ist ein Steinturm, den Wanderer als Wegmarke bauen. Jeder Stein ist ein Moment der Aufmerksamkeit. Keine Zahlen, keine Serien, kein Druck: Man sieht, was man getan hat, wie man einen Turm sieht.

- Unten stehen nur deine drei oder vier Gewohnheiten, in feiner Schrift: **01 ATMEN • 02 LESEN • 03 BEWEGUNG**. Daneben ein kleines Plus zum Bearbeiten.
- **Tippe eine Gewohnheit an.** Oben erscheint ein neuer, flacher Flussstein. Schiebe ihn waagerecht und lass los, oder tippe ihn direkt an. Er sinkt langsam, setzt sich auf den Turm und balanciert sich aus.
- **Er kann herunterfallen.** Stehen die Steine schlecht, kippt einer ins Wasser. Dann platscht es, und derselbe Stein erscheint wieder oben. Nichts geht verloren, nur das Üben bleibt.
- **Halte den Turm gedrückt**, dann siehst du die Woche (zum Beispiel `KW 48 · 23.–29. NOV`) und die gestapelten Gewohnheiten (`ATMEN 3 • LESEN 2`).
- **Wische nach rechts**, um frühere Wochen zu besuchen. Ihre Türme stehen nebeneinander im Wasser, jeder mit eigenem Fels. Der Pfeil am Rand tut dasselbe.
- Das Licht folgt der **echten Tageszeit**: warmes Morgenlicht, klarer Tag, goldener Abend, Dämmerung, Nacht.

## Wie es sich anfühlt

- Ein Stein hat Gewicht. Eine eigene Physik für konvexe Vielecke mit Reibung, Schlaf und Warmstart, gemessen auf Standfestigkeit: Bei sorgfältiger Ablage bleibt praktisch jeder Stein liegen, bei schlampiger meist auch.
- Steine werden nach oben kleiner und sind flach und breit wie echte Stapelsteine. Jede Gewohnheit hat ihren Gesteinston (Granit, Schiefer, Sandstein, Basalt).
- Beim Aufsetzen zieht ein **Wellenring** über das Wasser. Er ist ein gedämpftes Wellenpaket und verschiebt die **Spiegelung** der Steine. Ganz langsam gehen auch ohne Anlass leise Ringe vom Fels aus.
- **Klang** ohne Dateien: gefiltertes Rauschen und ein kurzer Ton, tiefer bei großen und höher bei kleinen Steinen, mit leichter Variation, dazu ein leises Plätschern. Schalter oben rechts.
- **Taptic-Rückmeldung** auf dem iPhone über einen unsichtbaren Schalter (siehe Grenzen).

## Bedienung

| Geste | Wirkung |
|---|---|
| Gewohnheit unten antippen | neuer Stein wartet oben |
| Stein ziehen, loslassen | Stein fällt dort, wo du loslässt |
| Stein antippen | Stein fällt sofort |
| Turm gedrückt halten | Woche und Zählung erscheinen |
| Nach rechts oder links wischen | frühere Woche, zurück zur aktuellen |
| Plus unten rechts | Gewohnheiten umbenennen, hinzufügen (bis vier), entfernen, sichern |

Pro Woche passen 35 Steine. Danach ist der Turm vollendet.

## Datenschutz

- Kein Server, keine Auswertung, keine Fremdschriften, kein CDN. Die Content-Security-Policy sperrt jede Verbindung (`connect-src 'none'`), ein Test prüft das im Browser.
- Alle Steine, ihre Lagen und Zeitstempel liegen im `localStorage` dieses Geräts. *Alles löschen* räumt vollständig ab. *Sichern* erzeugt eine Datei, *Wiederherstellen* liest sie streng geprüft ein.
- Sicherheit und Grenzen: [SECURITY.md](SECURITY.md).

## Entwicklung

Node 20 oder neuer, keine Pakete nötig.

```
cd apps/cairn
node serve.mjs          # http://localhost:8080
npm test                # Physik, Steine, Licht, Wellen, Kalender, Speicher, Spiel, Klang, Bau, statische Prüfung
node test/e2e.mjs       # Browser-Abnahme mit Playwright (nur dafür nötig)
node build.mjs          # nach jeder Änderung: Build-Kennung und Service Worker neu erzeugen
node make-icons.mjs     # Symbol und iPhone-Startbilder neu zeichnen
```

Aufbau: [ARCHITECTURE.md](ARCHITECTURE.md). Änderungen: [CHANGELOG.md](CHANGELOG.md).

## Qualitätssicherung

| Ebene | Was geprüft wird |
|---|---|
| Physik (`physics.js`) | Masse und Trägheit exakt, Stoßpunkte und Normalen, Ruhelage, Aufprallgeschwindigkeit nach Formel, Türme aus Rechtecken, Kippen bei zu weit außen, Reibung an flacher und steiler Neigung, Wiederholbarkeit, nie NaN oder Explosion |
| Steine (`stones.js`) | 300 Formen mal drei Größen: konvex, flach, endlich; echte Türme mit 24 Wurfreihen bei sorgfältiger und schlampiger Ablage; Regressionsfälle für Türme, die früher ewig leise wackelten |
| Licht und Wellen | jede Uhrzeit liefert gültige Farben, kein Sprung, Mitternacht schließt an, Schrift unten zu jeder Uhrzeit mindestens 4,5:1; Wellen: Front, Abklingen, Symmetrie |
| Spiel (`game.js`) | Antippen, Drosselung, Warteschlange, Fallen und Setzen, Platscher mit Rückkehr des Steins, Speichern mitten im Fall, Wochenwechsel, Archiv, Obergrenzen |
| Speicher (`store.js`) | strenger Import gegen Schadinhalt, Grenzen, doppelte Kennungen, nichts Eigenes bedeutet nichts speichern |
| Klang | Tonhöhe nach Größe, Lautstärke nach Aufprall, nie unhörbar oder übersteuernd, kein Absturz ohne Klangraum |
| Browser (Chromium) | Retina-Leinwand, Zeile unten, Ziehen und Loslassen, Taptic-Schalter, Klang an und aus, langes Halten, Archipel mit Wischen, Wochenwechsel um Mitternacht mit gestellter Uhr, Licht zu vier Tageszeiten, Menü, Angriffsdateien, Offline, reduzierte Bewegung, Bildrate im Ruhezustand, sechs Bildschirmgrößen |
| CI (GitHub) | Version aktuell und alle Tests bei jeder Änderung, vor der Veröffentlichung dieselben Prüfungen |

## Veröffentlichung

Gemeinsam mit den anderen Apps über `.github/workflows/pages.yml`, im Unterordner `cairn/`. Auf dem iPhone in Safari öffnen, Teilen, *Zum Home-Bildschirm*.

## Unterstützte Geräte

iOS und iPadOS 16.4 oder neuer, aktuelle Versionen von Safari, Chrome, Edge und Firefox. Die App ist bewusst nur dunkel eingefasst; das Licht ändert sich mit der Tageszeit.

## Lizenz

MIT, siehe `LICENSE` im Repository.
