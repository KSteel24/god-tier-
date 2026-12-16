// Heldenpaket: Herkules und seine Aufgaben (Slice: Labor 1 bis 3). Eigene Figuren nach den antiken Sagen.
export default {
  id: 'herkules',
  name: 'Herkules',
  stats: { hearts: 4, speed: 56, damage: 2, rate: 1.6, range: 4 },
  sprite: [
    '...bbbbbb...', '..bbbbbbbb..', '..bssssssb..', '..bsosossb..', '..bssssssb..', '...ssrrss...', '..yyyyyyyy..',
    '.ssyyyyyyss.', '.ssbbbbbbss.', '.ss.bbbb.ss.', '...bbbbbb...', '...bb..bb...', '...bb..bb...', '..oo....oo..',
  ],
  intro: 'Hera schlug ihn mit Wahn. Zur Buße dient er König Eurystheus. Zwölf Aufgaben, ein göttlicher Funke.',
  labors: [
    {
      id: 'nemeischer-loewe', name: 'Der Nemeische Löwe', skin: { hue: '#ff8a3d' }, mix: ['runner', 'hopper'],
      boss: {
        name: 'Nemeischer Löwe', hp: 30, patterns: ['shield', 'charge'],
        sprite: [
          '...gggggggggg...', '..gggggggggggg..', '.gggyyyyyyyyggg.', '.ggyyyyyyyyyygg.', '.ggyoyyyyyyoyygg', '.ggyyyyyooyyyygg',
          '.gggywrrrrrrwygg', '..gggyyyyyyyggg.', '...gggyyyyyggg..', '....gggyyyggg...', '......gggg......',
        ],
      },
      text: ['Das Fell des Löwen hält jeden Funken ab.', 'Hermes: Warte, bis er brüllt.'],
    },
    {
      id: 'lernaeische-hydra', name: 'Die Lernäische Hydra', skin: { hue: '#7bd96b' }, mix: ['hopper', 'shooter', 'fly'],
      boss: {
        name: 'Lernäische Hydra', hp: 36, patterns: ['split', 'ring'],
        sprite: [
          'llll..llll..llll', 'lolo..lolo..lolo', 'llrr..llrr..llrr', '.ll....ll....ll.', '.ll....ll....ll.', '..ll..llll..ll..',
          '..llllllllllll..', '.llllllllllllll.', '.llllllllllllll.', '..llllllllllll..', '...llllllllll...', '..oo........oo..',
        ],
      },
      text: ['Schlägst du einen Kopf ab, wachsen zwei nach.', 'Hermes: Frag nicht, ob das fair ist.'],
    },
    {
      id: 'kerynitische-hirschkuh', name: 'Die Kerynitische Hirschkuh', skin: { hue: '#ffd23f' }, mix: ['runner', 'fly'],
      boss: {
        name: 'Kerynitische Hirschkuh', hp: 28, patterns: ['charge', 'swarm'],
        sprite: [
          'y.y..y....y..y.y', '.yy.yy....yy.yy.', '..yyyy....yyyy..', '...yyyyyyyyyy...', '....bbbbbbbb....', '...bbobbbbobb...',
          '...bbbbbbbbbb...', '....bbbbooobb...', '.....bbbbbbb....', '.....bb..bb.....',
        ],
      },
      text: ['Die Hirschkuh der Artemis ist schneller als ein Pfeil.', 'Hermes: Jag sie, verletz sie nicht.'],
    },
  ],
};
