# Tagesroute optimieren Spezifikation

Ergänzt `spec.md`. Gruppiert die Spots einer Reise nach Nähe und verteilt sie auf Reisetage.

## Anforderungen
- R11 Algorithmus: reine Funktion `planDays` teilt Spots in höchstens N Tage (Standard 3, Bereich 1 bis 14), geografisch zusammenhängend und mit Vorrang für Nähe und milder Ausgewogenheit (höchstens ceil(1,5·n/N) je Tag), Reihenfolge je Tag kurz (Nächster-Nachbar plus 2-opt, offener Pfad, Haversine). Ergebnis deterministisch. Weniger Spots als Tage: Tage = Spots.
- R12 Persistenz und API: `POST /api/optimize` mit JSON `{tripId, days?}` schreibt `day` und `position` aller Spots der Reise in einer Transaktion und speichert `days` der Reise. Nur same-origin, 404 bei unbekannter Reise, 400 bei ungültigem `days`, Antwort mit der neuen Spot-Liste.
- R13 UI: Button "Tagesroute optimieren" mit Tage-Stepper im Sheet, Rückfrage vor dem Überschreiben bestehender Tage, Tagesgruppen mit Streckenangabe in km, farbige Linie je Tag auf der Karte.

## Akzeptanzdetails
- R11 Jeder Spot genau einmal, `position` je Tag 0 bis k-1, Tage ab 1 ohne Lücken. Zwei weit getrennte Gruppen bei 2 Tagen landen an getrennten Tagen.
- R13 Streckenangabe: Summe der Luftlinien entlang der Tagesreihenfolge, gerundet auf 0,1 km.
