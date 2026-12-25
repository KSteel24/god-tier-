'use strict';
// Einstellungen, Statistik, Erfolge und Abspanntext (ohne DOM). Alles bleibt im Spielstand auf dem Geraet
(root => {
  const flag = (v, other) => typeof v === 'boolean' ? v : other;
  // frueher gab es nur einen Schalter fuer beides (mute)
  function options(old) { const o = old || {}, on = o.mute !== true; return { music: flag(o.music, on), sound: flag(o.sound, on), calm: o.calm === true }; }

  const FIELDS = ['dots', 'coins', 'loops', 'foes', 'spikes', 'wins', 'daily', 'gates', 'deaths', 'time', 'far'], fine = v => Number.isFinite(v) && v > 0 ? Math.min(1e9, v) : 0;
  const cleanStats = old => Object.fromEntries(FIELDS.map(k => [k, fine((old || {})[k])]));
  function add(stats, gained) { for (const k of FIELDS) if (gained[k]) stats[k] = k === 'far' ? Math.max(stats.far, gained.far) : stats[k] + gained[k]; }

  const sum = list => list.reduce((n, v) => n + v, 0), won = (s, a, b) => s.scores.slice(a, b).filter(Boolean).length, stat = k => s => s.stats[k];
  const FEATS = [
    { id: 'first', text: 'SCHAFFE EIN LEVEL', goal: 1, coins: 10, have: s => won(s, 0, 30) },
    { id: 'world1', text: 'SCHAFFE WELT 1', goal: 10, coins: 25, have: s => won(s, 0, 10) },
    { id: 'world2', text: 'SCHAFFE WELT 2', goal: 10, coins: 50, have: s => won(s, 10, 20) },
    { id: 'world3', text: 'SCHAFFE WELT 3', goal: 10, coins: 100, have: s => won(s, 20, 30) },
    { id: 'guards', text: 'BESIEGE ALLE WÄCHTER', goal: 3, coins: 100, have: s => s.guards.filter(g => g[1]).length },
    { id: 'pure', text: 'WÄCHTER MIT 3 STERNEN', goal: 3, coins: 100, have: s => s.guards.filter(g => g[0] === 3).length },
    { id: 'stars30', text: 'HOLE 30 LEVELSTERNE', goal: 30, coins: 40, have: s => sum(s.stars) },
    { id: 'stars90', text: 'HOLE ALLE 90 STERNE', goal: 90, coins: 250, have: s => sum(s.stars) },
    { id: 'loops25', text: 'FLIEGE 25 SCHLINGEN', goal: 25, coins: 20, have: stat('loops') },
    { id: 'loops250', text: 'FLIEGE 250 SCHLINGEN', goal: 250, coins: 100, have: stat('loops') },
    { id: 'foes', text: 'SPRENGE 50 GEGNER', goal: 50, coins: 60, have: stat('foes') },
    { id: 'dots', text: 'SAMMLE 10000 FUNKEN', goal: 10000, coins: 80, have: stat('dots') },
    { id: 'far10', text: 'ENDLOS: ABSCHNITT 10', goal: 10, coins: 40, have: stat('far') },
    { id: 'far30', text: 'ENDLOS: ABSCHNITT 30', goal: 30, coins: 150, have: stat('far') },
    { id: 'daily', text: 'SPIELE 7 TAGESGRÜFTE', goal: 7, coins: 60, have: stat('daily') },
  ];
  // Neu Geschafftes eintragen und einmal bezahlen; liefert die neuen Erfolge
  function award(save) {
    const had = FEATS.filter(f => Array.isArray(save.feats) && save.feats.includes(f.id)).map(f => f.id), fresh = FEATS.filter(f => !had.includes(f.id) && f.have(save) >= f.goal);
    save.feats = had.concat(fresh.map(f => f.id)); save.coins += sum(fresh.map(f => f.coins)); return fresh;
  }
  const clock = t => t >= 3600 ? `${Math.floor(t / 3600)} STD ${Math.floor(t % 3600 / 60)} MIN` : `${Math.floor(t / 60)} MIN`;

  // Abspann: s = Zeile, k = Groesse, art = Bild statt Text, gap = Abstand danach
  const roll = q => [
    { art: 'logo', gap: 46 }, { s: 'DIE GRUFT IST FREI', k: 2, gap: 70 },
    { s: 'BESIEGT', k: 1.6, gap: 20 }, { art: 'golem', gap: 8 }, { s: 'DER GOLEM', k: 2, gap: 34 }, { art: 'zyklop', gap: 8 }, { s: 'DER ZYKLOP', k: 2, gap: 34 }, { art: 'medusa', gap: 8 }, { s: 'DIE MEDUSA', k: 2, gap: 70 },
    { s: 'DIE FIGUREN', k: 1.6, gap: 24 }, { art: 'heroes', gap: 70 },
    { s: 'DEINE REISE', k: 1.6, gap: 24 }, { s: q.stars + ' VON 90 STERNEN', k: 1.6, gap: 16 }, { s: q.loops + ' SCHLINGEN', k: 1.6, gap: 16 }, { s: q.foes + ' GEGNER GESPRENGT', k: 1.6, gap: 16 }, { s: clock(q.time) + ' SPIELZEIT', k: 1.6, gap: 70 },
    { s: 'MUSIK, KLANG UND BILD', k: 1.6, gap: 12 }, { s: 'ENTSTEHEN IM GERÄT', k: 1.6, gap: 70 },
    { s: 'DOCH TIEF UNTEN', k: 1.6, gap: 14 }, { s: 'STEIGT NOCH DIE FLUT', k: 1.6, gap: 40 }, { s: 'DANKE FÜRS SPIELEN', k: 2, gap: 0 },
  ];
  const api = { options, cleanStats, add, FEATS, award, clock, roll };
  if (typeof module !== 'undefined') module.exports = api; else root.Feats = api;
})(typeof window === 'undefined' ? globalThis : window);
