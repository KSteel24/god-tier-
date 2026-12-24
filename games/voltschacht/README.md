# Voltschacht

Eigenes Swipe-Kletterspiel: rutschen bis zur Wand, vor der Rauschflut bleiben.
Offline, ohne Abhängigkeiten, ohne Netzverkehr. Start: `index.html` öffnen.

- `core.js`: Regeln und Level-Generator. Jeder Abschnitt wird vom Löser geprüft (schaffbar, ohne Sackgasse).
- `game.js`: Grafik, Eingabe, synthetischer Klang.
- Test: `node --test core.test.js`
