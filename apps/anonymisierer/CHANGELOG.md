# Änderungen

Format nach "Keep a Changelog", Versionen nach SemVer.

## [1.0.0] – 2026-11-28

### Neu
- Erkennen von E-Mail, IBAN (Prüfsumme), Kartennummer (Luhn), Telefon, IP-Adresse, Adresse, Name mit Anrede, Kennnummern, Geburtsdatum, Passwörtern, Schlüsseln und eigenen Begriffen.
- Schwärzen mit Platzhaltern, Zurückholen der KI-Antwort, Sicherheitsstufe vorher und nachher.
- Bedienung im Blatt: Antippen, Wort antippen, Stift (Finger ziehen).
- Gestaltung als Akte: Aktenordner, Schreibmaschinenpapier, Textmarker, Edding, Stempel, Aktenvernichter, leere Szene.
- Selbstvernichtung nach Pause (einstellbar), Zwischenablage wird beim Vernichten geleert.
- Einführung beim ersten Start, iPhone-Hinweis, Update-Hinweis, gegliederte Einstellungen, Tastenkürzel.
- Offline-App (Service Worker), Manifest mit Kennung, iPhone-Startbilder (hell und dunkel), App-Symbole.
- Mitwachsende Schrift (Dynamic Type), "Bewegung reduzieren", Hell und Dunkel, Tippflächen mindestens 44 px.

### Sicherheit
- CSP ohne Verbindungen, kein Fremdcode, Nutzertext nur als Text.
- Platzhalter im Originaltext werden nicht verfälscht.
- Beim Vernichten wird die Zwischenablage geleert, wenn dort echte Daten lagen.

### Technik
- Aufbau in Module, statische Prüfung (mit Gegenprobe), Verhaltens- und Browser-Tests, CI bei GitHub, Veröffentlichung nur nach grünen Tests.
