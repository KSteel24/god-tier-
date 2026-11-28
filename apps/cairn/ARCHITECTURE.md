# Architektur

Reines HTML, CSS und JavaScript (ES-Module), keine Bibliotheken, auch keine Physikbibliothek. Gleicher Aufbau wie die anderen Apps im Repository.

## Warum keine Bibliothek

Eine eigene Physik für flache Steine ist klein (rund 250 Zeilen), läuft ohne Browser in Tests, ist bitgenau wiederholbar und braucht weder Paket noch Fremdcode. Das passt zur Regel "null Abhängigkeiten, null Fremdcode".

## Module

| Datei | Aufgabe | DOM |
|---|---|---|
| `physics.js` | Rigid-Body-Physik: konvexe Vielecke, Stoß über SAT mit Kantenabschnitt, Impulslöser mit Reibung, Warmstart, Schlaf einzeln und im Verbund | nein |
| `stones.js` | Steinform aus Startwert, Grundfels, Zufallsfolge, die gemessenen Physikwerte und die Größenfolge | nein |
| `game.js` | Antippen, Warteschlange, Hinhalten, Fallen, Setzen, Platscher, Wochenwechsel, Archiv, Zählung, Speichern | nein |
| `store.js`, `calendar.js` | Streng geprüfter Zustand und Ablage, ISO-Wochen und Beschriftung | nein |
| `palette.js`, `waves.js` | Licht nach Tageszeit, gedämpfte Wellenringe | nein |
| `sound.js`, `haptics.js` | Klangparameter und Wiedergabe, unsichtbarer Schalter | zum Teil |
| `view.js` | Himmel, Wasser, Spiegelung mit Wellenverzerrung, Steinbilder mit Textur, Schatten und Lichtkante | ja |
| `app.js`, `shell.js`, `dom.js`, `files.js`, `dates.js` | Eingabe, Kamera, Archipel, Menü, Rahmen, Hilfen | ja |

Abhängigkeiten laufen in eine Richtung: Physik ← Steine ← Spiel ← Ansicht und Rahmen.

## Die Physik in Kürze

Feste Schritte von 1/120 s. Jeder Schritt: Berührungen suchen (Vielecke gegeneinander, Kanten mit größtem Abstand, Kante des Gegners abschneiden), Kräfte (Schwerkraft, Dämpfung), Vorbereitung mit Warmstart, 18 Durchläufe aus Reibung und Druck, Bewegen, Schlaf. Gemessene Werte für das Spielgefühl (`PHYSICS` und `FRICTION` in `stones.js`): Schwerkraft 700, Dämpfung 3 (der Stein sinkt mit höchstens etwa 330 px/s), Reibung 1,1. Steine sind boxiger als ein Oval (breite Auflageflächen) und werden nach oben kleiner.

Gemessen wurde, nicht geraten (24 Türme mit je 10 Steinen): Mit der ersten Fassung (ovale Steine, schnelle Schwerkraft) fielen bei schlampiger Ablage (bis 22 px neben der Mitte) 51 Prozent der Steine herunter. Mit den gewählten Werten fällt bei sorgfältiger Ablage (bis 10 px) kein Stein herunter und bei schlampiger Ablage etwa 12 Prozent.

## Schlaf

Ein Stein schläft, wenn er unter 5 px/s und 0,1 rad/s bleibt. Zusätzlich schläft ein **ganzer Verbund** ein, wenn alle wachen Körper unter 8 px/s und 0,45 rad/s liegen: In 2 von 3200 Würfen schaukelte sonst ein ganzer Turm endlos ganz leise (Regressionstest in `stones.test.mjs`). Ein schlafender Stein ist wie ein fester Untergrund, bis ihn ein schneller Körper trifft.

## Speichern und Laden

Jeder Stein trägt Zeitstempel, Startwert, Größe, Woche und Lage (relativ zum Turm). Beim Speichern mitten im Fall wird `live` gesetzt; beim Laden fällt so ein Stein weiter, statt in der Luft zu hängen (ein Fehler, den erst die Browser-Abnahme zeigte).

## Unverrückbare Regeln (durch Tests gesichert)

1. Namen gelangen nur als Text ins DOM, nie als HTML. Das Bild entsteht aus Zahlen.
2. Alles, was geladen oder importiert wird, geht durch `cleanState`.
3. Nichts geht verloren: Ein Stein, der ins Wasser fällt, kehrt zurück. Wochen sind nach ihrem Ende nur noch Bild.
4. Jede neue Datei muss in `ASSETS` stehen, sonst startet die App offline nicht (statische Prüfung).
5. Der Service Worker gilt nur für diesen Ordner. Der Anonymisierer an der Wurzel ignoriert Anfragen unter `cairn/`.
6. Bei "Bewegung reduzieren" entfallen Schweben, Wellen und Fallen. Der Stein wartet weiterhin zum Platzieren und liegt nach dem Loslassen sofort.
7. Rechenlast nur bei Bedarf: volle Bildrate bei echter Bewegung, sonst etwa 30 Bilder je Sekunde; Pause bei verstecktem Fenster.

## Erweitern

Neue Gesteinsfarbe: Eintrag in `STONE_BASES` in `view.js`. Andere Physikwerte: in `stones.js` ändern und `stones.test.mjs` laufen lassen (die Fallraten sind dort Grenzen). Neue Tageszeit: Stützstelle in `palette.js`, der Test prüft Stetigkeit und Lesbarkeit.
