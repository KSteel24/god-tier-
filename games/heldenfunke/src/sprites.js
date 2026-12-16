// Sprites als Zeichenraster im Code: keine Bilddateien, keine Fremd-Assets. `m` ist die Farbe des Labor-Skins.
export const PALETTE = {
  o: '#0b0813', w: '#f4efe6', y: '#ffd23f', g: '#ff8a3d', r: '#e84a5f', t: '#3ec7b5', l: '#7bd96b', p: '#9b6bff',
  k: '#4a4466', a: '#6b6590', d: '#2d2945', s: '#e8b07a', b: '#8a5a3c', c: '#c9c1e0',
};

const tint = (rows, ch) => rows.map((r) => r.replaceAll(ch, 'm'));

export const SPRITES = {
  runner: tint(['...oooooo...', '..orrrrrro..', '.orrrrrrrro.', '.orwwrrwwro.', '.orwworowro.', '.orrrrrrrro.', '.orwrwrwrro.', '.orrrrrrrro.', '..orrrrrro..', '...o.oo.o...'], 'r'),
  shooter: tint(['...oooooo...', '..oppppppo..', '.oppwwwwppo.', '.opwwoowwpo.', '.opwwoowwpo.', '.oppwwwwppo.', '..oppppppo..', '..oppppppo..', '.ooppppppoo.', '.opoooooopo.', '.oo......oo.'], 'p'),
  hopper: tint(['....oooo....', '..oolllloo..', '.ollllllllo.', '.olwollowlo.', '.ollllllllo.', 'ollllllllllo', 'olllloollllo', '.oooooooooo.'], 'l'),
  fly: tint(['.ww..oo..ww.', 'wwww.tt.wwww', '.www.rt.www.', '..ww.tt.ww..', '.....oo.....'], 't'),
  rock: ['...oooooooo...', '..oaaaaaakko..', '.oaaakkkkkkko.', 'oaakkkkkkkkkko', 'okkkkkkkkkkddo', 'okkkkkkkkkdddo', '.odkkkkkkdddo.', '..oddddddddo..', '...oooooooo...'],
  heart: ['.rr.rr.', 'rrrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'],
  star: ['...y...', '...y...', 'yyyyyyy', '.yyyyy.', '..yyy..', '.yy.yy.', 'yy...yy'],
};

export function rasterize(rows, palette) {
  const out = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === '.') { x++; continue; }
      if (!Object.hasOwn(palette, ch)) throw new Error(`Unbekanntes Zeichen ${ch} in Zeile ${y}`);
      let n = 1;
      while (x + n < row.length && row[x + n] === ch) n++;
      out.push({ x, y, w: n, h: 1, c: palette[ch] });
      x += n;
    }
  });
  return out;
}

const GLYPHS = {
  0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001',
  5: '111100111001111', 6: '111100111101111', 7: '111001001001001', 8: '111101111101111', 9: '111101111001111',
};

export function digitRects(text, x, y, color) {
  const out = [];
  [...String(text)].forEach((ch, i) => {
    const g = GLYPHS[ch];
    if (!g) throw new Error(`Keine Ziffer: ${ch}`);
    for (let k = 0; k < 15; k++) if (g[k] === '1') out.push({ x: x + i * 4 + (k % 3), y: y + Math.floor(k / 3), w: 1, h: 1, c: color });
  });
  return out;
}
