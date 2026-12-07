# WAYPOINT Mehrtages-Planung (Spezifikation)

Zweck: Eine Reise lässt sich auf mehrere Tage verteilen. Jeder Stopp trägt seinen Tag fest. Grundlagen: `docs/specs/2026-12-07-waypoint-app.md`.

## Entscheidungen von Sir (bindend)
- Der Tag eines Stopps ist fest. Die App verteilt nur, wenn Sir "Auf Tage verteilen" tippt, und verschiebt danach nichts mehr von selbst.
- Kein Konto, keine Telemetrie, kein KI-Dienst, alle Daten auf dem Gerät, Texte deutsch.

## Anforderungen
- **R1 Verteilung:** `waypoint/src/lib/days.ts` liefert `assignDays(points, days)`.
  - Eingabe sind Punkte mit `id`, `lat`, `lng`. Ausgabe ordnet jeder `id` einen Tag von 1 bis `days` zu.
  - Nahe Punkte landen am selben Tag. Die Tage sind nach Anzahl ausgeglichen (Unterschied höchstens 1).
  - Dasselbe Ergebnis bei gleicher Eingabe. Mehr Tage als Punkte ergibt höchstens so viele belegte Tage wie Punkte.
- **R2 Datenmodell:** `Stop.day` (ganze Zahl ab 1, fehlt gleich Tag 1) und `PlanSettings.days` (1 bis 14, Standard 1).
  - `setDays(trip, n)` setzt die Zahl der Tage und schiebt Stopps mit größerem Tag auf den letzten Tag.
  - `distributeDays(trip)` ruft `assignDays` für Stopps mit Ort auf. Stopps ohne Ort behalten ihren Tag.
  - `moveStopDay(trip, id, day)` setzt den Tag eines Stopps im Bereich 1 bis `days`.
  - `computePlan(trip, todayISO, day)` plant nur die Stopps dieses Tages mit Datum Starttag plus `day - 1` Tage.
- **R3 Oberfläche:** Im Abschnitt Tagesplan.
  - Auswahl "Tage" (1 bis 7), Knopf "Auf Tage verteilen" und Reiter "Tag 1", "Tag 2" und so weiter bei mehr als einem Tag.
  - Der gewählte Reiter bestimmt Tagesplan, Karte der Zeiten und Zusammenfassung. Jede Stoppzeile hat eine Auswahl "Tag".
  - Die Heute-Karte zeigt den Tag, dessen Datum heute ist, sonst den gewählten Reiter.
  - Verteilen, Tage ändern und Verschieben sind rückgängig machbar.
- **R4 Sicherung:** Export und Import führen `day` und `plan.days` mit.
  - Der Import akzeptiert nur ganze Zahlen von 1 bis 14 und verwirft anderes still auf den Standard.

## Abnahme
- R1: Zwei weit getrennte Gruppen mit je 3 Punkten ergeben bei 2 Tagen zwei Tage mit je einer Gruppe.
- R1: 7 Punkte auf 3 Tage ergeben Tage mit 3, 2 und 2 Punkten (Unterschied höchstens 1).
- R2: Von 3 auf 1 Tag verkleinern setzt alle Stopps auf Tag 1.
- R2: `computePlan` für Tag 2 enthält nur Stopps mit `day` 2 und trägt das Datum des Folgetags.
- R3: Nach "Auf Tage verteilen" zeigen die Reiter Tag 1 und Tag 2 jeweils andere Stopps, "Rückgängig" stellt den Zustand davor her.
- R4: Ein Export mit zwei Tagen liefert beim Import dieselben Tage zurück, `day: 99` fällt auf Tag 1.

## Grenzen
- Die Verteilung nutzt nur Luftlinie, keine Straßen und keine Öffnungszeiten.
- Stopps ohne Ort bleiben an ihrem Tag, bis Sir ihnen einen Ort gibt und neu verteilt.
- Ein Tag kann leer bleiben, wenn Sir alle Stopps selbst verschiebt.
- Die Heute-Karte bleibt leer, wenn weder ein Tag das heutige Datum trägt noch ein Reiter gewählt ist.
- Bestehende Reisen ohne `day` und `days` verhalten sich wie bisher mit einem Tag.
