'use strict';
// Musik: eigene Chiptune-Stuecke als Noten (ohne DOM, ohne Dateien) und die Uhr, die sie Schritt fuer Schritt ausgibt
(root => {
  const A = 55, AHEAD = 0.14; // Grundton und Vorlauf in Sekunden: kurz, damit Pause und Menue sofort still sind
  // Zeilen: '.' = Pause, Zahl = Halbtoene ueber dem Grundton des Stuecks, a b c = Akkordtoene des Taktes (A B C eine Oktave hoeher)
  const row = text => text.replace(/\|/g, ' ').trim().split(/\s+/).map(v => v === '.' ? null : v >= 'A' ? v : +v);
  // Stimme: Welle, Dauer, Lautstaerke, Versatz, Noten; bars = in welchen Takten (x), from = ab welcher Phase
  const voice = (wave, dur, vol, up, text, { bars = 'x', from = 0, until = 9 } = {}) => ({ wave, dur, vol, up, notes: row(text), bars, from, until });
  const drums = (text, o) => voice('drum', 0, 1, 0, text, o);
  const KIT = {
    K: { wave: 'triangle', f: 140, to: 42, dur: 0.13, vol: 0.26 }, T: { wave: 'triangle', f: 210, to: 90, dur: 0.12, vol: 0.14 },
    S: { from: 2400, to: 900, dur: 0.1, vol: 0.11 }, H: { wave: 'square', f: 5200, to: 3000, dur: 0.025, vol: 0.012 },
    O: { from: 7000, to: 5000, dur: 0.09, vol: 0.035 }, B: { from: 500, to: 90, dur: 0.28, vol: 0.2 }, Z: { from: 5200, to: 1700, dur: 0.42, vol: 0.045 },
  };
  const song = (beat, key, bar, chords, ...voices) => ({ beat: [].concat(beat), key, bar, chords, voices });

  const SONGS = {
    // Ebene 1 und alle Level: das Stueck der Gruft, phrygisch
    gruft: song(0.16, 0, 16, [[0], [0], [0], [3]],
      voice('triangle', 0.13, 0.26, 0, '0 0 12 0 1 0 8 7 0 0 12 0 5 3 1 3'),
      voice('square', 0.09, 0.03, 0, '24 . 19 20 . 24 27 . 25 . 20 19 . 15 13 .', { bars: '.x' }), drums('. . H .')),
    // Kristall: weite, glitzernde Laeufe in d-dorisch, ruhiger Bass
    kristall: song(0.132, 5, 16, [[0, 3, 7], [-2, 2, 5], [-4, 0, 3], [-7, 0, 5], [0, 3, 7], [-2, 2, 5], [5, 9, 12], [-5, 2, 7]],
      voice('triangle', 0.34, 0.25, 0, 'a . . . . . a . . . b . a . . .'),
      voice('triangle', 0.12, 0.075, 24, 'a b c A b c A B c A B C B A c b'),
      voice('square', 0.2, 0.028, 24, '7 . . 5 . . 3 . 2 . 3 . 5 . . .|5 . . 2 . . -2 . 0 . 2 . . . . .|3 . . 0 . . 3 . 7 . 5 . 3 . 0 .|5 . . . 7 . . . 10 . . 9 . . 5 .', { bars: '....xxxx' }),
      voice('sine', 0.5, 0.04, 36, 'c . . . . . . . a . . . . . . .'), drums('. . . . S . . . . . . . S . . O')),
    // Glut: galoppierend und heiss, phrygisch-dominant
    glut: song(0.112, 7, 16, [[0, 4, 7], [0, 4, 7], [1, 5, 8], [0, 4, 7], [-4, 1, 5], [-4, 1, 5], [-2, 1, 5], [0, 4, 7]],
      voice('triangle', 0.1, 0.25, 0, 'a . a a a . a a a . a a c . b a'), voice('sawtooth', 0.07, 0.03, 12, 'a . a a a . a a a . a a c . b a'),
      voice('square', 0.13, 0.03, 24, '0 . . 1 4 . . 5 4 . 1 . 0 . . .|7 . . 8 7 . 5 . 4 . 5 . 1 . 4 .|8 . . 7 5 . . 8 7 . 5 . 4 . 1 .|0 . 1 . 4 . 1 . 0 . . . . . . .', { bars: 'xxxx....' }),
      voice('sawtooth', 0.12, 0.022, 24, 'A . c . b . c . A . c . b . a .', { bars: '....xxxx' }), drums('K . H . S . H . K . K H S . H O')),
    // Sumpf: schleppender Dreier, g-Moll, tiefe Tupfer
    sumpf: song(0.172, -2, 12, [[0, 3, 7], [0, 3, 7], [8, 12, 15], [5, 8, 12], [0, 3, 7], [3, 7, 10], [5, 8, 12], [7, 11, 14]],
      voice('triangle', 0.24, 0.26, 0, 'a . . . . a c . . a . .'), voice('square', 0.06, 0.022, 24, '. . b . . c . . b . . c'),
      voice('triangle', 0.3, 0.1, 24, '7 . . 6 7 . 10 . . 7 . .|3 . . 2 3 . 0 . . . . .|8 . . 7 8 . 12 . . 10 . 8|7 . 5 . . 3 2 . 3 . . .'),
      voice('sine', 0.2, 0.05, 36, '. . . . . . . . . 12 7 3', { bars: '.x' }), drums('K . . . . H T . . S . T')),
    // Sternenmeer: hell und weit, F-lydisch
    stern: song(0.148, 8, 16, [[0, 4, 7], [2, 6, 9], [-1, 2, 7], [4, 7, 11], [-3, 0, 4], [2, 6, 9], [0, 4, 7], [-5, 2, 7]],
      voice('triangle', 0.26, 0.24, 0, 'a . . a . . A . a . . a . . c .'), voice('square', 0.07, 0.018, 24, 'a c b c A c b c a c b c A B A c'),
      voice('square', 0.3, 0.032, 24, '4 . . . 6 . 7 . 11 . . . . . 9 .|7 . . . 6 . 4 . 6 . . . . . . .|7 . . . 9 . 11 . 14 . . . . . 12 .|11 . . . 9 . 7 . 6 . . . 2 . . .'),
      voice('sine', 0.6, 0.04, 24, 'a . . . . . . . b . . . . . . .'), drums('K . H . . . S . . . K . S . H .')),
    // Puls: Klubtakt, c-Moll, Bass auf dem Zwischenschlag
    puls: song(0.12, 3, 16, [[0, 3, 7], [0, 3, 7], [-4, 0, 3], [-2, 2, 5], [0, 3, 7], [5, 8, 12], [-4, 0, 3], [-5, -1, 2]],
      voice('triangle', 0.14, 0.27, 0, '. . a A . . a A . . a A . a c A'), voice('sawtooth', 0.09, 0.026, 24, 'a . . b . . c . . b . . c . b .'),
      voice('square', 0.1, 0.028, 24, '12 . . 10 . . 7 . . . 3 . 5 . 7 .|12 . . 14 . . 15 . . . 10 . . . 7 .|8 . . 7 . . 3 . . . 0 . 3 . 7 .|5 . . 7 . . 10 . . . 11 . . . . .', { bars: '....xxxx' }),
      drums('K . O . K . O . K . O . K S O S')),
    // Freiflug: 24 Schritte steigende Laeufe, enden offen auf der fuenften Stufe des naechsten Stuecks
    flug: { ...song(0.12, 0, 24, [[0]],
      voice('square', 0.1, 0.036, 24, '0 7 12 7 3 10 15 10 5 12 17 12 8 15 20 15 7 14 19 14 11 19 23 26'), voice('triangle', 0.14, 0.07, 36, '. 0 . 12 . 3 . 15 . 5 . 17 . 8 . 20 . 7 . 19 . 11 . 23'),
      voice('triangle', 0.3, 0.24, 0, '0 . 0 . 3 . 3 . 5 . 5 . 8 . 8 . 7 . 7 . 7 7 7 7'), drums('K . H . . . H . K . H . . . H . K . S . S S S S')), len: 24, fly: true },
    // Golem: schwere Schritte, jeder Takt ein Stampfer, Tritonus im Ruecken
    stampf: song([0.196, 0.176, 0.158], 0, 16, [[0, 3, 7], [0, 3, 7], [1, 5, 8], [0, 6, 12]],
      voice('triangle', 0.3, 0.3, 0, 'a . . . a . . a . . a . b . . .'), voice('sawtooth', 0.2, 0.045, 12, 'a . . . a . . a . . a . b . . .'),
      drums('B . . . . . . . B . . . . . T T'), drums('K . . . K . . . K . . . K . . .'),
      voice('square', 0.24, 0.03, 12, '12 . . . . . 11 . 12 . . . 6 . . .|7 . . . . . 6 . 3 . . . 1 . . .'),
      drums('. . H . S . H . . . H . S . H H', { from: 1 }), voice('sawtooth', 0.1, 0.022, 24, 'a . a b . . a . a . b c . b . a', { from: 1 }),
      voice('square', 0.09, 0.024, 24, '12 13 12 6 12 13 12 6 15 13 12 6 7 6 3 1', { from: 2 }), drums('. . . K . . K . . . . K . K . .', { from: 2 })),
    // Zyklop: rastloser Laufbass, ein Alarmruf, der nicht loslaesst
    treib: song([0.122, 0.112, 0.103], 7, 16, [[0, 3, 7], [0, 3, 7], [-4, 0, 3], [-2, 2, 5]],
      voice('triangle', 0.1, 0.27, 0, 'a a A a a A a a a a A a c A c b'), voice('square', 0.12, 0.034, 24, '0 . 0 . 3 . 0 . 7 . 6 . 3 . . .|0 . 0 . 3 . 0 . 10 . 8 . 7 . . .|8 . 8 . 7 . 3 . 0 . 3 . 7 . . .|10 . 10 . 9 . 5 . 2 . 5 . 11 . . .'),
      drums('K . H . S . H . K . H . S . H .'), drums('. . O . . . O . . K O . . K O .', { from: 1 }),
      voice('sawtooth', 0.06, 0.022, 24, 'a c b c a c b c a c b c a c b c', { from: 1 }), voice('square', 0.07, 0.02, 36, '12 . 11 . 12 . 11 . 15 . 14 . 12 . 11 .', { from: 2 }), drums('. K . . . . . K . . . . . S S S', { from: 2 })),
    // Medusa: kriechende Halbtoene im Siebener, Zischen auf dem Takt
    schlang: song([0.15, 0.137, 0.125], 2, 14, [[0, 3, 6], [1, 4, 8], [0, 3, 6], [-1, 3, 8]],
      voice('triangle', 0.26, 0.27, 0, 'a . . a . . a . a . . b . .'), voice('triangle', 0.19, 0.11, 24, '0 1 4 3 1 0 -1 0 . 4 6 7 6 4|8 7 6 4 3 4 1 . 0 . -1 . 0 .|0 1 4 3 1 0 -1 0 . 6 7 8 11 8|7 6 4 3 1 3 4 1 0 . . . . .'),
      voice('sine', 0.7, 0.05, 36, 'c . . . . . . b . . . . . .'), drums('Z . . . . . . Z . . . . . .'), drums('K . . H . . H K . H . H . H'),
      voice('square', 0.08, 0.022, 24, 'a b c b a b c b a b c A c b', { from: 1 }), drums('. . T . S . . . . T . S . .', { from: 1 }),
      voice('sawtooth', 0.07, 0.02, 24, '12 11 12 13 12 11 8 7 8 11 12 13 15 13', { from: 2 }), drums('. K . . . K . . K . K . . S', { from: 2 })),
    // Eiswurm: der Bass bohrt sich halbtonweise in die Tiefe, dann bricht die Stimme von unten durch
    tiefenfrost: song([0.158, 0.144, 0.13], 5, 12, [[0, 3, 8], [-1, 2, 7], [-2, 1, 6], [3, 6, 11]],
      voice('triangle', 0.18, 0.3, 0, 'a a . b . a A . b . a .'), voice('sawtooth', 0.3, 0.04, 0, 'a . . . . . a . . . . .'),
      drums('K . . T . . K . T . . .'), voice('sine', 0.3, 0.05, 36, '15 . . 12 . . 8 . . 3 . .|14 . . 11 . . 7 . . 2 . .'),
      voice('square', 0.13, 0.034, 12, '. . . . . . 0 3 8 12 15 20|19 . . 14 . . 11 . 7 . 2 .|. . . . . . -2 1 6 10 13 18|23 . . 18 . . 15 . 11 . 6 .'),
      drums('. . S . . H . . S . H H', { from: 1 }), voice('sawtooth', 0.08, 0.022, 24, 'c b a c b a A c b A c b', { from: 1 }),
      voice('square', 0.07, 0.022, 24, '24 23 . 20 19 . 15 14 . 12 11 8', { from: 2 }), drums('. K . . K . . K . K . S', { from: 2 })),
    // Pilzkoenigin: ein schiefer Hofwalzer, Spieluhr ueber stampfendem Kontrabass
    pilzwalzer: song([0.134, 0.122, 0.111], 9, 12, [[0, 3, 7], [6, 9, 12], [-4, 0, 3], [-1, 2, 8]],
      voice('triangle', 0.24, 0.3, 0, 'a . . . . . c . . . . .'), voice('square', 0.07, 0.03, 24, '. . a . c . . . a . b .'),
      voice('sine', 0.32, 0.07, 36, '0 . 3 . 7 . 6 . 3 . 11 .|12 . 9 . 6 . 7 . 6 . 0 .|8 . 7 . 3 . 0 . -1 . 0 .|2 . 8 . 11 . 14 . 11 . 8 .'),
      voice('triangle', 0.3, 0.08, 24, '7 . . . 8 . 7 . . . 3 .|6 . . . 9 . 12 . . . 15 .|8 . . . 7 . 8 . . . 12 .|14 . . . 11 . 8 . . . 2 .'),
      drums('K . . . H . T . . . H .'), drums('. . S . . H . . S . H H', { from: 1 }), voice('sawtooth', 0.1, 0.024, 12, 'a . c a . c a . b a . c', { from: 1 }),
      voice('square', 0.06, 0.02, 36, '12 11 12 7 8 7 3 2 3 0 -1 0', { from: 2 }), drums('. K . . K . . K . K . S', { from: 2 })),
    // Glutdrache: jagender Galopp im grossen Bogen, Hoerner darueber, tiefe Fluegelschlaege
    drachenritt: song([0.108, 0.098, 0.09], -3, 16, [[0, 3, 7], [8, 12, 15], [5, 8, 12], [7, 11, 14]],
      voice('triangle', 0.11, 0.3, 0, 'a . a a c . a a A . a a c . b c'), voice('sawtooth', 0.09, 0.034, 12, 'a . . a . . a . a . . a . . a .'),
      voice('square', 0.36, 0.036, 24, '0 . . . 7 . . . 6 . 7 . 3 . . .|8 . . . 15 . . . 14 . 12 . 8 . . .|5 . . . 12 . . . 11 . 12 . 17 . . .|19 . . . 14 . . . 11 . 7 . 2 . . .'),
      drums('B . . K . . K . B . . K . K S .'), drums('. . H . S . H H . . H . S . H .', { from: 1 }), voice('sawtooth', 0.3, 0.022, 24, 'b . . . . . . . c . . . . . . .', { from: 1 }),
      voice('square', 0.06, 0.022, 36, 'a b c A c b a b c A B A c b c A', { from: 2 }), drums('. K . . K . . K . K . . K . S S', { from: 2 })),
    // Skorpion: lauernde Wueste in harmonischem Moll, Rassel und tiefe Trommel
    sandsturm: song([0.14, 0.126, 0.114], -2, 16, [[0, 3, 7], [1, 5, 8], [-1, 4, 7], [0, 5, 8]],
      voice('triangle', 0.2, 0.3, 0, 'a . . A a . . . a . b a . . c .'), voice('square', 0.11, 0.032, 24, '0 . 1 4 5 . 4 1 0 . . . . . . .|7 . 8 11 12 . 11 8 7 . . . . . . .|. . . . 12 13 12 11 8 . 7 . 5 . 4 .|5 . 4 1 0 . -1 . 0 . . . . . . .'),
      drums('B . . T . . K . B . T . . . K .'), voice('sawtooth', 0.2, 0.026, 12, 'a . . . . . . b . . . . . . . .'),
      drums('H H . H H . H . H H . H H . S .', { from: 1 }), voice('sine', 0.24, 0.06, 36, '. . . . . . . . 7 . 8 . 11 . 8 .', { from: 1 }),
      voice('square', 0.06, 0.02, 36, '12 13 16 13 12 11 8 7 8 11 12 11 8 5 4 1', { from: 2 }), drums('. K . . K . . K . . K . K S S S', { from: 2 })),
    // Siegesfanfare: einmal, dann Stille
    sieg: { ...song(0.115, 0, 16, [[0, 4, 7], [5, 9, 12], [0, 4, 7]],
      voice('square', 0.2, 0.06, 24, '0 . 0 0 4 . 7 . 12 . . 7 12 . 16 .|17 . . 16 14 . 12 . 14 . 11 . 14 . 19 .|24 . . . . . . . . . . . . . . .'), voice('square', 0.2, 0.035, 24, '-5 . -5 -5 0 . 4 . 7 . . 4 7 . 12 .|12 . . 12 9 . 9 . 11 . 7 . 11 . 14 .|19 . . . . . . . . . . . . . . .'),
      voice('triangle', 0.24, 0.24, 0, 'a . . a a . c . a . . a a . c .', { bars: 'xx.' }), voice('triangle', 1.6, 0.2, 12, 'a . . . . . . . . . . . . . . .', { bars: '..x' }), voice('triangle', 1.4, 0.09, 24, 'b . c . A . B . C . . . . . . .', { bars: '..x' }),
      drums('K . . S K . S . K . . S K S S S', { bars: 'xx.' }), drums('B . . . . . . . . . . . . . . .', { bars: '..x' })), len: 48, once: true },
  };
  const TIERS = ['gruft', 'kristall', 'glut', 'sumpf', 'stern', 'puls'], BOSS = { golem: 'stampf', zyklop: 'treib', medusa: 'schlang', wurm: 'tiefenfrost', pilz: 'pilzwalzer', drache: 'drachenritt', skorpion: 'sandsturm' };
  const tier = n => TIERS[n % TIERS.length];

  // Alles, was in diesem Schritt neu erklingt; shift versetzt das Flugmotiv in die Tonart des naechsten Stuecks
  function events(name, step, part = 0, shift = 0) {
    const s = SONGS[name], bar = Math.floor(step / s.bar), chord = s.chords[bar % s.chords.length], out = [];
    for (const v of s.voices) {
      const n = v.notes[step % v.notes.length]; if (n === null || part < v.from || v.bars[bar % v.bars.length] !== 'x') continue;
      if (v.wave === 'drum') { out.push(KIT[n]); continue; }
      const low = typeof n === 'string' ? 'abc'.indexOf(n.toLowerCase()) : -1;
      const tone = low >= 0 ? chord[low] + (n < 'a' ? 12 : 0) : n + (name === 'gruft' && v.wave === 'triangle' ? chord[0] : 0);
      out.push({ wave: v.wave, f: A * 2 ** ((s.key + shift + v.up + tone) / 12), dur: v.dur, vol: v.vol });
    }
    return out;
  }

  // Die Uhr: genau ein Stueck zugleich, Wechsel nur auf dem Schlag. want: { key, part, rate, song, then, left } oder null = still
  const player = () => ({ key: '', song: '', part: 0, step: 0, next: 0, shift: 0 });
  function begin(s, name, part, shift) { s.song = name; s.step = 0; s.part = part; s.shift = shift; }
  function pull(s, want, now, emit) {
    if (!want) return;
    let late = s.next < now; if (late) s.next = now + 0.04; // nach Pause oder Ruckler kein Nachholen
    while (s.next < now + AHEAD) {
      if (s.key !== want.key && (!s.song || late || s.step % 2 === 0)) {
        const name = want.song || want.key; s.key = want.key;
        if (s.song !== name) begin(s, name, want.part, want.then ? SONGS[want.then].key : 0);
      }
      let song = SONGS[s.song]; if (!song) return;
      if (song.len && s.step >= song.len) {
        if (!song.fly || !want.then) { if (song.once) { s.song = ''; return; } s.step -= 8; } // Flug dauert laenger als gedacht: letzte Steigerung noch einmal
        else { begin(s, want.then, 0, 0); song = SONGS[s.song]; }
      }
      if (s.key === want.key && s.step % 4 === 0) s.part = want.part;
      for (const e of events(s.song, s.step, s.part, s.shift)) emit(e, s.next);
      const left = song.fly && want.left !== undefined ? (want.left - (s.next - now)) / (song.len - s.step) : 0; // der Flug endet genau mit der Landung
      s.next += song.fly ? Math.min(0.2, Math.max(0.07, left || song.beat[0])) : (song.beat[s.part] || song.beat[0]) * (want.rate || 1); s.step++; late = false;
    }
  }
  const api = { SONGS, TIERS, BOSS, tier, events, player, pull };
  if (typeof module !== 'undefined') module.exports = api; else root.Songs = api;
})(typeof window === 'undefined' ? globalThis : window);
