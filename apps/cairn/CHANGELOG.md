# Änderungen

Format nach "Keep a Changelog", Versionen nach SemVer.

## [1.0.0] – 2026-11-28

### Neu
- Gewohnheiten setzen Steine auf einen Turm im ruhigen Wasser, eine Woche lang. Drei bis vier Gewohnheiten, umbenennbar.
- Eigene Rigid-Body-Physik: Stein ziehen oder antippen, er sinkt, setzt sich und balanciert sich aus. Fällt er ins Wasser, kehrt er zurück.
- Steine mit Textur, Lichtkante und Schatten; Spiegelung im Wasser mit Wellenverzerrung; Wellenring beim Aufsetzen und leise Ringe vom Fels.
- Licht nach echter Tageszeit.
- Klang aus Rauschen und Schwingungen (Steinton nach Größe, Plätschern), Schalter oben rechts. Taptic-Rückmeldung über unsichtbaren `switch`.
- Langes Halten auf dem Turm zeigt Woche, Datum und Zählung.
- Archipel: frühere Wochentürme nebeneinander, Wischen oder Pfeile. Wochenwechsel um Mitternacht.
- Sicherung und Wiederherstellung als Datei, Einführungshinweis, iPhone-Hinweis, Update-Hinweis, Startbilder, Manifest, Offline-Betrieb.

### Sicherheit
- CSP ohne Verbindungen, kein Fremdcode, Eingaben nur als Text.
- Strenge Prüfung von Import und Speicher.

### Technik
- Physik, Steine, Licht, Wellen, Kalender, Speicher, Spiel und Klang als reine Module mit eigenen Tests, statische Prüfung, Browser-Abnahme mit gestellter Uhr, CI bei GitHub.
- Behoben vor der Veröffentlichung: ein Stein, der mitten im Fall gespeichert wurde, hing nach dem Laden in der Luft; ein ganzer Turm konnte ewig leise schaukeln (2 von 3200 Würfen).
