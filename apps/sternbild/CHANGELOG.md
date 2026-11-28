# Änderungen

Format nach "Keep a Changelog", Versionen nach SemVer.

## [1.0.0] – 2026-11-28

### Neu
- Gewohnheiten als Sternbilder: Jeder Tag entzündet einen Stern, acht Sternbilder mit fünf bis neun Sternen, Umriss als Ziel.
- Fortschritt geht nie verloren: Sterne zählen alle Tage, die Serie bestimmt den Glanz (warm, golden, Nova).
- Wolkentage (zwei in sieben Tagen) lassen die Serie ruhen, Nachtragen bis sechs Tage zurück.
- Atlas mit Rang (Funke bis Himmelsarchitekt), Zahlen, vollendeten Sternbildern und Katalog.
- Animationen: Aufleuchten mit Funken, Linie zeichnet sich, Sternschnuppe bei Meilensteinen, Feier mit Sternbild-Zeichnung und Sachsatz.
- Sternenspur der letzten zwölf Wochen, Quote der letzten 30 Tage, "Mein Grund" pro Gewohnheit.
- Erinnerung als Kalenderdatei (tägliche oder wöchentliche Wiederholung mit Alarm), Sicherung und Wiederherstellung als Datei, Archiv.
- Einführung, iPhone-Hinweis, Update-Hinweis, Startbilder, Manifest mit Kennung, mitwachsende Schrift, Offline-Betrieb, Tageswechsel um Mitternacht.

- Lebendiger Nachthimmel auf Leinwand (Tiefenschichten, Sog beim Scrollen, Sternschnuppen, Tageszeitfarbe), Flug des Sterns mit Schweif und Einschlag, Feier mit Sternenstaub.
- Mondphase in der Kopfzeile, berechnet aus dem Datum.
- Klang aus Schwingungen (ein Ton je Stern, Melodie beim fertigen Sternbild), standardmäßig aus; Vibration, wo das Gerät sie kann.
- Teilbares Bild des vollendeten Sternbilds ohne den Namen der Gewohnheit.
- Vier Farbwelten (Gold, Eisblau, Rosé, Mint), Wochenrhythmus und stärkster Wochentag im Atlas, Rang-Aufstieg mit Hinweis.
- Gestaffelte Auftritte, weiche Übergänge, Schalter für den Hintergrund.

### Sicherheit
- CSP ohne Verbindungen, kein Fremdcode, Eingaben nur als Text.
- Strenge Prüfung von Import und Speicher, reservierte Kennungen verboten, Grenzen für Menge und Länge.

### Technik
- Reine Module für Datum, Sternbilder, Serien und Kalender mit eigenen Tests, statische Prüfung, Browser-Abnahme mit gestellter Uhr, CI bei GitHub.
