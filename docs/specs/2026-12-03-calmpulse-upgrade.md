# CalmPulse Upgrade: Abendablauf, Funken, Klang, Glas

Zweck: Sir schläft schneller ein und erreicht die App mit einem Griff. Kernnutzen in drei Sätzen: Die App öffnet je nach Tageszeit oder Deep-Link sofort den passenden Ablauf, das Brain-Dump entschärft Gedanken sichtbar und lässt sie bis zum Morgen ruhen, ein rein berechneter Klang und ein Auto-Dimmer begleiten das Einschlafen. Alles bleibt offline und ohne Fremdressourcen.

Stack: unverändert (Vanilla-JS, ES-Module, Web Audio, Canvas 2D, IndexedDB, Service Worker). Neue Logik liegt DOM-frei unter `apps/calmpulse/src/lib/` und wird mit `node:test` geprüft.

## Anforderungen
- R10 Einstieg: `parseMode(search)` liefert `panic`, `checkin` oder `null`. `?mode=panic` startet sofort den Seufzer und beendet ihn nach genau 60 Sekunden. `?mode=checkin` öffnet den Check-in. `pickView(date, mode)` wählt ohne Modus von 6:00 bis 10:59 den Check-in, sonst den Abend-Reset.
  - Unbekannte Werte und fehlender Parameter ergeben `null`.
  - Der Notfall-Seufzer läuft bei `prefers-reduced-motion` mit Text statt Bewegung.
- R11 Schlaf-Dimmer: `dimLevel(idleMs)` liefert 0 bis 180000 ms, danach stufenlos linear bis 0,85 bei 480000 ms, darüber bleibt es 0,85. Eine Berührung oder Taste setzt die Uhr zurück, der Dimmer wirkt nur im Atem-Modus.
  - Negative oder ungültige Werte ergeben 0.
- R12 Tresor: `vaultUnlock(now)` liefert den nächsten 9:00-Uhr-Zeitpunkt in lokaler Zeit, ab 9:00 Uhr den des Folgetags. `isLocked(note, now)` ist wahr, solange `unlockAt` in der Zukunft liegt. "Aufbewahren" speichert `unlockAt`, die Liste zeigt gesperrte Notizen nur mit Freigabezeit und ohne Text. Notizen ohne `unlockAt` bleiben lesbar.
  - Der Tresor ist ein Verhaltensschutz, keine Verschlüsselung. Export und Löschen funktionieren unverändert.
- R13 Funken: "Verbrennen" erzeugt je Wort Bernstein-Funken auf einem Canvas. `spawnSparks(rects, rng)` erzeugt höchstens 400 Funken innerhalb der Rechtecke, `stepSparks(list, dtMs)` lässt sie steigen und verblassen und entfernt abgelaufene.
  - Der Text wird nicht gespeichert (das Verhalten aus dem Brain-Dump bleibt). Bei `prefers-reduced-motion` entfällt der Effekt.
- R14 Klang: Braunes Rauschen und Regenrauschen entstehen rechnerisch (`brownNoise(n, rng)`, `rainNoise(n, rng, rate)` als `Float32Array` in [-1, 1]), keine Audiodatei. `soundGain(elapsedMs)` liefert 1 bis 15 Minuten, fällt dann linear auf 0 bei 20 Minuten, danach 0. Optional gibt ein tiefer Sinus (110 Hz) beim Ausatmen einen sanften Impuls.
  - Start nur per Tipp (iOS-Regel). Der Ringschalter am iPhone und die Bildschirmsperre können Web Audio stummschalten.
- R15 Glas: Tab-Leiste `rgba(18, 20, 26, 0.78)` mit `blur(28px)` und gleitender Pill unter dem aktiven Tab. Karten bekommen einen umlaufenden Specular-Rim. Jeder Phasenwechsel sendet eine Lichtwelle über die Blüte.
  - Bewegung nur über `transform` und `opacity`, bei `prefers-reduced-motion` ohne Animation.
- R16 Verlässlichkeit: weiter offline und ohne Netz, CSP ohne Inline-Code, Tippflächen mindestens 44 px, Kontrast mindestens 4,5:1, Service Worker nur mit Dateien der eigenen Version.

## Zustände
- Panic-Lauf: bereit, läuft (Restzeit sichtbar), nach 60 Sekunden beendet mit Text "Geschafft".
- Dimmer: wach (0), dimmt (0 bis 0,85), zurückgesetzt bei Berührung.
- Klang: aus, Braun, Regen, mit oder ohne Atem-Impuls, nach 20 Minuten aus.
- Tresor: gesperrt mit Freigabezeit, frei und lesbar nach 9:00 Uhr.
- Fehler: Web Audio fehlt oder wird blockiert, dann steht ein Hinweis statt Klang.

## Außerhalb des Umfangs
Verschlüsselung des Tresors, Bildschirm wachhalten, Hintergrundaudio bei gesperrtem Gerät, echte Audioaufnahmen.
