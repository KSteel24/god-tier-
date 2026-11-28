# Anonymisierer

Text vor dem Senden an eine KI lokal anonymisieren und die Antwort zurückübersetzen. Eine Offline-App für das iPhone und den Browser: ohne Konto, ohne Server, ohne Abhängigkeiten.

Die Gestaltung ist eine Akte, die man selbst schwärzt: Karteireiter, Schreibmaschinenpapier, Textmarker, Edding, Stempel und ein Aktenvernichter.

## Bedienung

1. **Einfügen:** Text aus der Zwischenablage holen (oder tippen und *Prüfen*). Privates ist gelb markiert: E-Mail, IBAN, Kartennummer, Telefon, IP-Adresse, Adresse, Name mit Anrede, Kennnummern, Geburtsdatum, Passwörter und Schlüssel sowie eigene Begriffe.
2. **Entscheiden:** Eine gelbe Stelle antippen lässt sie sichtbar, ein Wort antippen schwärzt es zusätzlich. Mit dem **Stift** zieht man den Finger über Wörter (Edding). Per Tastatur und Screenreader gibt es die Liste *Einzelne Angaben prüfen*; Strg oder Cmd plus Enter löst die Hauptaktion aus.
3. **Schwärzen und kopieren:** Der Text liegt sofort in der Zwischenablage, die Stellen zerfallen in Buchstabensalat, schwarze Balken mit Platzhalter (`<EMAIL_1>`) überkleben sie, ein Stempel schlägt ein.
4. **Zurückholen:** Die Antwort der KI einfügen. Die Platzhalter entschlüsseln sich zu den echten Angaben.

Jedes Blatt trägt ein Aktenzeichen und eine **Sicherheitsstufe** (OFFEN, VERTRAULICH, STRENG GEHEIM), vorher und nachher: `STUFE STRENG GEHEIM → OFFEN`. Nach einer einstellbaren Pause **vernichtet sich die Akte von selbst** (Standard 1 Stunde). *Akte vernichten* leert auch die Zwischenablage, wenn dort echte Daten lagen.

## Datenschutz und Sicherheit

- Kein Server, keine Auswertung, keine Fremdschriften, kein CDN, keine Abhängigkeiten.
- Die Content-Security-Policy sperrt jede Verbindung der Seite (`connect-src 'none'`). Ein Test prüft im Browser, dass keine Anfrage nach außen geht.
- Die Zuordnung Platzhalter zu Angabe liegt nur in `sessionStorage` (weg beim Schließen des Tabs oder durch die Selbstvernichtung). Dauerhaft liegen nur Einstellungen und die eigene Begriffsliste.
- Bedrohungsmodell und ehrliche Grenzen: [SECURITY.md](SECURITY.md).

## Entwicklung

Node 20 oder neuer, keine Pakete nötig.

```
cd apps/anonymisierer
node serve.mjs          # http://localhost:8080
npm test                # Kern, Speicher, Bewegung, Bau, statische Prüfung
node test/e2e.mjs       # Browser-Abnahme mit Playwright (nur dafür nötig)
node build.mjs          # nach jeder Änderung: Build-Kennung und Service Worker neu erzeugen
node make-icons.mjs     # Symbole und iPhone-Startbilder neu zeichnen
```

Aufbau und Entscheidungen: [ARCHITECTURE.md](ARCHITECTURE.md). Änderungen: [CHANGELOG.md](CHANGELOG.md).

## Qualitätssicherung

| Ebene | Was geprüft wird |
|---|---|
| Kern (`core.js`) | Erkennung mit Prüfsummen (IBAN mod 97, Karten per Luhn), Platzhalter, Hin und zurück, Sicherheitsstufe, Lang-Texte ohne Staus, Kollision von Platzhaltern |
| Speicher, Bewegung | Gesperrter Speicher, beschädigte Daten, getrennte Ablage, stabiler Zufall, Buchstabensalat |
| Statische Prüfung | Keine unsicheren Aufrufe, keine Fremdadressen, jede Kennung gibt es im HTML, jeder Import wird offline mitgeliefert, strenge CSP, Startbilder und Symbole echt und richtig groß, jeder Knopf benannt |
| Browser (Chromium) | Ganzer Ablauf mit Zwischenablage, Stift (Ziehen), Stempel, Aktenvernichter, Selbstvernichtung, Offline, 375 px und 1440 px, Kontrast hell und dunkel, 44-px-Tippflächen, Tastatur, Angriffsmuster, reduzierte Bewegung, Einführung, iPhone-Hinweis, Update-Hinweis, Schriftgröße |
| Gerät (iPhone, Safari und Home-Bildschirm) | Von Hand geprüft am 2026-11-28: Einfügen, Schwärzen und Kopieren, Zurückholen mit exakt dem Originaltext, Stift, Aktenvernichter, Flugmodus |
| CI (GitHub) | Version aktuell und alle Tests bei jeder Änderung; vor der Veröffentlichung dieselben Prüfungen |

Die statische Prüfung wurde mit absichtlich eingebauten Fehlern gegengeprüft.

## Veröffentlichung

`.github/workflows/pages.yml` prüft zuerst alles und veröffentlicht dann nur die App-Dateien (Liste aus `build.mjs`) auf GitHub Pages. Einmalig nötig: *Settings, Pages, Source: GitHub Actions*. Adresse: `https://<GITHUB-NAME>.github.io/god-tier-/`. Auf dem iPhone in Safari öffnen, Teilen, *Zum Home-Bildschirm*.

## Unterstützte Geräte

iOS und iPadOS 16.4 oder neuer (Regex-Lookbehind), aktuelle Versionen von Safari, Chrome, Edge und Firefox. Ältere Geräte starten die App nicht.

## Passt dazu

[Fristenpost](../fristenpost/README.md): Deine Datenschutzrechte als Brief, mit Frist. Liegt im Unterordner `fristenpost/` derselben Veröffentlichung.

## Lizenz

MIT, siehe `LICENSE` im Repository.
