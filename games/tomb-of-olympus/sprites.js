'use strict';
// Eigene 16x16-Pixelfiguren. Symmetrische Figuren: je Zeile nur die linke Haelfte.
(() => {
  const PAL = {
    k: '#140a12', w: '#ffffff', s: '#f2b98a', S: '#c9825a', y: '#ffd23f', Y: '#c98a14', r: '#e0334c', R: '#8f1a35',
    b: '#35c9e8', B: '#146c9c', g: '#4fd67a', G: '#1f8a55', p: '#c65bd6', P: '#6e2b85', n: '#8a5a3c', l: '#cfd6ea', L: '#8b93b3', o: '#ff8a2a',
  };
  const HALF = {
    spartaner: ['......rr', '....rrrr', '....rRRr', '...kyyyy', '..kyyyyy', '..kyksky', '..kyksky', '..kyyksy', '...kyksk', '....kkkk', '..yrkwww', '.yYyrwww', '.yYyswyy', '..y..www', '.....s.k', '....nn.k'],
    poseidon: ['...y..y.', '...yy.yy', '...yyyyy', '..bbYYYY', '..bssssS', '.bbskssk', '.bbsssss', '.bbbbbkk', '..bbbbbb', '..bbbbbb', '.sskbbbb', '.ss.bbbb', '.s.kByyy', '....bBBb', '....bBbb', '...BBB..'],
    athena: ['.....ll.', '...llwww', '..llwwww', '..lwkkww', '..lwkykw', '..lwwkky', '..llwwwy', '...llwww', 'll.kbbbb', 'lllbllll', 'lllbllbb', '.ll.llbb', '.....lll', '....ww.w', '.....y..', '....yy..'],
    hermes: ['........', '.....yyy', '....yyyy', '.wwyyyyy', 'wwwYYYYY', '.wwssssS', '...skwss', '...sssss', '....sssr', '...wwwww', '..swwwwy', '.ss.wwyw', '.s..wwww', '....sS..', '..wwss..', '...wnn..'],
    achilles: ['...rrrrr', '..rr..rr', '..r..yyy', '....yyyy', '...yyyyy', '...ykkyk', '...yksyk', '...yssyk', '....ssks', '..rryyyy', '.rrsyYyy', '.rrsyyYy', '.rr.nnnn', '.r..rrrr', '....ss..', '....nn..'],
    zeus: ['..y..y..', '..yy.yy.', '..yyyyyy', '.wwYYYYY', 'wwwssssS', 'wwskksss', 'wwswksss', 'wwsssssS', 'wwwwwkkk', '.wwwwwww', 'ssywwwww', 'ss.ywwww', 's..wywww', '...wwyyy', '...wwwww', '....nn..'],
    harpy: ['........', 'b.......', 'bb...rrr', 'bbb..rrr', 'Bbbb.sss', '.Bbbbsks', '.BBbbsss', '..BBbbsr', '...BBppp', '....Bppp', '.....ppp', '......Pp', '.....y.P', '....yy..', '........', '........'],
    medusa: ['..g..g..', '.gG.gG.g', '.Gg.Gg.G', 'g.GgGGgG', 'Gg.GGGGG', '.GGGgggg', 'gGggkkgg', 'Gggggykg', '.Gggkkgg', 'gGgggggG', 'G.ggggkk', 'g..ggwkw', 'G...gggg', '.....GGG', '....PPPP', '...PPPPP'],
    skull: ['.......r', '....r..o', '...rr.oo', '...roooo', '..rrowww', '..rowwww', '.rowwwww', '.rowkkww', '.rowkrww', '.rowwwwk', '.rroowww', '..rroLwk', '..rroLwk', '...rroLL', '....rrrr', '........'],
    coin: ['........', '........', '........', '........', '......YY', '....YYyy', '....Yywy', '....Ywyy', '....Ywyy', '....Yyyy', '....YYyy', '......YY', '........', '........', '........', '........'],
    amphora: ['........', '....oooo', '.....ooo', '...oooSo', '..o..ooo', '..o.oooo', '..o.kkkk', '...ooooo', '...oykyk', '...ooooo', '....oooo', '.....ooo', '......oo', '....SSSS', '........', '........'],
    aegis: ['........', '...YYYYY', '..Yyyyyy', '.Yyybbbb', '.Yybbbbb', '.Yybbwwb', '.Yybwkbb', '.Yybbwwk', '.Yybbbbb', '.Yyybbbb', '..Yyybbb', '...Yyyyy', '....YYyy', '......YY', '........', '........'],
    trident: ['.......b', 'b.....bb', 'bb.....b', '.b.....b', '.b.....b', '.bb....b', '..bbbbbb', '.......B', '.......B', '.......B', '.......B', '.......B', '......yB', '.......B', '.......B', '........'],
    laurel: ['........', '....g...', '...gG.g.', '..gG.gG.', '..G.gG..', '.gG.G...', '.GgG....', '.gG.....', '.GgG....', '.gG.....', '..GgG...', '..gG.gg.', '...GgGG.', '.....yyy', '....y..y', '........'],
    chest: ['........', '........', '...kkkkk', '..kBbbbb', '.kyBbbbb', '.kyBBBBB', '.kyyyyyy', '.kkkkkyy', '.kyBbkyk', '.kyBbbky', '.kyBbbbb', '.kyBbbbb', '.kyyyyyy', '.kkkkkkk', '........', '........'],
    column: ['yyyyyyyy', '.YYYYYYY', '..yyyyyy', '...yYwyY', '...yYwyY', '...yYwyY', '...yYwyY', '...yYwyY', '...yYwyY', '...yYwyY', '...yYwyY', '...yYwyY', '...yYwyY', '..yyyyyy', '.YYYYYYY', 'yyyyyyyy'],
    spikes: ['........', '........', '........', '........', '........', '........', '.r...r..', '.r...r..', '.w...w..', '.rr..rr.', 'rrR.rrR.', 'rrR.rrR.', 'rRR.rRR.', 'rRRrrRRr', 'RRRRRRRR', 'YYYYYYYY'],
    pad: ['........', '.......y', '......yy', '.....yyy', '....yyyy', '......yy', 'w.....yy', 'ww......', 'www.....', 'wwwwkkkk', '.wwkyyyy', '..kyyYYY', '..kYYYYY', '.kkkkkkk', '........', '........'],
    hades: ['l......l', 'll....ll', '.ll...ll', '.llPPPPP', '..Pwwwww', '..wwwwww', '..wkkwww', '..wkpwww', '..wwwwkk', '...wwwww', '...wkwkw', '.PPPPPPP', 'PPpPPkPP', 'PP.PPkPP', '...PPPPP', '...PP..P'],
    bat: ['........', '........', 'p.......', 'pp....p.', 'ppp...pp', 'pppp..pp', 'PppppPpp', 'PPppPrpp', '.PPPPppp', '..P.PPww', '....PPPP', '.....PPP', '......P.', '........', '........', '........'],
  };
  const FULL = {
    bolt: ['................', '.........yyyy...', '........ywwY....', '.......ywwY.....', '......ywwY......', '.....ywwY.......', '....ywwwyyyy....', '...yyyywwwY.....', '.......ywY......', '......ywY.......', '.....ywY........', '....ywY.........', '....yY..........', '...yY...........', '...Y............', '................'],
  };

  // Eigene Grafiken: PNG ablegen, src setzen und je Name die Kachel [Spalte, Zeile] angeben, z. B.
  // { src: 'sheet.png', size: 16, map: { zeus: [0, 0], coin: [1, 0] } }
  const SHEET = { src: null, size: 16, map: {} };
  let image = null;
  if (SHEET.src) { const i = new Image(); i.onload = () => { image = i; for (const k in cache) delete cache[k]; }; i.src = SHEET.src; }

  const cache = {};
  function sprite(name) {
    if (cache[name]) return cache[name];
    if (image && SHEET.map[name]) {
      const c = document.createElement('canvas'), n = SHEET.size, [a, b] = SHEET.map[name];
      c.width = c.height = n;
      c.getContext('2d').drawImage(image, a * n, b * n, n, n, 0, 0, n, n);
      return (cache[name] = c);
    }
    const rows = HALF[name] ? HALF[name].map(r => r + [...r].reverse().join('')) : FULL[name];
    const c = document.createElement('canvas');
    c.width = c.height = 16;
    const x = c.getContext('2d');
    rows.forEach((row, j) => [...row].forEach((ch, i) => { if (PAL[ch]) { x.fillStyle = PAL[ch]; x.fillRect(i, j, 1, 1); } }));
    return (cache[name] = c);
  }
  window.Sprites = { sprite, names: [...Object.keys(HALF), ...Object.keys(FULL)], HALF, FULL };
})();
