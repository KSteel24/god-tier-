# Flow

Drei Gewohnheiten, drei geschwungene Glasbahnen, drei leuchtende Glaskugeln. Keine Zahlen, keine Serien, kein Text-Overload. Eine Offline-App für das iPhone und den Browser: ohne Konto, ohne Server, ohne Abhängigkeiten.

## Die Idee

Jede Gewohnheit ist eine Kugel auf ihrer Bahn (warmes Bernstein, Ozeanblau, Salbeigrün). Tippst du sie an, oder hältst du sie gedrückt, zieht ein sanfter Wellenring um sie, sie leuchtet auf und gleitet ein Stück weiter, mit Schwung. Dazu klingt ein feiner Glas- und Tropfenton.

**Nichts fällt auf Null.** Tippst du ein bis zwei Tage nicht, gleitet die Kugel nur langsam und sanft ein Stück zurück (Trägheit). Dahinter steckt ein kleines Gedächtnis aus Zeitstempeln: Jeder Tag, an dem du antippst, gibt Schwung, der mit etwa drei Tagen Abklingzeit verblasst. Ein Boden, der mit deinem Dranbleiben steigt, hält die Kugel immer über dem Anfang.

## Bedienung

- **Antippen oder Halten** (0,45 s) einer Kugel aktiviert sie. Pro Tag zählt das erste Antippen. Weitere am selben Tag geben nur Rückmeldung (leiser, mit kleinem Schwung).
- **Menü unten** (drei Punkte): Namen der drei Gewohnheiten ändern, Klang an oder aus, Sichern, Wiederherstellen, Alles löschen.
- Tastatur: Tab zur Kugel, Enter oder Leertaste. Sprachausgabe meldet "aktiviert".

## Das Gedächtnis (`flow.js`)

| Größe | Wert |
|---|---|
| Schwung eines Tages | 0,62 |
| Abklingzeit | 3 Tage |
| Position | Boden plus (1 minus Boden) mal (1 minus e hoch minus Schwung) |
| Boden | 0,1 bis 0,5, wächst mit der Zahl der Tage, an denen du dran warst |

Gerechnet wird aus den gespeicherten Zeitstempeln, in Ortszeit des Geräts. Stetig, nie unter dem Boden, nie über 1.

## Datenschutz

Kein Server, keine Auswertung, keine Fremdschriften. Die CSP sperrt jede Verbindung. Zeitstempel und Namen liegen im `localStorage` dieses Geräts; *Alles löschen* räumt vollständig ab, ohne dass danach etwas nachgeschrieben wird. Die Sicherungsdatei ist nicht verschlüsselt.

## Entwicklung

```
cd apps/flow
node serve.mjs && npm test && node test/e2e.mjs
node build.mjs          # nach jeder Änderung
node make-icons.mjs     # Symbol und Startbilder
```

## Qualitätssicherung

51 Tests: Gedächtnis (Abklingen, Boden, Tageswechsel um Mitternacht), Bahnen (nie überlappend bei acht Bildschirmgrößen), Speicher und Import, Klang, Bau, statische Prüfung. Die Browser-Abnahme prüft unter anderem: gefärbte Bahnen im Bild, Wellen beim Antippen, Schwung, Halten löst genau einmal aus, Klang an und aus, Trägheit mit gestellter Uhr (nach drei Monaten Pause ruht die Kugel auf dem Boden), Offline, reduzierte Bewegung, Kontrast, Tippflächen, sechs Bildschirmgrößen.

## Veröffentlichung und Geräte

Im Unterordner `flow/` über `pages.yml`. iOS und iPadOS 16.4 oder neuer. Die App ist dunkel gestaltet.

## Lizenz

MIT, siehe `LICENSE` im Repository.
