# Änderungen

Format nach "Keep a Changelog", Versionen nach SemVer.

## [1.0.0] – 2026-11-28

### Neu
- Briefe zu sechs Rechten nach DSGVO (Auskunft, Löschung, Berichtigung, Werbewiderspruch, Widerruf, Datenübertragung) und zwei Eskalationsstufen (Erinnerung, Beschwerde an die Aufsichtsbehörde).
- Fristenrechnung nach Art. 12 Abs. 3 DSGVO mit Postlauf, Wochenenden und bundesweiten Feiertagen, Verlängerung auf drei Monate.
- Vorgänge mit Zuständen, Fristen-Ring, nächstem Schritt und Dringlichkeitszähler.
- Kalenderdatei mit Erinnerungen, Kopieren, Teilen, Drucken oder PDF.
- Sicherung und Wiederherstellung als Datei, streng geprüft.
- Gestaltung im Luftpost-Stil mit Umschlag-Animation und Poststempel, Hell und Dunkel, reduzierte Bewegung.
- Einführung beim ersten Start, iPhone-Hinweis, Update-Hinweis, Startbilder, Manifest mit Kennung, mitwachsende Schrift, Offline-Betrieb.

### Sicherheit
- CSP ohne Verbindungen, kein Fremdcode, Eingaben nur als Text.
- Strenge Prüfung von Import und Speicher, reservierte Kennungen verboten.
- Rückfrage vor dem Abschicken, wenn Angaben im Brief fehlen.

### Technik
- Reine Module für Datum, Briefe, Kalender und Vorgänge mit eigenen Tests, statische Prüfung mit Gegenprobe, Browser-Abnahme, CI bei GitHub.
