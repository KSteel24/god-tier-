  // ---------- Tiefenkrake: praller Mantel mit Leuchtpunkten, Augen mit Querschlitz, Schnabel, acht Arme mit Saugnaepfen ----------
  // Arme je Seite von hinten nach vorn: [x, y, Radius] fuer rechts, links gespiegelt. Posen haben gleich viele Punkte, so gleitet eine in die andere
  const ARMS = {
    rest: [[[8, 7, 4.6], [17, 9, 4.2], [21, 1, 3.4], [18, -7, 2.7], [20, -14, 2], [23.5, -10, 1.3]], [[8, 10, 4.6], [14, 16, 4.2], [20, 17, 3.2], [24, 12, 2.4], [21, 8, 1.8], [19, 11, 1.2]], [[4, 10, 4.6], [7, 17, 4], [12, 20, 3.2], [17, 20, 2.4], [18, 16, 1.7], [15, 16, 1.2]], [[2, 9, 4], [3, 15, 3.6], [3, 20, 3], [7, 22, 2.2], [9, 19, 1.5], [7, 18, 1.1]]],
    tuck: [[[8, 7, 4.6], [15, 9, 4.4], [17, 14, 3.6], [13, 17, 2.8], [10, 14, 2], [12, 12, 1.3]], [[8, 10, 4.6], [13, 14, 4.4], [15, 19, 3.4], [10, 21, 2.4], [8, 18, 1.8], [10, 17, 1.2]], [[4, 10, 4.6], [8, 15, 4], [10, 20, 3.2], [5, 21, 2.4], [3, 18, 1.7], [5, 17, 1.2]], [[2, 9, 4], [4, 14, 3.6], [4, 19, 3], [2, 22, 2.2], [1, 20, 1.5], [2, 19, 1.1]]],
    fan: [[[8, 5, 4.6], [17, 0, 4.2], [22, -8, 3.4], [21, -16, 2.7], [16, -19, 2], [15, -15, 1.3]], [[9, 8, 4.6], [17, 9, 4.2], [23, 5, 3.4], [23.5, -1, 2.4], [21, -4, 1.8], [20, -1, 1.2]], [[8, 11, 4.6], [15, 16, 4], [20, 17, 3.2], [23.5, 13, 2.4], [22, 10, 1.7], [20, 12, 1.2]], [[4, 13, 4], [8, 20, 3.6], [14, 22, 3], [18, 21, 2.2], [18, 18, 1.5], [15, 18, 1.1]]],
    flat: [[[8, 12, 4.4], [15, 15, 4], [20, 19, 3.2], [23, 21, 2.4], [24, 18, 1.8], [23, 17, 1.2]], [[8, 14, 4.4], [13, 18, 4], [17, 21, 3], [21, 22, 2.2], [24, 22, 1.6], [24, 22, 1.2]], [[5, 15, 4.4], [8, 19, 3.8], [12, 21, 3], [16, 22, 2.2], [18, 22, 1.6], [20, 22, 1.2]], [[2, 15, 4], [3, 19, 3.4], [4, 21, 2.8], [7, 22, 2], [9, 22, 1.5], [11, 21, 1.1]]],
    fling: [[[8, 5, 4.6], [16, -2, 4.2], [18, -11, 3.4], [22, -16, 2.7], [23.5, -20, 2], [22, -23, 1.3]], [[8, 9, 4.6], [16, 8, 4.2], [21, 2, 3.2], [23, 3, 2.4], [23.5, 8, 1.8], [22, 8, 1.2]], [[5, 11, 4.6], [11, 16, 4], [17, 14, 3.2], [22, 16, 2.4], [24, 20, 1.7], [21, 21, 1.2]], [[2, 10, 4], [5, 16, 3.6], [9, 20, 3], [13, 19, 2.2], [15, 22, 1.5], [12, 23, 1.1]]],
  };
  const BULGE = [[0, 0.22], [0.05, 0.46], [0.13, 0.7], [0.25, 0.9], [0.4, 1], [0.55, 0.97], [0.68, 0.84], [0.8, 0.78], [1, 0.82]];
  const krake = {
    between(a, b, k) { return a.map((arm, i) => arm.map((p, j) => p.map((v, c) => mix(v, b[i][j][c], k)))); },
    // Arm mit Saugnaepfen an der Innenseite; club = breite Keule am Ende
    arm(pts, side, club = 0, few = 1.7) {
      const line = curve(pts, 7); tube(line, 0);
      for (let i = 5; i < line.length - 5; i += 4) { const [x, y, r] = line[i], [p, q] = [line[i + 1][0] - line[i - 1][0], line[i + 1][1] - line[i - 1][1]], n = Math.hypot(p, q) || 1, a = -q / n * side, b = p / n * side; if (r < few) continue; const e = Math.max(0.6, r * 0.62); if (r > 2.6) { dot(Math.round(x + a * e), Math.round(y + b * e), INK['*']); dot(Math.round(x + a * (e + 1)), Math.round(y + b * (e + 1)), INK['-']); } else dot(Math.round(x + a * e), Math.round(y + b * e), INK['*']); }
      if (club) { const [x, y] = pts[pts.length - 1]; oval(x, y, club + 1, club * 0.8 + 1, INK.o); oval(x, y, club, club * 0.8, INK['+']); oval(x - 1, y - 1, club - 1.5, club * 0.8 - 1.5, INK['#']); for (const [i, j] of [[-2, 1], [1, 2], [2, -1], [-1, -2]]) rect(x + i, y + j, 1, 1, INK['*']); }
    },
    // Mantel: unten bei y, h hoch, w halb breit; lean kippt die Spitze
    mantle(x, y, w, h, lean, s) {
      const half = f => { let i = 1; while (i < BULGE.length - 1 && BULGE[i][0] < f) i++; const [a, b] = [BULGE[i - 1], BULGE[i]]; return w * mix(a[1], b[1], (f - a[0]) / (b[0] - a[0])); }, mid = f => x + lean * (1 - f) ** 1.6, rows = [];
      for (let j = 0; j <= h; j++) { const f = j / h; rows.push([Math.round(mid(f) - half(f)), Math.round(mid(f) + half(f)), Math.round(y - h + j), f]); }
      for (const [l, r, t] of rows) { rect(l - 1, t, r - l + 3, 1, INK.o); rect(l, t - 1, r - l + 1, 3, INK.o); }
      for (const [l, r, t, f] of rows) for (let i = l; i <= r; i++) { const e = (i - l) / (r - l || 1) * 2 - 1, v = e * 0.75 + (f - 0.35) * 0.55 + (f < 0.12 ? e * 0.2 : 0); dot(i, t, v > 0.78 ? INK['-'] : v > 0.4 ? INK['+'] : INK['#']); }
      const at = (e, f) => [Math.round(mid(f) + e * half(f)), Math.round(y - h + f * h)];
      for (const [e, f, r] of [[-0.45, 0.2, 2], [0.3, 0.13, 1.4], [0.5, 0.36, 2.2], [-0.72, 0.42, 1.4], [0.02, 0.36, 1.4]]) { const [a, b] = at(e, f); oval(a, b, r, r * 0.8, INK[e > 0.25 ? '-' : '+']); dot(a, b, INK['*']); } // Flecken mit Leuchtpunkt
      if (s.phase) for (const [e, f] of [[-0.2, 0.08], [-0.16, 0.12], [-0.22, 0.16], [-0.14, 0.2], [-0.18, 0.25], ...(s.phase > 1 ? [[0.7, 0.45], [0.62, 0.5], [0.68, 0.55], [0.58, 0.59], [0.3, 0.24], [0.24, 0.28]] : [])]) dot(...at(e, f), INK.o);
      return at;
    },
    // Auge mit schwerem Lid und waagrechtem Schlitz. open 0 zu, 1 wach, 2 aufgerissen
    eye(x, y, d, open, [lx, ly]) {
      const h = open > 1 ? 4.4 : 3.6; spike(x + d * 3, y - h, d > 0 ? 1.0 : 2.14, 6, 2.6, INK[d < 0 ? '#' : '+'], INK['+']); oval(x, y, 6.4, h + 1.6, INK.o); oval(x, y, 5.4, h + 0.6, INK[d < 0 ? '#' : '+']);
      if (open < 0.15) { for (let i = -4; i <= 4; i++) rect(x + i, y + 1 - Math.round(Math.abs(i * d + 4) * -0.25 + 1), 1, 2, INK.o); return; }
      oval(x, y + 0.6, 4, h - 0.6, INK.o); oval(x, y + 0.6, 3.6, h - 1, INK['*']);
      const a = Math.round(lx * 1.4), b = Math.round(-ly * 0.9) + 1; rect(x - 2 + a, y + b - 1, 5, open > 1 ? 3 : 2, INK.o); // Schlitz
      for (let i = -5; i <= 5; i++) { const lid = Math.round(-1.5 - i * d * 0.42 + (1 - Math.min(1.15, open)) * 4); for (let j = -5; j <= lid; j++) if ((i / 5.7) ** 2 + (j / (h + 0.9)) ** 2 <= 1) dot(x + i, y + j, j === lid ? INK.o : INK[d < 0 ? '#' : '+']); } // Lid faellt zur Mitte ab: boeser Blick
    },
    beak(x, y, gape) { const g = Math.round(gape); oval(x, y, 3 + g * 0.5, 1.5 + g * 0.7, INK.o); for (let j = 0; j < 4; j++) rect(x - 3 + j, y - 1 - (g >> 1) + j, 7 - 2 * j, 1, INK['*']); for (let j = 0; j < 2; j++) rect(x - 2 + j, y + 2 + (g >> 1) - j, 5 - 2 * j, 1, INK['*']); },
    maw(x, y, r, s) { // Schlund: Zahnkranz um ein Loch
      oval(x, y, r + 2, r + 2, INK.o); oval(x, y, r + 1, r + 1, INK['+']); oval(x, y, r, r, INK['-']); oval(x, y, r - 1, r - 1, INK.o);
      if (r < 6) return; const n = 10, long = Math.min(3.5, r * 0.4); for (let k = 0; k < n; k++) { const a = k * Math.PI * 2 / n + (s.calm ? 0 : s.clock * 2); for (let e = 0; e < long; e += 0.5) for (const j of e < long * 0.45 ? [-0.8, 0, 0.8] : [0]) dot(Math.round(x + Math.cos(a) * (r - 1 - e) - Math.sin(a) * j), Math.round(y + Math.sin(a) * (r - 1 - e) + Math.cos(a) * j), INK['*']); }
    },
    puff(x, y, r) { oval(x, y, r + 1, r + 1, INK.o); oval(x, y, r, r, INK.b); oval(x + 0.6, y + 0.8, r - 1.4, r - 1.4, INK.o); if (r > 4) oval(x - r * 0.25, y - r * 0.2, r * 0.3, r * 0.25, INK.b); },
    draw(s, A) {
      const b = wave(s, 1.7), warm = A.step === 'windup', hit = A.step === 'strike', turn = A.attack && A.attack.angle !== undefined && Math.cos(A.attack.angle) < 0 ? -1 : 1;
      let w = 14 + b * 0.4, h = 31 + b, x = 0, y = 8, lean = 2, open = 1, gape = 0, maw = 0, arms = ARMS.rest, lash = null, look = s.look, ink = 0, swirl = 0;
      if (A.kind === 'lash') { // ein Arm mit Keule holt ueber den Kopf aus und peitscht zu Boden
        const up = [[8, 7, 5], [19, 5, 4.8], [22, -7, 4.2], [16, -18, 3.6], [6, -21, 3.2], [-2, -19, 3]], down = [[10, 6, 5], [15, -8, 4.8], [21, -9, 4.4], [23, 0, 4], [23, 9, 3.6], [21, 17, 3.4]];
        if (warm) { const k = soft(A.p * 1.5); lash = ARMS.rest[0].map((p, j) => p.map((v, c) => mix(v, up[j][c], k))); x = -3 * turn * k; lean = 2 - 6 * turn * k; y += 2 * k; h -= 5 * k; } else { lash = down; x = -2 * turn; lean = -5 * turn; h = 28; y = 9; gape = 3; }
        look = [turn, -0.3];
      } else if (A.kind === 'ink') { // pumpt sich auf, dann schiesst Tinte unter ihm hervor und er faellt zusammen
        if (warm) { const k = soft(A.p * 1.4); w += 6 * k; h += 1 * k; y -= 1 * k; x = shake(s, A.p > 0.6); open = A.p > 0.4 ? 0 : 1; arms = krake.between(ARMS.rest, ARMS.tuck, k); lean = 2 - 2 * k; } else { w = 11; h = 29; y = 4; lean = 0; open = 2; arms = krake.between(ARMS.fan, ARMS.fling, 0.35); ink = 1; }
      } else if (A.kind === 'suck') { // Kopf zurueck, Arme zum Trichter, der Schlund dreht sich
        const k = warm ? soft(A.p * 1.4) : 1; arms = krake.between(ARMS.rest, warm ? ARMS.fling : ARMS.fan, warm ? k * 0.8 : 1); y -= 5 * k; h -= warm ? 3 * k : 10; w += warm ? 3 * k : 0; lean = 2 - 2 * k; maw = warm ? 1.5 + 4 * k : 10; open = warm ? 1 : 2; swirl = warm ? 0 : 1; look = [0, -1];
      }
      if (roars(s)) { arms = ARMS.fan; gape = 5; open = 2; x = shake(s, 1); h = 32; w = 15; y = 6; }
      if (hurt(s)) { arms = ARMS.fling; x = -3; lean = -9; h = 28; open = 0; gape = 4; }
      if (s.tired) { arms = ARMS.flat; y = 15; h = 23 + b * 0.6; w = 16; lean = -12; open = 0.45; look = [0, -1]; }
      if (s.back < 0.4) { const k = soft(s.back / 0.4); pen.y += Math.round(30 * (1 - k)); pen.floor = 22; }
      pen.floor = Math.min(pen.floor, 24);
      if (ink) for (const [i, j, r] of []) krake.puff(i, j, r);
      const put = i => { for (const d of [-1, 1]) { if (lash && i === 0 && d === turn) continue; const sway = s.tired || hurt(s) ? 0 : 1, pts = arms[i].map(([p, q, r], j) => { const m = j / 5 * sway, a = Math.sin((s.calm ? 0 : s.clock * 2.2) + i * 1.9 + (d > 0 ? 0 : 1.3) - j * 0.7) * 1.6 * m; return [d * (p - Math.abs(a) * 0.6) + x * (1 - j / 5), Math.min(22 - r * 0.5, q + a), r]; }); krake.arm(pts, i ? -d : d, 0, [1.7, 1.7, 2.7, 9][i]); } };
      const whip = () => { if (lash) krake.arm(lash.map(([p, q, r]) => [p * turn, q, r]), -turn, 4.4); };
      put(0); if (warm) whip(); put(1);
      const at = krake.mantle(x, y, w, h, lean, s); put(2);
      const ey = Math.round(y - 5 - (maw ? 3 : 0)), ex = Math.round(w * 0.62), ox = Math.round(x + lean * 0.06);
      if (!maw) put(3); if (hit) whip();
      if (maw) krake.maw(x, y + 5, maw, s); else if (gape) krake.beak(ox, y + 1, gape);
      for (const d of [-1, 1]) krake.eye(ox + d * ex, ey, d, open, look);
      if (ink) { rect(-3, 5, 7, 5, INK['+'], true); rect(-2, 8, 5, 3, INK.o); for (const [i, j, r] of [[-20, 17, 5.5], [20, 17, 5.5], [-13, 13, 5], [13, 13, 5], [-12, 19, 5], [12, 19, 5], [0, 13, 5], [-6, 17, 6], [6, 17, 6], [0, 19, 4.6]]) krake.puff(i, j, r); for (const [i, j] of [[-25, 8], [24, 7], [-18, 6], [17, 5]]) rect(i, j, 2, 2, INK.b, true); }
      if (hit && lash) for (const [i, j] of [[15, 21], [12, 18], [15, 14], [26, 11]]) rect(i * turn, j, 2, 2, INK['*']); // Splitter am Boden
      if (swirl) for (let k = 0; k < 9; k++) { const a = k * 0.698 + 0.35 - (s.calm ? 0 : s.clock * 5); for (let e = 0; e < 6; e++) { const r = 21 - e * 1.3, w = a + e * 0.09; if (Math.sin(w) > -0.3) rect(x + Math.cos(w) * r, Math.min(22, y + 5 + Math.sin(w) * r), e > 2 ? 2 : 1, 1, INK['*']); } } // Wasser zieht sich in Boegen hinein
      plate('kPlate', 0, s, ...at(-0.55, 0.4)); plate('kPlate', 1, s, ...at(0.38, 0.17)); pen.floor = 99;
    },
  };

