'use strict';
// Wie aehnlich sind zwei Level? 1 = gleiche Gaenge. Verglichen wird, wie viele Gangfelder sich decken, auch gespiegelt und um bis zu drei Reihen verschoben
const cells = (l, flip) => new Set(l.map.flatMap((r, j) => [...r].flatMap((c, x) => '#x<>^v'.includes(c) ? [] : [(l.map.length - j) * 100 + (flip ? r.length - 1 - x : x)])));
module.exports = (a, b) => {
  const p = cells(a, false); let most = 0;
  for (const flip of [false, true]) { const q = cells(b, flip); for (let dy = -3; dy <= 3; dy++) { let n = 0; for (const c of q) if (p.has(c + dy * 100)) n++; most = Math.max(most, n / (p.size + q.size - n)); } }
  return most;
};
