# Tartaros Flucht

Eigenes Swipe-Kletterspiel: rutschen bis zur Wand, vor dem Feuer bleiben.
Offline, ohne Abhängigkeiten, ohne Netzverkehr. Start: `index.html` öffnen.

- `core.js`: Regeln und Level-Generator. Jeder Abschnitt wird vom Löser geprüft (schaffbar, ohne Sackgasse).
- `sprites.js`: eigene 16×16-Pixelfiguren.
- `game.js`: Grafik, Eingabe, synthetischer Klang.
- Test: `node --test core.test.js`
