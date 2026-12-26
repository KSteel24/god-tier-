# Entwurf Welt 7 "Tiefsee" (noch nicht im Spiel)

- welt7-levels.json: 10 Level, erzeugt mit build-levels.js (noch nicht gegen die Spieltests geprueft).
- krake.part.js: Aussehen des Tiefenkraken (wird gerade ueberarbeitet).

Plan-Eintraege fuer scripts/build-levels.js:
```
  // Welt 7, Tiefsee: Stroemung (Portale, Prallplatten), Quallen und harpunierende Speier
  { name: 'Versunkenes Tor', h: 22, moves: 7, tour: 17, portals: 1, plates: 4, drones: 3, spikes: 3, hard: [24, 29] },
  { name: 'Quallenfeld', h: 24, moves: 7, tour: 18, drones: 6, spikes: 4, hard: [28, 33] },
  { name: 'Strudel', h: 25, moves: 8, tour: 21, portals: 3, plates: 6, spikes: 4, hard: [32, 37] },
  { name: 'Korallenriff', h: 27, moves: 8, tour: 22, plates: 9, spikes: 9, hard: [36, 41] },
  { name: 'Harpunenwrack', h: 28, moves: 8, tour: 23, spitters: 4, portals: 1, spikes: 5, hard: [40, 45] },
  { name: 'Gezeiten', h: 29, moves: 9, tour: 24, rhythm: 5, portals: 2, drones: 2, spikes: 6, hard: [44, 50] },
  { name: 'Leuchtfisch', hunt: 3.5, h: 30, moves: 9, tour: 26, portals: 1, plates: 6, drones: 2, spikes: 7, hard: [46, 56] },
  { name: 'Ankergrund', h: 33, moves: 9, tour: 27, spitters: 3, plates: 7, rhythm: 3, spikes: 8, hard: [52, 58] },
  { name: 'Schwarzer Graben', h: 36, moves: 10, tour: 30, portals: 2, spitters: 3, drones: 4, spikes: 9, hard: [57, 64] },
  { name: 'Herz der Tiefe', hunt: 4, h: 38, moves: 10, tour: 32, portals: 3, plates: 6, spitters: 3, rhythm: 3, drones: 3, spikes: 11, hard: [62, 84] },
```

- vorlage-skorpion.png, vorlage-bosse.png: Bildvorlagen (mit Gemini erzeugt) fuer den Nachbau der Bosse in titans.js.
