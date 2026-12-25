'use strict';
// Eigene Pixelfiguren, Schrift und Schriftzug, vollstaendig als Text.
// Symmetrische Figuren: je Zeile nur die linke Haelfte. 16 Bildpunkte = eine Kachel, Helden doppelt so fein.
(() => {
  // Farbregel: Glutrot toetet, Gold ist Mauer oder Muenze, Cyan hilft oder blitzt. Toene wie im Figurenatlas.
  const PAL = {
    k: '#000000', w: '#ffffff', l: '#cfd6ea', L: '#8088a8', c: '#5fe3ee', C: '#1f7d92',
    y: '#ecb94a', Y: '#8f5a1a', o: '#f09a3a', r: '#ff5a2a', R: '#9c2a10', n: '#7a4a2c',
    s: '#f6c398', S: '#c98459', b: '#35c9f8', B: '#1660b8', g: '#5cf08a', G: '#1c8f55', d: '#0c4a30',
    p: '#a56bff', P: '#4c2a9c', m: '#f0463f', M: '#7d1828', i: '#ff9a6b', e: '#ffe0c9', D: '#3a0b15',
  };

  // ---------- Helden: 32x32 Bildpunkte = eine Kachel, von Hand gesetzt, Fuesse in der untersten Zeile ----------
  // Jede Figur besteht aus Schichten von hinten nach vorn: [Zeilen, x, y]. Jede Schicht bekommt einen dunklen Umriss.
  // Kleinbuchstabe = Werkstoff mit drei Toenen (RAMP): Kanten oben und links hell, rechts und unten dunkel; Grossbuchstabe = dunkel.
  // Feste Farben: k schwarz, e Augenweiss, i Iris
  const RAMP = {
    s: ['#ffe0bc', '#f4b482', '#b4663f'], m: ['#fff3a6', '#f2b93c', '#9c5a1a'], w: ['#ffffff', '#e2e5f2', '#8d94b8'], n: ['#c98a52', '#8f5530', '#55301c'],
    r: ['#ff8a76', '#dc3440', '#86152c'], b: ['#9af0ff', '#35b4ea', '#1a5fa8'], g: ['#b6f27a', '#49b850', '#1d6a3a'], p: ['#dda0ff', '#9648d8', '#4e2288'],
    c: ['#ffffff', '#9ff0ff', '#2f9fd8'], y: ['#fff6b0', '#ffd23c', '#c07c18'], o: ['#ffc27a', '#ec8430', '#97451a'], d: ['#d9b27c', '#a97a45', '#664222'], f: ['#f7c77c', '#d68f3c', '#8a4c1c'], h: ['#a8623a', '#74401f', '#43200f'], l: ['#f4f8b4', '#cfd97a', '#7f9440'],
  };
  const RIM = '#1a0c12';
  const both = rows => rows.map(r => r + [...r].reverse().join('')); // linke Haelfte spiegeln
  const flip = rows => rows.map(r => [...r].reverse().join(''));
  // Koerper mit Beinen: t Stoff, u Guertel, v Schuhe werden je Held eingesetzt
  const body = (t, u, v, leg = 's') => both(['.tttttt', 'ttttttt', 'ttttttt', 'ttttttt', 'uuuuuuu', 'ttttttt', 'tttTttT', '.lll...', '.lll...', 'vvvv...', 'vvvv...'].map(r => r.replace(/[tTuvl]/g, q => ({ t, T: t.toUpperCase(), u, v, l: leg })[q])));
  const ARM = ['.sss', 'ssss', 'sss.', 'sss.', 'sss.'], HAND = ['sss.', 'ssss', 'ssss', '.ss.'];
  const pole = (tip, n, w = 'n') => [...tip, ...Array(n).fill('.'.repeat(tip[0].length / 2 - 1) + w + w + '.'.repeat(tip[0].length / 2 - 1))];
  const SNAKE = ['.ggg...', 'gigg...', 'ggggg..', '..ggg..', '.ggg...', 'ggg....', 'gggg...', '.ggggg.', '...gggg'];
  const HORN = ['pp......', 'ppp.....', 'pppp....', '.pppp...', '.ppppp..', '..pppppp', '...ppppp', '....pppp'];
  const WING = ['ww.......', 'wwww.....', '.wwwww...', 'wwwwwww..', '.wwwwwww.', '..wwwwwww', '.wwwwwwww', '..wwwwwww', '....wwwww'];
  // head: linke Haelfte. eyes: Zeilen der Augen, lid: Lidfarbe beim Blinzeln. at: Platz des Kopfes
  const FIGURES = {
    ares: { at: [2, 1], eyes: [11, 12], lid: 's', head: ['.......rrrr', '.....rrrrrr', '...rrrrrrrr', '..rrrrrrrrr', '..rrRmmmmmm', '.rrRmmmmmmm', '.rRmmmmmmmm', '.rRmmmmmmmm', '..mmmmmmmmm', '..mMMMMMMmm', '..mkkkkkkMm', '..mseeisSMm', '..mseeisSMm', '..mmssssSMm', '..mmmmmMsss', '..mmmmmMkkk', '..MmmmmMsss', '...MmmmMSss', '....MMMM.SS'],
      back: [[pole(['...ww...', '..wwww..', '.wwwwww.', '.wwwwww.', '.wwwwww.', '..wwww..', '..mmmm..'], 24), 24, 1]], body: [body('r', 'm', 'm'), 6, 20], front: [[ARM, 3, 20], [flip(ARM), 20, 20], [HAND, 26, 21]], iris: '#2a1010' },
    poseidon: { at: [1, 1], eyes: [8, 9], lid: 's', head: ['..m....m..m', '..mm..mm.mm', '..mmmmmmmmm', '..mmmmmmmmi', '.bMMMMMMMMM', 'bbbbsssssss', 'bbbssssssss', 'bbbBBBBssss', 'bbbseeissss', 'bbbseeissss', 'bbbsssssssS', 'bbbbsssbbbb', 'bbbbbbbbbbb', 'bbbbbbbbBkk', 'BbbbbbbbbBB', '.bbbbbbbbbb', '.BbbbBbbbbb', '..bbbbBbbbb', '...BbbbbBbb', '.....Bbbbbb', '.......Bbbb'],
      back: [[pole(['mm.mm.mm', 'mm.mm.mm', 'mm.mm.mm', 'mm.mm.mm', 'mmmmmmmm', '.mmmmmm.', '...mm...'], 24, 'm'), 23, 1]], body: [body('b', 'm', 'm'), 5, 20], front: [[ARM, 2, 20], [flip(ARM), 19, 20], [HAND, 25, 21]], iris: '#123c8c' },
    athena: { at: [2, 1], eyes: [12, 13], lid: 's', head: ['.......bbbb', '.....bbbbbb', '....bbbbbbb', '...bbBwwwww', '..bbBwwwwww', '..bBwwwwwww', '..Bwwwwwwww', '..wwwwwwwww', '..wwwwwwwwm', '..WWWWWWWmm', '..wWsssssSm', '..wskkkkssS', '..wseeissss', '..wseeissss', '..wwsssssss', '..wwwssssrr', '..Wwwwsssss', '...WwwWSsss', '....WW..SSS'],
      back: [], body: [body('b', 'm', 'm'), 6, 20], front: [[ARM, 3, 20], [['...mmmmm...', '.mmmmmmmmm.', '.mmbbbbbmm.', 'mmbbbbbbbmm', 'mmbbwwwbbmm', 'mmbbwwwbbmm', 'mmbbwwwbbmm', 'mmbbbbbbbmm', '.mmbbbbbmm.', '.mmmmmmmmm.', '...mmmmm...'], 20, 18]], iris: '#1e7fd0' },
    hermes: { at: [6, 2], eyes: [11, 12], lid: 's', head: ['......mmmm', '...mmmmmmm', '..mmmmmmmm', '.mmmmmmmmm', '.mmmmmmmmm', 'mmmmmmmmmm', 'MMMMMMMMMM', 'mmmmmmmmmm', 'ooosoossso', 'oossssssss', 'osOOOOssss', 'osseeissss', 'osseeissss', '.ssssssssS', '.sssssssss', '.Sssssskkk', '..Ssssssss', '...SSsssss'],
      back: [[WING, 0, 0], [flip(WING), 23, 0], [['ww..', 'wwww', '.www'], 5, 27], [['..ww', 'wwww', 'www.'], 23, 27]], body: [body('w', 'o', 'o'), 9, 20], front: [[ARM, 6, 20], [flip(ARM), 22, 20]], iris: '#3a2210' },
    medusa: { at: [6, 5], eyes: [7, 8], lid: 'l', head: ['....gggggg', '..gggggggg', '.gggGgggGg', 'gggGgggGgg', 'gggllllgGg', 'ggllllllll', 'gglGGGllll', 'ggleeillll', 'ggleeillll', 'ggllllllll', 'gglllllllL', '.gLllllkkk', '.gLllllekk', '...Lllllll', '.....LLlll'],
      back: [[SNAKE, 9, 0], [flip(SNAKE), 16, 0], [SNAKE, 3, 2], [flip(SNAKE), 22, 2], [SNAKE, 0, 9], [flip(SNAKE), 25, 9], [SNAKE.slice(0, 7), 2, 16], [flip(SNAKE.slice(0, 7)), 23, 16]], body: [['....gggggggg........', '....gggggggg........', '....gggggggg........', '....mmmmmmmm........', '...ggGggGggGgg...gg.', '..gggggggggggg..gggg', '.ggGggGggGggGgg.ggg.', '.gggggggggggggggggg.', '..GggGggGggGggggGg..'], 7, 22], front: [[['.lll', 'llll', 'lll.', 'lll.', 'lll.'], 7, 20], [['lll.', 'llll', '.lll', '.lll', '.lll'], 19, 20]], iris: '#e02c10' },
    zeus: { at: [1, 1], eyes: [9, 10], lid: 's', head: ['.....w....w', '...w.ww..ww', '..ww.www.ww', '..wwwwwwwww', '.yWWWWWWWWW', '.yyyyyyyyyy', 'yyyyssssyyy', 'yyyssssssss', 'yyyYYYYssss', 'yyyseeissss', 'yyyseeissss', 'yyysssssssS', 'yyyysssyyyy', 'yyyyyyyyyyy', 'yyyyyyyyYkk', 'YyyyyyyyyYY', '.yyyyYyyyyy', '.Yyyyyyyyyy', '..YyyyyYyyy', '....Yyyyyyy', '.......Yyyy'],
      back: [[['......ccc', '.....ccc.', '....cccc.', '...cccc..', '..cccc...', '.cccccccc', 'ccccccccc', '....cccc.', '...cccc..', '...ccc...', '..cccc...', '..ccc....', '.ccc.....', '.cc......', '.c.......'], 22, 5]], body: [body('w', 'y', 'n'), 5, 20], front: [[ARM, 2, 20], [flip(ARM), 19, 19], [HAND, 22, 17]], iris: '#1468d8' },
    hades: { at: [5, 5], eyes: [6, 7, 8, 9], lid: 'w', head: ['....wwwwwww', '..wwwwwwwww', '.wwwwwwwwww', '.wwwwwwwwww', 'wwwwwwwwwww', 'wwwwwwwwwww', 'wwkkkkkwwww', 'wwkiiikkwww', 'wwkiiikkwww', 'WwkkkkkwwwW', 'WwwwwwwwwWk', '.Wwwwwwwwkk', '..WWwwwwwww', '...wwwwwwww', '...wkwwkwwk', '....WWwWWwW'],
      back: [[HORN, 0, 0], [flip(HORN), 24, 0]], body: [both(['....pppppp', '...ppppppp', '..pppppPpp', '.ppppppPpm', '.pppPppPpp', 'ppppPpppPp', 'pppPpppPpp', 'pp.pppPppp', '.p..pp.ppp', '....p...pp']), 6, 21], front: [[['ppp.', 'pppp', 'pppp', 'ppp.', 'www.'], 4, 20], [['.ppp', 'pppp', 'pppp', '.ppp', '.www'], 24, 20]], iris: '#d85cff' },
    hercules: { at: [0, 1], eyes: [13, 14], lid: 's', head: ['..hhh.......', '.hhfhh.hhhhh', '.hfhhhffffff', '.hhhffffffff', 'hhhfffffffff', 'hhffkkffffff', 'hhffkkfffFkk', 'hhffffffmmkk', 'hhhffffmmmmk', 'hhhffmmmmmmm', 'hhhFwFFwFFwF', 'hhhsssssssss', 'hhhsHHHHssss', 'hhhseeisssss', 'hhhseeisssss', 'hhhssssssssS', 'hhhnnsssnnnn', '.hhnnnnnnnkk', '.hhHnnnnnnnn', '..HH.Nnnnnnn'],
      back: [[['...ddd..', '..ddddd.', '.ddddddd', '.dDddddd', '.ddddDdd', '.ddddddd', '.ddDdddd', '.dddddd.', '.ddddDd.', '.ddddd..', '.dddd...', '.ddd....', '.dd.....', '.dd.....', '.dd.....', '.dd.....', '.dd.....'], 24, 4]], body: [body('f', 'h', 'h'), 5, 20], front: [[ARM, 2, 20], [flip(ARM), 19, 19], [HAND, 23, 17]], iris: '#241008' },
  };

  // ---------- Titelmasken 24x24 ----------
  const MASKS = {
    ares: ['.........rrr', '.......rrrro', '.....rrrrroo', '....rrrRRroo', '...rrRRyyyyy', '...rRyyyyywy', '..rRyyyyywwy', '..RyyyyyywYy', '..YyyyyyyyYy', '..YyYYYYYyYy', '..YYkkkkkYYy', '..YkkcwwkkYy', '..YkkccwkkYy', '..YYkkkkkkYy', '..YyYkkkkkYY', '..YyyYYkkkkY', '..YyyyyYkkkk', '..YyyyyyYkkk', '...YyyyyYkkk', '...YyyyyYkkk', '....YyyyYkkk', '....YYyyYkkk', '.....YYyYkkk', '......YYY...'],
    poseidon: ['...........y', '....y......y', '....y...y..y', '...yyy..y.yy', '....yy.yyyyy', '....yYyyyYyc', '....yYYYYYYc', '...BbbbbbbbB', '..BbbBBssssS', '..bbBsssssss', '.BbBsBBBBsSs', '.bbBskwwkssS', '.bBbskccksSs', '.bbBsskkssSs', '.BbbBsssssSS', '..bbbBssBBBS', '..BbbbbbbbbB', '..bbBbbbkkkk', '..BbbBbbbbbb', '...bbbBbbBbb', '...BbBbbBbbb', '....BbbBbbBb', '.....Bb.bBbb', '......B..B.b'],
    athena: ['........cccc', '......ccccCw', '.....cccCCww', '....cccCllll', '....ccllwwwl', '...cClwwwwwl', '...clwwwwwyy', '...Llwwwwyyb', '...Lllwwwwyy', '...LlyyyyyyY', '..LlnnSsssss', '..LlnsSnnnss', '..Llnskwwkss', '..LlnskccksS', '..LlnsskksSs', '..LlnsssssSs', '..LLnSssssSS', '...LnSssssss', '...LnnSssrrr', '....nnSsssRR', '....nn.Sssss', '.....n..SSss', '.....n....SS', '............'],
    hermes: ['............', '........yyyy', '......yyywwy', 'w....yyywyyy', 'ww...yyyyyyy', 'wlw.yyyyyyyy', 'wwlwyyyyyyyy', '.wwlYYYYYYYY', '.wyyyyyyyyyy', '..YYYYYYYYYY', '...noossssss', '...onsnnnnss', '...ooskwwkss', '...nosskccsS', '...oosskksSs', '....nsssssSs', '....osssssSS', '....nsksssss', '.....sskkkkk', '.....Ssswwww', '......Ssssss', '.......SSsss', '.........SSS', '............'],
    medusa: ['..gg...gg..g', '.gwkg.gwkg.g', '.ggg..ggg.gG', '..Gg.gGg.ggG', 'gg.GggG.gGGg', 'gwg.gGGggGGg', '.gGggGggGGgg', 'g..GgGGGgggg', 'ggGGgGgggggg', '.gGgGGGGGggg', '..GGgkkkGGgg', 'ggGgkyywkggg', 'gwGgkykykggG', '.GGggkyykggG', '..gGggkkgggg', '.ggGggggggGG', 'gg.GgggggGkg', '.gGGgggggggg', '..gGggkkkkkk', '.g.GgkwkwwkR', '.ggGggkkkkrr', '..g.GggggGrr', '.....GGgggGr', '.......GGGGG'],
    zeus: ['...........y', '.....yy..y.y', '..yy.Yyy.yyy', '...YyyYyyYyy', '..wwYYyyYYyc', '.wwwwwYYYYYy', '.wwlwwwwwwww', 'wwlwwlssssss', 'wlwwlssssssS', 'wwlwswwwwsSs', 'wwwlswwwwwss', 'lwlwskcwwkss', 'wwwlskcckksS', 'wlwwsskkssSs', 'wwlwssssssSs', '.wwlwssslwSS', '.wlwwlwwwwww', '.lwwlwwwkkkk', '..wlwwlwwwww', '..wwlwwlwwlw', '...wwlwwlwwl', '....lwwlwwlw', '.....lwwlwww', '.......lwwlw'],
    hades: ['...p.....p..', '..pp....pp.p', '..ppp.p.pp.p', '...pPppppppp', '...PPpPPppPp', '...lPPPPPPPp', '...LlLLlLLlc', '....LLLLLLLL', '...Llwwwwwww', '...lwwwwwwww', '...lwwlllwww', '...lwkkkklww', '...lkkcwkkww', '...lkkcckklw', '...Llkkkkwlw', '...Lllllwwkw', '....Llwwwkkw', '.....Llwwwww', '.....Lwwwwww', '......kwkwkw', '......LwLwLw', '......LkLkLk', '.......LLLLL', '............'],
    hercules: ['............', '.......nnnnn', '.....nnnnnnn', '...nnnnooooo', '..nYYnnooooo', '..nYoYnooooo', '.nnYYnoooooo', '.nnnnooooooo', 'nnnnookkkooo', 'nnnnoookkoon', 'nnnooooooonk', 'nnnoooooonkk', 'nnnowoooookk', 'nnnnwwowwoow', '.nnnkwkkwkkw', '.nnnSSSSSSSs', '.nnnkkkkSsss', '..nnkcwkssss', '..nnSkkSssss', '..nnnssssssS', '..nnnsssssSS', '...nnnssskkk', '....nnnsssss', '......nnssss'],
  };

  // ---------- Gegner, Fallen, Gegenstaende. Einzelbilder heissen name.0, name.1, ... ----------
  const HARPY = ['...........', '...........', '.........MM', '........MMm', '........Mmm', '........Mee', '........Mke', '........Mek', '.........Me', '........mmm', '.......Mmim', '.......MMmm', '.......y.Mm', '......yy..M', '...........', '...........'];
  const over = (base, from, rows) => base.map((r, i) => rows[i - from] ?? r);
  const FLAME = ['.mmimmii', '.mimwwww', '.miwwwww', '.mwwwwww', 'mmwkkkww', 'mmwkmkww', '.mwkkkwk', '.mlwwwwk', '..mlwwww', '..mmlkwk', '...mlwlw', '....mmmm', '........'];
  const GORGO = ['.mMeeeee', 'mmMeFFee', '.mMeEEee', 'mMMeeeee', '.mMeeeek', 'mmMekkkk', '.mMekwkw', '..MeekkR', '..mMeeRR', '.m.MMeeR', '....MMMM'];
  const HALF = {
    'harpy.0': over(HARPY, 0, ['m..........', 'mm.........', 'mim......MM', 'mmim....MMm', '.mmim...Mmm', '.Mmmim..Mee', '..Mmmim.Mke', '..MMmmmmMek', '...MMmmmmMe', '....MMMmmmm']),
    'harpy.1': over(HARPY, 5, ['.mm.....Mee', 'miimmm..Mke', 'mmmiimmmMek', '.MmmmiimmMe', '..MMmmmmmmm', '....MMMMmim']),
    'harpy.2': over(HARPY, 6, ['.....mmmMke', '...mmiimMek', '..mmimmmmMe', '.mmimMMmmmm', '.mimM..Mmim', 'mimM...MMmm', 'mmM....y.Mm', 'mM....yy..M']),
    'bat.0': ['........', '........', 'm.......', 'mm....m.', 'mMm...mm', 'mMMm.mmm', '.mMMmmwm', '.m.MMmmm', '....Mmwk', '.....MMm', '......M.', '........'],
    'bat.1': ['........', '........', '........', '......m.', 'mm....mm', 'mMmm.mmm', 'mMMMmmwm', '.mMMMmmm', '..m.Mmwk', '.....MMm', '......M.', '........'],
    'bat.2': ['........', '........', '........', '......m.', '......mm', '..mmmmmm', '.mMMMmwm', 'mMMmMmmm', 'mM..Mmwk', 'm....MMm', '......M.', '........'],
    'gorgo.0': ['........', '.m..m..m', 'mwm.mm.m', '.MmMMmMm', 'mMMmMmMM', ...GORGO],
    'gorgo.1': ['..m..m..', '.mwm.mm.', '..mMm.mm', 'm.MmMMmM', '.mMMmMmM', ...GORGO.map((r, i) => (i < 6 ? (i % 2 ? '.m' : 'm.') + r.slice(2) : r))],
    'skull.0': ['.....m..', '..m..mm.', '..mm.mmm', ...FLAME],
    'skull.1': ['..m.....', '..mm..m.', '.mmm.mmm', ...FLAME],
    'skull.2': ['.......m', '.m..m.mm', '.mm.mmmm', ...FLAME],
    spikes: ['........', '........', '........', '........', '..w.....', '..w...w.', '..i...w.', '.iim..i.', '.iim.iim', '.imm.iim', '.imm.imm', 'iimmMimm', 'immmMimm', 'immMMmmM', 'MMMMMMMM', 'YYYYYYYY'],
    'pad.0': ['........', '........', '........', '........', '........', '........', '........', '........', 'w.......', 'ww......', 'lww.....', '.lww.ccc', '..lwcccc', '...lCCCC', '....CCCC', '........'],
    'pad.1': ['........', '........', '........', '........', '........', 'w.......', 'ww......', 'lw......', 'lww.....', '.lww....', '..lww...', '...lwccc', '....cccc', '....CCCC', '....CCCC', '........'],
    chevron: ['......cc', '.....ccc', '....ccc.', '....cc..'],
    'coin.0': ['........', '........', '........', '.....yyy', '...yyyyy', '...yYYYY', '..yyYyyy', '..yYyyyw', '..yYyywk', '..yYywkk', '..yyYwww', '...yYYyy', '...yyYYY', '.....yyy', '........', '........'],
    'coin.1': ['........', '........', '........', '......yy', '.....yyy', '.....yYY', '....yYyy', '....yYyw', '....yYyw', '....yYwk', '....yYww', '.....yYY', '.....yyY', '......yy', '........', '........'],
    'coin.2': ['........', '........', '........', '.......y', '.......w', '.......w', '.......y', '.......y', '.......y', '.......y', '.......y', '.......Y', '.......Y', '........', '........', '........'],
    aegis: ['........', '...ccccc', '..cCCCCC', '.cCbbbbb', '.cCbwwwb', '.cCwbbww', '.cCwbkbw', '.cCwbbww', '.cCbwwwb', '.cCCbbby', '..cCbbyy', '..cCCbbb', '...cCCbb', '....cCCC', '.....ccc', '........'],
    trident: ['.......c', 'c.....cc', 'cc....cw', 'cc.....c', '.c.....c', '.cc....c', '..cccccc', '...CCCcc', '.......c', '.......c', '......yy', '.......c', '.......c', '.......C', '.......C', '........'],
    laurel: ['........', '....g...', '...gG.g.', '..gG.gG.', '.gG.gG..', '.gG.G...', 'gGgG....', 'gGG.....', 'gGgG....', '.gGg....', '.GgGg...', '..gGgg..', '...GgGGy', '....GGyy', '......y.', '........'],
    'chest.0': ['........', '........', '...yyyyy', '..yBbbbb', '.yBbbbbb', '.yBBBBBB', '.yyyyyyy', '.kkkkkyy', '.yBbbkyk', '.yBbbkyy', '.yBbbbbb', '.yBBbbbb', '.yBBBBBB', '.yyyyyyy', '........', '........'],
    'chest.1': ['....w...', '...www..', '...ywyyy', '..yBbbbb', '.yBbbbbb', '.yBBBBBB', '.yyyyyyy', '.kkkkkyy', '.yBbbkyk', '.yBbbkyy', '.yBbbbbb', '.yBBbbbb', '.yBBBBBB', '.yyyyyyy', '........', '........'],
  };
  const FULL = {
    // schwebender Blitz des Zeus
    bolt: ['................', '.........cccc...', '........cwwc....', '.......cwwc.....', '......cwwc......', '.....cwwc.......', '....cwwwcccc....', '...ccccwwwc.....', '.......cwc......', '......cwc.......', '.....cwc........', '....cwc.........', '....cc..........', '...cc...........', '...c............', '................'],
    // Medusas Geschoss, laeuft nach rechts
    'zap.0': ['........cc..', 'c...cc..cwcc', 'cwc.cwccwwww', '.cwcwcwwwwww', '..cwc.ccwwcc', '..cc...cc...'],
    'zap.1': ['..cc...cc...', '..cwc.ccwwcc', '.cwcwcwwwwww', 'cwc.cwccwwww', 'c...cc..cwcc', '........cc..'],
    'ui.sound': ['....ww....', '....www...', '....wwww..', '....w.ww..', '....w..w..', '....w.....', '..www.....', '.wwww.....', '.wwww.....', '..ww......'],
    'ui.mute': ['....LL...r', '....LLL.r.', '....LLLr..', '....L.rL..', '....Lr.L..', '....r.....', '..LrL.....', '.LrLL.....', '.rLLL.....', 'r.LL......'],
    'ui.pause': ['..........', '..ww..ww..', '..ww..ww..', '..ww..ww..', '..ww..ww..', '..ww..ww..', '..ww..ww..', '..ww..ww..', '..ww..ww..', '..........'],
    'ui.spark': ['....yy....', '....yy....', '...ywwy...', 'yyywwwwyyy', 'yyywwwwyyy', '...ywwy...', '....yy....', '....yy....'],
    'hand.0': ['..m..m..', 'm.m.mm..', 'mmm.m.mm', '.mmmmmm.', '.mimmmm.', '..mimm..', '...mM...', '...mM...', '..mmM...', '..mMM...', '..mMM...', '..mMM...'],
    'hand.1': ['........', '..mm.mm.', '.mm.mm.m', '.mmmmmm.', 'mmimmmm.', '..mimm..', '...mM...', '...mMM..', '...mMM..', '..mmM...', '..mMM...', '..mMM...'],
  };
  // Zustaende der Gorgone: Augen zu, offen, gluehend
  const GORGO_EYES = { calm: { F: PAL.e, E: PAL.k }, wake: { F: PAL.k, E: PAL.c }, fire: { F: PAL.c, E: PAL.w } };

  // ---------- Gemalte Figuren aus dem Atlas (scripts/pack-sheet.py) ----------
  // Zellmitte = Trefferposition, `tile` Atlas-Punkte = eine Kachel (big.* doppelt so fein). Neuer Held: hinten an ART anhaengen.
  // Der Atlas traegt Masken, Titelhelden und Monster; der Held im Spiel kommt immer aus FIGURES.
  const ART = ['ares', 'poseidon', 'athena', 'hermes', 'medusa', 'zeus', 'hades', 'hercules'];
  const FOES = ['harpy', 'bat', 'skull', 'medusaStatue', 'cerberus', 'chimera', 'cyclops', 'titan', 'hydra']; // weitere Bewegungsbilder: harpy.1 bis harpy.3
  const SHEET = { src: 'assets/sheet.png', size: 128, tile: 32, rows: [ART.map(n => 'mask.' + n), FOES, ART.map(n => 'big.' + n), ...[1, 2, 3].map(k => FOES.map(n => n + '.' + k))] };
  let sheet = null;
  const cells = {};
  const sheetReady = new Promise(done => { const i = new Image(); i.onload = () => { sheet = i; done(true); }; i.onerror = () => done(false); i.src = SHEET.src; });
  // Figur als eigenes Canvas; how: '' farbig, 'stone' grau, sonst einfarbig. null = nicht da.
  // Ohne getImageData: das waere bei direkt geoeffneter Datei gesperrt
  function cut(name, how = '') {
    const key = name + '#' + how;
    if (!sheet || cells[key]) return cells[key] || null;
    const row = SHEET.rows.findIndex(r => r.includes(name)), n = SHEET.size;
    if (row < 0) return null;
    const c = canvas(n, n), x = c.getContext('2d'), put = () => x.drawImage(sheet, SHEET.rows[row].indexOf(name) * n, row * n, n, n, 0, 0, n, n);
    put();
    if (how === 'stone') {
      x.globalCompositeOperation = 'saturation'; x.fillStyle = '#808080'; x.fillRect(0, 0, n, n);
      x.globalCompositeOperation = 'destination-in'; put();
    } else if (how) { x.globalCompositeOperation = 'source-in'; x.fillStyle = how; x.fillRect(0, 0, n, n); }
    return (cells[key] = c);
  }

  const cache = {};
  const mirror = r => r + [...r].reverse().join('');
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function paint(x, rows, ox, oy, pal) {
    rows.forEach((row, j) => [...row].forEach((ch, i) => { if (pal[ch]) { x.fillStyle = pal[ch]; x.fillRect(ox + i, oy + j, 1, 1); } }));
  }
  function layer(x, rows, ox, oy, iris) {
    const at = (i, j) => rows[j]?.[i] && rows[j][i] !== '.', fixed = { k: RIM, e: '#ffffff', i: iris };
    x.fillStyle = RIM;
    rows.forEach((r, j) => [...r].forEach((q, i) => { if (q !== '.') { x.fillRect(ox + i - 1, oy + j, 3, 1); x.fillRect(ox + i, oy + j - 1, 1, 3); } }));
    rows.forEach((r, j) => [...r].forEach((q, i) => {
      if (q === '.') return;
      const tone = q !== q.toLowerCase() || !at(i + 1, j) || !at(i, j + 1) ? 2 : !at(i, j - 1) || !at(i - 1, j) ? 0 : 1;
      x.fillStyle = fixed[q] || RAMP[q.toLowerCase()][tone]; x.fillRect(ox + i, oy + j, 1, 1);
    }));
  }
  // Ruhebild, .blink (Lider zu), .land (zwei Punkte tiefer, Koerper gestaucht)
  function hero(id, pose) {
    const f = FIGURES[id], c = canvas(32, 32), x = c.getContext('2d'), low = pose === 'land' ? 2 : 0;
    const head = both(f.head.map((r, i) => pose === 'blink' && f.eyes.includes(i) ? r.replace(/[eik]/g, i === f.eyes[f.eyes.length - 1] ? f.lid.toUpperCase() : f.lid) : r));
    const [trunk, bx, by] = f.body;
    for (const [rows, ox, oy] of f.back) layer(x, rows, ox, oy + low, f.iris);
    layer(x, low ? trunk.filter((_, i) => i !== 2 && i !== 6) : trunk, bx, by + low, f.iris);
    for (const [rows, ox, oy] of f.front.slice(0, id === 'medusa' || id === 'hades' ? 2 : 1)) layer(x, rows, ox, oy + low, f.iris);
    layer(x, head, f.at[0], f.at[1] + low, f.iris);
    for (const [rows, ox, oy] of f.front.slice(id === 'medusa' || id === 'hades' ? 2 : 1)) layer(x, rows, ox, oy + low, f.iris);
    c.fine = true;
    return c;
  }
  function sprite(name, state) {
    const key = state ? name + '/' + state : name;
    if (cache[key]) return cache[key];
    const dot = name.lastIndexOf('.'), base = dot > 0 ? name.slice(0, dot) : name;
    if (!FIGURES[base] && ART.includes(base)) return sprite('ares' + name.slice(base.length)); // Held ohne Code-Figur
    if (FIGURES[base]) return (cache[key] = hero(base, name.slice(base.length + 1)));
    const rows = base === 'mask' ? (MASKS[name.slice(5)] || MASKS.ares).map(mirror) : (HALF[name] || HALF[name + '.0'])?.map(mirror) || FULL[name] || FULL[name + '.0'];
    const c = canvas(rows[0].length, rows.length);
    paint(c.getContext('2d'), rows, 0, 0, base === 'gorgo' ? { ...PAL, ...GORGO_EYES[state || 'calm'] } : PAL);
    return (cache[key] = c);
  }
  // einfarbige Fassung (Aufblitzen, Nachbild, gesperrte Maske)
  function tint(name, color) {
    const key = name + '#' + color;
    if (cache[key]) return cache[key];
    const s = sprite(name), c = canvas(s.width, s.height), x = c.getContext('2d');
    c.fine = s.fine;
    x.drawImage(s, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
    return (cache[key] = c);
  }
  // Graustufen, fuer die Versteinerung
  function stone(name) {
    const key = name + '#stone';
    if (cache[key]) return cache[key];
    const s = sprite(name), c = canvas(s.width, s.height), x = c.getContext('2d');
    c.fine = s.fine;
    x.drawImage(s, 0, 0);
    const im = x.getImageData(0, 0, c.width, c.height), d = im.data;
    for (let i = 0; i < d.length; i += 4) { const v = 40 + Math.round((d[i] * 0.3 + d[i + 1] * 0.5 + d[i + 2] * 0.2) / 48) * 32; d[i] = v; d[i + 1] = v; d[i + 2] = v + 12; }
    x.putImageData(im, 0, 0);
    return (cache[key] = c);
  }

  // ---------- Schriftzug: grosse Lapidarbuchstaben 9x11 ----------
  const LOGO = {
    T: ['#########', '#########', '#..###..#', '...###...', '...###...', '...###...', '...###...', '...###...', '...###...', '..#####..', '..#####..'],
    O: ['...###...', '..#####..', '.###.###.', '###...###', '###...###', '###.#.###', '###...###', '###...###', '.###.###.', '..#####..', '...###...'],
    M: ['##.....##', '###...###', '####.####', '#########', '###.#.###', '###.#.###', '###...###', '###...###', '###...###', '###...###', '###...###'],
    B: ['#######..', '########.', '###..###.', '###..###.', '###.###..', '######...', '###.####.', '###..####', '###...###', '########.', '#######..'],
    F: ['#########', '#########', '###....##', '###......', '######...', '######...', '###..#...', '###......', '###......', '#####....', '#####....'],
    L: ['#####....', '#####....', '.###.....', '.###.....', '.###.....', '.###.....', '.###.....', '.###...##', '.###..###', '#########', '#########'],
    Y: ['###...###', '###...###', '###...###', '.###.###.', '.#######.', '..#####..', '...###...', '...###...', '...###...', '..#####..', '..#####..'],
    P: ['#######..', '########.', '###..####', '###...###', '###...###', '###..####', '########.', '#######..', '###......', '#####....', '#####....'],
    U: ['###...###', '###...###', '###...###', '###...###', '###...###', '###...###', '###...###', '###...###', '####.####', '.#######.', '..#####..'],
    S: ['..######.', '.########', '###....##', '###......', '#######..', '.#######.', '..#######', '......###', '##....###', '########.', '.######..'],
    V: ['###...###', '###...###', '###...###', '###...###', '.###.###.', '.###.###.', '.###.###.', '..#####..', '..#####..', '...###...', '....#....'],
    A: ['....#....', '...###...', '...###...', '..##.##..', '..##.##..', '.###.###.', '.#######.', '.#######.', '###...###', '###...###', '###...###'],
    'Γ': ['#########', '#########', '###....##', '###......', '###......', '###......', '###......', '###......', '###......', '#####....', '#####....'],
    'Δ': ['....#....', '...###...', '...###...', '..##.##..', '..##.##..', '.###.###.', '.##...##.', '###...###', '###...###', '#########', '#########'],
    E: ['#########', '#########', '###....##', '###......', '######...', '######...', '######...', '###......', '###....##', '#########', '#########'],
  };
  function lettering(text, light, mid, low, side) {
    const w = [...text].reduce((n, ch) => n + (ch === ' ' ? 5 : 10), 0), c = canvas(w + 1, 14), x = c.getContext('2d');
    const pass = (dx, dy, color) => {
      let at = 0;
      for (const ch of text) {
        if (ch === ' ') { at += 5; continue; }
        LOGO[ch].forEach((r, j) => [...r].forEach((p, i) => { if (p === '#') { x.fillStyle = color || (j < 1 ? light : j < 6 ? mid : low); x.fillRect(at + i + dx, j + dy, 1, 1); } }));
        at += 10;
      }
    };
    if (side) { pass(1, 3, side); pass(1, 2, side); pass(0, 2, side); pass(0, 1, '#000000'); pass(1, 1, '#000000'); }
    pass(0, 0);
    return c;
  }

  // ---------- Bitmap-Schrift, zur Laufzeit als TrueType gebaut ----------
  // Zeilen durch / getrennt, Grundlinie nach Zeile 7. ^ davor: beginnt eine Zeile hoeher
  const GLYPHS = {
    A: '..#../.#.#./.#.#./#...#/#####/#...#/#...#', B: '####./#...#/#...#/####./#...#/#...#/####.', C: '.####/#..../#..../#..../#..../#..../.####',
    D: '###../#..#./#...#/#...#/#...#/#..#./###..', E: '####/#.../#.../###./#.../#.../####', F: '####/#.../#.../###./#.../#.../#...',
    G: '.####/#..../#..../#.###/#...#/#...#/.####', H: '#...#/#...#/#...#/#####/#...#/#...#/#...#', I: '###/.#./.#./.#./.#./.#./###', J: '..##/...#/...#/...#/...#/#..#/.##.',
    K: '#...#/#..#./#.#../##.../#.#../#..#./#...#', L: '#.../#.../#.../#.../#.../#.../####', M: '#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#', N: '#...#/##..#/##..#/#.#.#/#..##/#..##/#...#',
    O: '.###./#...#/#...#/#...#/#...#/#...#/.###.', P: '####./#...#/#...#/####./#..../#..../#....', Q: '.###./#...#/#...#/#...#/#.#.#/#..#./.##.#', R: '####./#...#/#...#/####./#.#../#..#./#...#',
    S: '.####/#..../#..../.###./....#/....#/####.', T: '#####/..#../..#../..#../..#../..#../..#..', U: '#...#/#...#/#...#/#...#/#...#/#...#/.###.', V: '#...#/#...#/#...#/#...#/.#.#./.#.#./..#..',
    W: '#...#/#...#/#...#/#.#.#/#.#.#/##.##/#...#', X: '#...#/#...#/.#.#./..#../.#.#./#...#/#...#', Y: '#...#/#...#/.#.#./..#../..#../..#../..#..', Z: '#####/....#/...#./..#../.#.../#..../#####',
    'Ä': '^#...#/..#../.#.#./.#.#./#...#/#####/#...#/#...#', 'Ö': '^#...#/...../.###./#...#/#...#/#...#/#...#/.###.', 'Ü': '^#...#/...../#...#/#...#/#...#/#...#/#...#/.###.',
    a: '..../..../.##./...#/.###/#..#/.###', b: '#.../#.../###./#..#/#..#/#..#/###.', c: '.../.../.##/#../#../#../.##', d: '...#/...#/.###/#..#/#..#/#..#/.###', e: '..../..../.##./#..#/####/#.../.###',
    f: '.##/#../###/#../#../#../#..', g: '..../..../.###/#..#/#..#/#..#/.###/...#/.##.', h: '#.../#.../###./#..#/#..#/#..#/#..#', i: '#/./#/#/#/#/#', j: '.#/../.#/.#/.#/.#/.#/.#/#.', k: '#.../#.../#..#/#.#./##../#.#./#..#',
    l: '#./#./#./#./#./#./.#', m: '...../...../####./#.#.#/#.#.#/#.#.#/#.#.#', n: '..../..../###./#..#/#..#/#..#/#..#', o: '..../..../.##./#..#/#..#/#..#/.##.', p: '..../..../###./#..#/#..#/#..#/###./#.../#...', q: '..../..../.###/#..#/#..#/#..#/.###/...#/...#',
    r: '.../.../#.#/##./#../#../#..', s: '..../..../.###/#.../.##./...#/###.', t: '#../#../###/#../#../#../.##', u: '..../..../#..#/#..#/#..#/#..#/.###', v: '...../...../#...#/#...#/.#.#./.#.#./..#..', w: '...../...../#...#/#.#.#/#.#.#/#.#.#/.#.#.', x: '..../..../#..#/#..#/.##./#..#/#..#', y: '..../..../#..#/#..#/#..#/#..#/.###/...#/.##.', z: '..../..../####/...#/.##./#.../####',
    'ä': '#..#/..../.##./...#/.###/#..#/.###', 'ö': '#..#/..../.##./#..#/#..#/#..#/.##.', 'ü': '#..#/..../#..#/#..#/#..#/#..#/.###', 'ß': '.##./#..#/#..#/#.#./#..#/#..#/#.#.',
    0: '.###./#...#/#..##/#.#.#/##..#/#...#/.###.', 1: '.#./##./.#./.#./.#./.#./###', 2: '.###./#...#/....#/..##./.#.../#..../#####', 3: '####./....#/....#/.###./....#/....#/####.', 4: '...#./..##./.#.#./#..#./#####/...#./...#.', 5: '#####/#..../####./....#/....#/#...#/.###.', 6: '..##./.#.../#..../####./#...#/#...#/.###.', 7: '#####/....#/...#./..#../..#../.#.../.#...', 8: '.###./#...#/#...#/.###./#...#/#...#/.###.', 9: '.###./#...#/#...#/.####/....#/...#./.##..',
    '.': './././././#/#', ',': '../../../../../.#/.#/#.', ':': './#/#/././#/#', '!': '#/#/#/#/#/./#', '?': '.###./#...#/....#/..##./..#../...../..#..', '-': '..../..../..../####/..../..../....', '+': '...../..#../..#../#####/..#../..#../.....', '/': '....#/....#/...#./..#../.#.../#..../#....', '%': '#...#/#..#./...#./..#../.#.../.#..#/#...#', "'": '#/#/././././.', '(': '.#/#./#./#./#./#./.#', ')': '#./.#/.#/.#/.#/.#/#.', '·': './././#/././.', '×': '...../...../#...#/.#.#./..#../.#.#./#...#',
  };
  function buildFont() {
    const PX = 100, chars = Object.keys(GLYPHS).sort((a, b) => a.codePointAt(0) - b.codePointAt(0));
    const u16 = n => [(n >> 8) & 255, n & 255], u32 = n => [...u16(n >>> 16), ...u16(n & 65535)], pad4 = a => { while (a.length % 4) a.push(0); return a; };
    const glyf = [], loca = [0], hmtx = [], add = (rects, adv) => {
      if (rects.length) {
        const xs = rects.flatMap(r => [r[0], r[2]]), ys = rects.flatMap(r => [r[1], r[3]]);
        const pts = rects.flatMap(([a, b, c, d]) => [[a, b], [a, d], [c, d], [c, b]]); // im Uhrzeigersinn: gefuellt
        glyf.push(...u16(rects.length), ...u16(Math.min(...xs)), ...u16(Math.min(...ys)), ...u16(Math.max(...xs)), ...u16(Math.max(...ys)));
        rects.forEach((_, i) => glyf.push(...u16(i * 4 + 3)));
        glyf.push(0, 0, ...pts.map(() => 1));
        for (const k of [0, 1]) { let last = 0; for (const p of pts) { glyf.push(...u16(p[k] - last)); last = p[k]; } }
        pad4(glyf);
      }
      loca.push(glyf.length); hmtx.push([adv, rects.length ? Math.min(...rects.map(r => r[0])) : 0]);
    };
    add([[0, 0, 400, 700]], 500); add([], 300); // .notdef, Leerzeichen
    let maxRects = 1;
    for (const ch of chars) {
      let src = GLYPHS[ch], top = 7;
      if (src[0] === '^') { src = src.slice(1); top = 8; }
      const rows = src.split('/'), w = rows[0].length, rects = [];
      const on = (i, j) => rows[j]?.[i] === '#';
      // waagrechte und senkrechte Laeufe ueberlappen sich, so bleiben keine Haarlinien
      for (let j = 0; j < rows.length; j++) for (let i = 0; i < w; i++) if (on(i, j) && !on(i - 1, j)) { let k = i; while (on(k + 1, j)) k++; rects.push([i * PX, (top - j - 1) * PX, (k + 1) * PX, (top - j) * PX]); }
      for (let i = 0; i < w; i++) for (let j = 0; j < rows.length; j++) if (on(i, j) && !on(i, j - 1) && on(i, j + 1)) { let k = j; while (on(i, k + 1)) k++; rects.push([i * PX, (top - k - 1) * PX, (i + 1) * PX, (top - j) * PX]); }
      maxRects = Math.max(maxRects, rects.length);
      add(rects, (w + 1) * PX);
    }
    const n = hmtx.length, codes = [32, ...chars.map(c => c.codePointAt(0))], segs = codes.length + 1, pow = 2 ** Math.floor(Math.log2(segs));
    const sub = [...u16(4), ...u16(16 + segs * 8), ...u16(0), ...u16(segs * 2), ...u16(pow * 2), ...u16(Math.log2(pow)), ...u16((segs - pow) * 2),
      ...codes.flatMap(u16), 255, 255, 0, 0, ...codes.flatMap(u16), 255, 255, ...codes.flatMap((c, i) => u16(i + 1 - c)), 0, 1, ...codes.flatMap(() => [0, 0]), 0, 0];
    const utf = s => [...s].flatMap(c => u16(c.charCodeAt(0)));
    const names = [[1, 'Olymp'], [2, 'Regular'], [3, 'Olymp'], [4, 'Olymp'], [5, 'Version 1.0'], [6, 'Olymp']];
    let off = 0; const str = names.flatMap(([, s]) => utf(s));
    const name = [...u16(0), ...u16(names.length), ...u16(6 + names.length * 12), ...names.flatMap(([id, s]) => { const r = [...u16(3), ...u16(1), ...u16(0x409), ...u16(id), ...u16(s.length * 2), ...u16(off)]; off += s.length * 2; return r; }), ...str];
    const tables = {
      'OS/2': [...u16(4), ...u16(500), ...u16(400), ...u16(5), ...u16(0), ...[650, 600, 0, 75, 650, 600, 0, 350, 50, 300, 0].flatMap(u16), ...Array(10).fill(0), ...u32(3), ...u32(0), ...u32(0), ...u32(0), 79, 76, 89, 77, ...u16(64), ...u16(32), ...u16(Math.max(...codes)), ...u16(800), ...u16(-200), ...u16(0), ...u16(900), ...u16(200), ...u32(1), ...u32(0), ...u16(500), ...u16(700), ...u16(0), ...u16(32), ...u16(1)],
      cmap: [...u16(0), ...u16(1), ...u16(3), ...u16(1), ...u32(12), ...sub],
      glyf,
      head: [...u32(0x10000), ...u32(0x10000), ...u32(0), ...u32(0x5F0F3CF5), ...u16(3), ...u16(1000), ...Array(16).fill(0), ...u16(0), ...u16(-200), ...u16(600), ...u16(800), ...u16(0), ...u16(8), ...u16(2), ...u16(1), ...u16(0)],
      hhea: [...u32(0x10000), ...u16(800), ...u16(-200), ...u16(0), ...u16(600), ...u16(0), ...u16(0), ...u16(600), ...u16(1), ...Array(12).fill(0), ...u16(0), ...u16(n)],
      hmtx: hmtx.flatMap(([a, b]) => [...u16(a), ...u16(b)]),
      loca: loca.flatMap(u32),
      maxp: [...u32(0x10000), ...u16(n), ...u16(maxRects * 4), ...u16(maxRects), ...u16(0), ...u16(0), ...u16(2), ...Array(16).fill(0)],
      name,
      post: [...u32(0x30000), ...u32(0), ...u16(-100), ...u16(100), ...u32(0), ...Array(16).fill(0)],
    };
    const sum = a => { let s = 0; for (let i = 0; i < a.length; i += 4) s = (s + (((a[i] << 24) | (a[i + 1] << 16) | (a[i + 2] << 8) | a[i + 3]) >>> 0)) >>> 0; return s; };
    const tags = Object.keys(tables), dir = [...u32(0x10000), ...u16(tags.length), ...u16(128), ...u16(3), ...u16(tags.length * 16 - 128)], body = [];
    let headAt = 0; const start = 12 + tags.length * 16;
    for (const t of tags) {
      const data = tables[t], len = data.length; pad4(data);
      if (t === 'head') headAt = start + body.length;
      dir.push(...[...t].map(c => c.charCodeAt(0)), ...u32(sum(data)), ...u32(start + body.length), ...u32(len));
      for (const v of data) body.push(v);
    }
    const file = dir.concat(body), fix = u32((0xB1B0AFBA - sum(file)) >>> 0);
    fix.forEach((v, i) => { file[headAt + 8 + i] = v; });
    return new Uint8Array(file);
  }
  let fontReady = Promise.resolve();
  try { const f = new FontFace('Olymp', buildFont().buffer); document.fonts.add(f); fontReady = f.load().catch(() => {}); } catch (e) {}

  window.Sprites = {
    rows: name => FULL[name] || HALF[name].map(mirror),
    sprite, tint, stone, cut, sheetReady, SHEET, ART, lettering, canvas, fontReady, PAL, MASKS,
    names: [...Object.keys(FIGURES).flatMap(h => [h, h + '.blink', h + '.land']), ...Object.keys(MASKS).map(m => 'mask.' + m), ...Object.keys(HALF), ...Object.keys(FULL)],
  };
})();
