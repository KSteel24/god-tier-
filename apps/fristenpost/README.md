# Fristenpost

Deine Datenschutzrechte als Brief, mit Frist. Eine Offline-App für das iPhone und den Browser: ohne Konto, ohne Server, ohne Abhängigkeiten.

Hat eine Firma deine Daten, brauchst du den richtigen Brief mit dem richtigen Paragrafen und jemanden, der die Frist im Blick behält. Die App schreibt den Brief nach DSGVO, rechnet die Antwortfrist aus, legt sie mit Erinnerung in deinen Kalender und schreibt bei Fristablauf die nächste Stufe.

Die Gestaltung ist ein Einschreiben im Luftpost-Stil: Briefpapier mit Streifenrand, Poststempel, Fristen-Ring.

## Bedienung

1. **Recht wählen:** Auskunft (Art. 15), Löschung (Art. 17), Berichtigung (Art. 16), Werbung stoppen (Art. 21), Einwilligung widerrufen (Art. 7 Abs. 3), Daten mitnehmen (Art. 20).
2. **Angaben machen:** Firma, Anschrift, optional Kennung, Versandweg (Einschreiben, Brief, E-Mail, Formular), dein Absender. Fehlt etwas, bleibt im Brief ein `[PLATZHALTER]` stehen und ist gelb markiert. Dein Absender wird auf Wunsch für das nächste Mal gemerkt.
3. **Brief ansehen:** Kopieren, Teilen oder Drucken (PDF). Dazu steht die voraussichtliche Antwortfrist.
4. **Abgeschickt:** Der Brief wandert in den Umschlag, der Poststempel zeigt das Datum, die Frist läuft. Fehlen noch Angaben, fragt die App vorher nach.
5. **Vorgänge:** Ein Ring zählt die Tage. Zustände: Entwurf, Läuft, Bald fällig, Überfällig, Beantwortet, Beschwerde gesendet. Dringendes steht oben, der Reiter zeigt die Zahl.
6. **Nächste Stufe:** Nach Fristablauf schreibt die App die **Erinnerung** (mit neuer Frist), danach die **Beschwerde** an die Aufsichtsbehörde (Art. 77). Die Frist lässt sich bei mitgeteilter Verlängerung auf drei Monate setzen.
7. **Kalender:** Die Frist als `.ics` mit Erinnerungen drei und ein Tag vorher.

## Wie die Frist gerechnet wird

Antwortfrist nach Art. 12 Abs. 3 DSGVO: ein Monat ab Eingang. Eingang = Versand plus 3 Tage Postlauf. Fällt das Ende auf ein Wochenende oder einen bundeseinheitlichen Feiertag (Neujahr, Karfreitag, Ostermontag, 1. Mai, Christi Himmelfahrt, Pfingstmontag, 3. Oktober, 25. und 26. Dezember), gilt der nächste Werktag. Feiertage deines Bundeslandes sind nicht enthalten. Das ist eine Orientierung, keine Rechtsberatung.

## Datenschutz

- Kein Server, keine Auswertung, keine Fremdschriften, kein CDN. Die Content-Security-Policy sperrt jede Verbindung (`connect-src 'none'`), ein Test prüft das im Browser.
- Vorgänge und dein Absender liegen nur im `localStorage` dieses Geräts. *Alles löschen* räumt sie ab. *Sichern* erzeugt eine Datei, *Wiederherstellen* liest sie streng geprüft ein.
- Sicherheit und Grenzen: [SECURITY.md](SECURITY.md).

## Entwicklung

Node 20 oder neuer, keine Pakete nötig.

```
cd apps/fristenpost
node serve.mjs          # http://localhost:8080
npm test                # Kern, Briefe, Fristen, Kalender, Speicher, Bau, statische Prüfung
node test/e2e.mjs       # Browser-Abnahme mit Playwright (nur dafür nötig)
node build.mjs          # nach jeder Änderung: Build-Kennung und Service Worker neu erzeugen
node make-icons.mjs     # Symbole und iPhone-Startbilder neu zeichnen
```

Aufbau: [ARCHITECTURE.md](ARCHITECTURE.md). Änderungen: [CHANGELOG.md](CHANGELOG.md).

## Qualitätssicherung

| Ebene | Was geprüft wird |
|---|---|
| Datum (`dates.js`) | Monatsende, Schaltjahr, Wochenende, Ostern gegen bekannte Daten (2000 bis 2040), bundesweite Feiertage, Frist über Neujahr und Karfreitag |
| Briefe (`letters.js`) | Jedes Recht mit seinen Paragrafen, Auskunft mit allen Pflichtpunkten (Art. 15 Abs. 1 und 2), Platzhalter statt Erfindungen, Aufbau, Stil (keine Gedankenstriche, keine Fehlwerte) |
| Kalender (`ical.js`) | RFC-5545-Aufbau, ganztägiger Termin, Erinnerungen, Maskierung, Falten auf 75 Byte ohne UTF-8-Bruch |
| Vorgänge (`cases.js`, `storage.js`) | Zustände, nächster Schritt, Sortierung, Sicherung hin und zurück, Import gegen Schadinhalt (Prototype-Pollution, Längen, fremde Felder, reservierte Kennungen) |
| Statische Prüfung | Keine unsicheren Aufrufe, keine Fremdadressen, jede Kennung gibt es, jeder Import wird offline mitgeliefert, strenge CSP, Startbilder und Symbole echt, Karten passen zu den Vorlagen |
| Browser (Chromium) | Ganzer Ablauf inklusive Eskalation und Kalenderdatei, Sicherung, Angriffsmuster, Offline, Kontrast hell und dunkel, 44-px-Tippflächen, reduzierte Bewegung, Einführung, iPhone-Hinweis |
| CI (GitHub) | Version aktuell und alle Tests bei jeder Änderung, vor der Veröffentlichung dieselben Prüfungen |

## Veröffentlichung

Gemeinsam mit dem Anonymisierer über `.github/workflows/pages.yml`: Der Anonymisierer liegt an der Wurzel, die Fristenpost im Unterordner `fristenpost/`. Adresse: `https://<GITHUB-NAME>.github.io/god-tier-/fristenpost/`. Auf dem iPhone in Safari öffnen, Teilen, *Zum Home-Bildschirm*.

## Unterstützte Geräte

iOS und iPadOS 16.4 oder neuer, aktuelle Versionen von Safari, Chrome, Edge und Firefox.

## Lizenz

MIT, siehe `LICENSE` im Repository.
