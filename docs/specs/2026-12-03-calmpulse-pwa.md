# CalmPulse: PWA für Schlaf und Stressabbau

Zweck: Sir schläft besser und stresst weniger. Kernnutzen in drei Sätzen: Ein geführter Abend-Reset (Atem-Timer, Brain-Dump) senkt vor dem Schlafen die Anspannung, ein 10-Sekunden-Check-in erfasst Schlaf, Stress und Einflussfaktoren, eine lokale Muster-Analyse zeigt persönliche Hebel. Alles läuft offline auf dem iPhone, Daten verlassen das Gerät nie.

Name: CalmPulse (NightShift ist der Funktionsname von Apple und fällt weg). Ordner `apps/calmpulse/`.
Stack: HTML, CSS, Vanilla-JS (ES-Module), IndexedDB, Service Worker. Keine Abhängigkeiten, kein Backend, Tests mit `node:test`, Browser-Abnahme mit vorinstalliertem Playwright. Das Analysemodul ist reines JavaScript (Python entfällt, weil die App im Browser läuft).

## Anforderungen
- R1 Atem-Timer: zwei Muster, 4-7-8 (4 s ein, 7 s halten, 8 s aus) und physiologischer Seufzer (2 s einatmen, 1 s nachatmen, 6 s ausatmen). Aus der verstrichenen Zeit berechnet die App Phase, Restzeit und Kreisgröße.
  - Zyklusdauer: 4-7-8 19 s, Seufzer 9 s.
  - Der Kreis wächst beim Einatmen von 40 auf 100 Prozent (Seufzer: 40 auf 80, Nachatmen auf 100) und schrumpft beim Ausatmen auf 40 Prozent.
  - Bei `prefers-reduced-motion` bewegt sich nichts, Phase und Restsekunden stehen als Text.
  - Ungültige oder negative Zeit zählt als Beginn der ersten Phase.
- R2 Brain-Dump: Textfeld im Abend-Reset mit zwei Knöpfen. "Verbrennen" verwirft den Text ohne Spur im Speicher, "Aufbewahren" speichert ihn lokal.
  - Aufbewahrte Notizen stehen in einer Liste mit Datum und lassen sich einzeln löschen.
  - Leerer Text lässt sich nicht speichern.
- R3 Check-in: eine Ansicht, erledigt in unter 10 Sekunden, ein Datensatz je Kalendertag.
  - Felder: Schlafqualität der letzten Nacht (1 bis 5), Stress heute (1 bis 5), Einflussfaktoren heute (Mehrfachauswahl).
  - Faktoren: Koffein nach 14 Uhr, Bildschirm spät, Bewegung, Alkohol, Spätes Essen.
  - Jedes Feld ist einzeln optional, mindestens ein Feld muss gesetzt sein.
  - Erneutes Speichern am selben Tag überschreibt nur die gesetzten Felder, so lässt sich der Schlaf morgens und Stress samt Faktoren abends erfassen.
- R4 Muster-Analyse: reines Modul ohne Netz.
  - Trend: Mittelwert der letzten 7 Tage gegen die 7 Tage davor für Schlaf und Stress, nur bei mindestens 3 Werten je Zeitraum.
  - Hebel: Faktoren eines Tages werden mit der Schlafqualität des Folgetags gepaart. Je Faktor Mittelwert mit gegen ohne, nur bei mindestens 3 Paaren je Gruppe, gemeldet ab einem Unterschied von 0,5 Punkten, sortiert nach Betrag.
  - Beispiel: Koffein an 5 Tagen gefolgt von Schlaf 2, ohne Koffein an 4 Tagen gefolgt von Schlaf 4 ergibt einen Hebel von minus 2,0.
  - Hinweistexte nennen Faktor, Unterschied und Anzahl der Nächte, schlagen einen 7-Tage-Test vor und sagen, dass es eine Korrelation ist.
  - Unter 7 Check-ins erscheint nur der Hinweis, dass Daten fehlen.
- R5 Backup: Export als JSON-Datei mit App-Name, Version, Zeitstempel, Check-ins und Notizen. "Alles löschen" mit Bestätigung leert den Speicher.
- R6 Datenschutz: Speicherung nur in IndexedDB, die App bittet um dauerhafte Speicherung (`navigator.storage.persist`). Ohne IndexedDB arbeitet sie im Speicher und zeigt eine sichtbare Warnung. Strikte Content-Security-Policy, keine Netzwerkanfragen, keine Fremdressourcen, keine Analytics.
- R7 PWA: `manifest.json` (Anzeige `standalone`, Hintergrund `#000000`), Icons 192, 512 und 180 (Apple), Service Worker mit Offline-Betrieb und Cache-Version aus einem Hash der Dateien, iOS-Meta-Tags, Safe-Area-Abstände.
- R8 Oberfläche: iPhone zuerst (375 px), OLED-Dunkel mit echtem Schwarz als Hintergrund und ruhigen, gedämpften Farben, Tippflächen mindestens 44 px, Kontrast mindestens 4,5:1, Beschriftungen für alle Bedienelemente, sichtbarer Fokus. Version 1 ist dunkel, ein Hellmodus entfällt.
- R9 Tests und Hinweis: vollständige Testsuite (Logik, Build, Browser). Hinweis in der App und in der README: keine ärztliche Beratung, bei anhaltenden Schlafproblemen oder starker Belastung ärztliche Hilfe suchen.

## Datenmodell (Besitzer: IndexedDB `calmpulse`, nur auf dem Gerät)
- `checkins`: Schlüssel Kalendertag `YYYY-MM-DD`, Wert Schlaf, Stress, Faktoren (jeweils optional).
- `notes`: Schlüssel zufällige ID, Wert Tag, Text, Zeitstempel.

## Reiter
- Abend: Muster wählen, Kreis mit Phasenname und Restsekunden, Start und Stopp, darunter das Brain-Dump-Feld.
- Check-in: Schlaf und Stress als 5er-Auswahl, Faktoren als Knöpfe, ein Speichern-Knopf.
- Muster: Trend, Hebel mit Hinweistexten, aufbewahrte Notizen, Export, Alles löschen, Datenschutz, ärztlicher Hinweis.

## Außerhalb von Version 1
- Import des Backups, Push-Erinnerungen (iOS verlangt einen Server), Cloud-Sync, Konten, Hellmodus, Klang und Haptik, Wearable-Anbindung.

## Gestaltung
- Designrichtung: Konzept C "Bioluminescent Deep" (Sir wählte es am 2026-12-03, Entwürfe in `apps/calmpulse/design/`). Farben: Hintergrund `#000000`, Licht `#3FDCA8`, Text `#E2EBDC`, Nebentext `#93AA9B`, Warnung `#E0AF68`. Alle Textfarben erreichen auf Schwarz mindestens 4,5:1.
  - Der Orb zieht beim Einatmen Licht ein und verteilt es beim Ausatmen, "Gute Nacht" dunkelt die Anzeige auf Schwarz mit einem Lichtpunkt ab, "Verbrennen" und "Aufbewahren" zeigen die Worte als Auflösen oder Sinken, die Muster-Ansicht zeigt eine Leuchtspur der letzten 7 Tage, nachts (22 bis 5 Uhr) dimmt das Licht.
- Runde Systemschrift (SF Rounded auf iOS), Grundgröße 16 px, skaliert mit der Systemschrift-Einstellung. Glas nur für das Brain-Dump-Blatt.
- Reiterleiste unten mit mindestens 56 px Höhe, Abstand zur Home-Anzeige über `env(safe-area-inset-bottom)`.
- Texte in Du-Form, ruhig und ohne Ausrufezeichen.

## Zustände
- Leer: Reiter Muster zeigt "Noch keine Daten" und die Zahl der Check-ins bis 7.
- Atem-Timer läuft: Start wird zu Stopp, ein Musterwechsel stoppt den Lauf.
- Speichern scheitert: sichtbare Meldung im Reiter, Eingabe bleibt erhalten.
- Offline: gleiches Verhalten wie online, kein Hinweis nötig.
- Alles löschen: Bestätigungsdialog nennt die Zahl der betroffenen Check-ins und Notizen.
