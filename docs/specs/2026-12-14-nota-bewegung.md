# Nota Bewegung Spezifikation

Ergänzung zu `docs/specs/2026-12-14-nota.md`: Sheets lassen sich wegwischen, Karten gleiten an ihren neuen Platz.

## Anforderungen

- R18 Sheet wegwischen:
  - Ein Wisch nach unten ab dem oberen Bereich des Sheets (Griff und Titelbild, die ersten 120 px) schiebt das Sheet mit dem Finger mit.
  - Das gilt nur, wenn der Inhalt ganz oben steht, damit Scrollen im Text nie stört.
  - Aufwärtsbewegung bewegt das Sheet nicht.
  - Der Hintergrund wird mit dem Weg heller.
- R19 Entscheidung beim Loslassen:
  - Ab 120 px Weg oder bei schnellem Wisch (mindestens 0,5 px/ms und 40 px Weg) schließt das Sheet mit Ausflug nach unten und Haptik.
  - Sonst federt es zurück.
  - Das Schließen läuft über denselben Weg wie FERTIG, der Verlauf bleibt in Ordnung, und der Editor speichert.
- R20 Karten gleiten:
  - Nach Anheften, Fach-Wahl oder Bearbeiten gleiten Karten und Fächer von ihrer alten zur neuen Position, statt zu springen.
  - Neue Karten blenden kurz ein.
  - Die Einstiegsanimation der Liste läuft dabei nicht noch einmal.
  - Beim Wechsel der Ansicht bleibt es bei der bisherigen Bewegung.
- R21 Zähler und Bewegung aus:
  - Ändert sich die Zahl eines Fachs im Register, tickt sie kurz hoch oder runter.
  - Bei reduzierter Bewegung entfallen alle Bewegungen aus R18 bis R21, Schließen und Ablage funktionieren unverändert.
  - Kein Dauerlauf in Listen, keine fremden Anfragen.
- R22 Grenzen:
  - Rückfedern dauert höchstens 0,3 s, Ausflug höchstens 0,25 s.
  - Gleiten dauert höchstens 0,35 s.
  - Kein Eingriff in Texteingabe, Tastatur oder Verlauf.
