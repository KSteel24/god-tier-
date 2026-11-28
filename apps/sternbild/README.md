# Sternbild

Jede Gewohnheit ein Sternbild. Jeder Tag, den du es schaffst, entzündet einen Stern. Sind alle Sterne an, ist das Sternbild vollendet, und das nächste beginnt. Eine Offline-App für das iPhone und den Browser: ohne Konto, ohne Server, ohne Abhängigkeiten.

## Die Idee

Die üblichen Gewohnheits-Tabellen bestrafen dich: Reißt die Serie, steht dort wieder eine Null. Das demotiviert genau dann, wenn du Rückenwind brauchst. Sternbild trennt zwei Dinge:

- **Sterne sind dein Fortschritt und gehen nie verloren.** Du sammelst sie über alle Tage, auch mit Lücken. Reißt eine Serie, bleiben deine Sterne.
- **Die Serie ist der Glanz.** Sie lässt die Sterne heller leuchten: ab 3 Tagen warm, ab 7 golden, ab 30 mit pulsierendem Lichthof.
- **Ein Wolkentag lässt die Serie ruhen.** Krank, auf Reisen, ein ruhiger Tag: Zwei Wolkentage in sieben Tagen brechen nichts.
- **Du sammelst den Himmel.** Acht Sternbilder (Kassiopeia, Leier, Schwan, Delphin, Großer Wagen, Orion, Löwe, Skorpion) mit je fünf bis neun Sternen. Fertige landen im Atlas, der Katalog zeigt, welche dir noch fehlen. Der Rang wächst mit deinen Sternen: Funke, Glimmer, Sternenwächter und weiter bis Himmelsarchitekt.

Der Umriss des nächsten Sternbilds ist schon schwach zu sehen. Du siehst also, worauf du hinarbeitest.

## Was die App lebendig macht

Alles wird auf dem Gerät gezeichnet und berechnet, nichts kommt aus dem Netz.

- **Lebendiger Nachthimmel:** Hinter allem funkeln Sterne in Tiefenschichten, sie wandern beim Scrollen leicht mit, gelegentlich fliegt eine Sternschnuppe. Die Grundfarbe folgt der Tageszeit (Nacht, Dämmerung). Höchstens etwa 30 Bilder je Sekunde, Pause bei verstecktem Fenster.
- **Entzünd-Ritual:** Ein goldener Stern mit Schweif fliegt vom Knopf in sein Sternbild, schlägt dort mit Lichtwelle ein und zeichnet die Linie. Beim letzten Stern bleibt das fertige Sternbild stehen, bis die Feier vorbei ist.
- **Feier:** Das Sternbild zeichnet sich Stern für Stern, Sternenstaub steigt auf, dazu ein Satz über das Sternbild. Auf Wunsch als **Bild zum Teilen** (1080 x 1350). Das Bild zeigt Sternbild, Anzahl der Tage und Datum, nie den Namen deiner Gewohnheit.
- **Mondphase:** Der Mond in der Kopfzeile zeigt die echte Phase des Tages, aus dem Datum berechnet.
- **Klang (aus, bis du ihn einschaltest):** Jeder Stern hat einen Ton einer Pentatonik, ein fertiges Sternbild ist eine kleine Melodie. Erzeugt aus Schwingungen, ohne Dateien. Auf Geräten mit Vibration gibt es zusätzlich ein kurzes Brummen (iPhone: nicht).
- **Vier Farbwelten:** Gold, Eisblau, Rosé, Mint. Jede Paarung von Schrift auf Leuchtfarbe hat mindestens 4,5:1 Kontrast.
- **Wochenrhythmus** im Atlas: Sterne je Tag der laufenden Woche, nach ein paar Wochen dein stärkster Wochentag.
- **Rang-Aufstieg** mit Sternschnuppe, Karten, die gestaffelt einfliegen, weiche Übergänge zwischen den Bereichen.
- **Bewegung reduzieren** (Systemeinstellung): Der Himmel steht still, nichts fliegt, nichts gleitet. Information geht dabei nie verloren. Den Hintergrund kann man zusätzlich in „Mehr“ ausschalten.

## Bedienung

1. **Himmel:** Gewohnheit anlegen (Vorschläge oder eigener Name, optional „Mein Grund“), Wochentage wählen. Dann auf „Entzünden“ tippen, wenn du es getan hast. Noch einmal tippen nimmt den Stern zurück.
2. **Karte antippen:** Großes Sternbild, Serie, beste Serie, Sterne gesamt, Quote der letzten 30 Tage, die Sternenspur der letzten 12 Wochen. In der Wochenleiste tippst du einen Tag an: leer, Stern, Wolkentag. So trägst du bis zu sechs Tage nach.
3. **Atlas:** Rang, Zahlen, vollendete Sternbilder, Katalog.
4. **Mehr:** Sicherung als Datei, Archiv, alles löschen.

Bei einem Meilenstein (3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 300, 365 Tage in Folge) fliegt eine Sternschnuppe. Bei einem vollendeten Sternbild zeichnet es sich Stern für Stern, mit einem Satz dazu.

## Erinnerungen, ehrlich

Eine Web-App auf dem iPhone kann ohne Internet nicht zuverlässig im Hintergrund an dich denken. Statt eine Funktion vorzutäuschen, übergibt Sternbild die Erinnerung an die Kalender-App: Uhrzeit bei der Gewohnheit einstellen, dann „Erinnerung in den Kalender“. Die Datei enthält eine tägliche oder wöchentliche Wiederholung mit Alarm zur gewählten Zeit.

## Datenschutz

- Kein Server, keine Auswertung, keine Fremdschriften, kein CDN. Die Content-Security-Policy sperrt jede Verbindung (`connect-src 'none'`), ein Test prüft das im Browser.
- Alles liegt im `localStorage` dieses Geräts. *Alles löschen* räumt es vollständig ab. *Sichern* erzeugt eine Datei, *Wiederherstellen* liest sie streng geprüft ein.
- Sicherheit und Grenzen: [SECURITY.md](SECURITY.md).

## Entwicklung

Node 20 oder neuer, keine Pakete nötig.

```
cd apps/sternbild
node serve.mjs          # http://localhost:8080
npm test                # Kern, Sternbilder, Serien, Kalender, Speicher, Bau, statische Prüfung
node test/e2e.mjs       # Browser-Abnahme mit Playwright (nur dafür nötig)
node build.mjs          # nach jeder Änderung: Build-Kennung und Service Worker neu erzeugen
node make-icons.mjs     # Symbole und iPhone-Startbilder neu zeichnen
```

Aufbau: [ARCHITECTURE.md](ARCHITECTURE.md). Änderungen: [CHANGELOG.md](CHANGELOG.md).

## Qualitätssicherung

| Ebene | Was geprüft wird |
|---|---|
| Datum (`dates.js`) | Monats-, Jahres- und Schaltjahresgrenzen, Zeitumstellung, Wochenbeginn Montag, Ortszeit statt UTC |
| Mond (`moon.js`) | Neumond, Vollmond und Viertel an bekannten Tagen aus astronomischen Tabellen, acht Namen, Pfad der beleuchteten Fläche |
| Klang und Einstellungen | Ton je Stern, hörbarer Bereich, Zeitordnung, Spielen ohne Absturz auch bei gesperrtem Klangraum; Einstellungen nur aus der Liste bekannter Werte |
| Sternbilder (`sky.js`) | Jede Figur hängt zusammen, kein Stern ohne Linie, keine Linie durch einen fremden Stern, Fortschritt über beliebig viele Stufen |
| Serien (`habits.js`) | Serie, beste Serie, freie Tage, Bonus-Sterne, Wolkentage mit Zwei-pro-Woche-Regel in jedem Fenster, Nachtragen nur sechs Tage, Rang, Import gegen Schadinhalt |
| Kalender (`ical.js`) | RFC-5545-Aufbau, Wiederholungsregel, Maskierung, Falten auf 75 Byte ohne UTF-8-Bruch |
| Statische Prüfung | Keine unsicheren Aufrufe, keine Fremdadressen, jede Kennung gibt es, jeder Import wird offline mitgeliefert, strenge CSP, Startbilder und Symbole echt |
| Browser (Chromium) | Ganzer Ablauf, Vollendung mit Feier, Meilenstein, Rang-Aufstieg, Sicherung, Angriffsdateien, Tageswechsel um Mitternacht, Offline, funkelnder Himmel (Bild ändert sich von selbst), Flug des Sterns, Klang an und aus, vier Farbwelten mit Kontrast, Teilen-Bild als echte PNG-Datei, reduzierte Bewegung, 44-px-Tippflächen, Breiten von 320 bis 768 px |
| CI (GitHub) | Version aktuell und alle Tests bei jeder Änderung, vor der Veröffentlichung dieselben Prüfungen |

## Veröffentlichung

Gemeinsam mit den anderen Apps über `.github/workflows/pages.yml`, im Unterordner `sternbild/`. Adresse: `https://<GITHUB-NAME>.github.io/god-tier-/sternbild/`. Auf dem iPhone in Safari öffnen, Teilen, *Zum Home-Bildschirm*.

## Unterstützte Geräte

iOS und iPadOS 16.4 oder neuer, aktuelle Versionen von Safari, Chrome, Edge und Firefox. Die App ist bewusst nur dunkel gestaltet (Nachthimmel).

## Lizenz

MIT, siehe `LICENSE` im Repository.
