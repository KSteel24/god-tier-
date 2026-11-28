// Die Sternbilder. Koordinaten in einem Feld von 100 x 100, vereinfacht nachgezeichnet (keine Sternkarte).
// Die Reihenfolge der Sterne ist die Reihenfolge, in der sie aufleuchten.
export const POOL = [
  { id: 'kassiopeia', name: 'Kassiopeia', fact: 'Die Königin am Himmel. Ihr W ist von Deutschland aus das ganze Jahr zu sehen.',
    stars: [[8, 30], [27, 68], [50, 42], [72, 72], [92, 28]], edges: [[0, 1], [1, 2], [2, 3], [3, 4]] },
  { id: 'leier', name: 'Leier', fact: 'Ihr hellster Stern heißt Wega und gehört zu den hellsten Sternen des Nachthimmels.',
    stars: [[50, 12], [40, 45], [62, 48], [36, 82], [58, 86]], edges: [[0, 1], [0, 2], [1, 2], [1, 3], [2, 4], [3, 4]] },
  { id: 'schwan', name: 'Schwan', fact: 'Das Nördliche Kreuz: ein langer Hals, zwei weit ausgebreitete Flügel, im Sommer hoch am Himmel.',
    stars: [[50, 8], [50, 38], [50, 64], [50, 92], [14, 46], [86, 46]], edges: [[0, 1], [1, 2], [2, 3], [4, 1], [1, 5]] },
  { id: 'delphin', name: 'Delphin', fact: 'Klein und leicht zu finden: ein kleiner Rhombus mit Schwanz, im Spätsommer am Abendhimmel.',
    stars: [[42, 22], [60, 20], [64, 40], [46, 42], [40, 70], [36, 92]], edges: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5]] },
  { id: 'wagen', name: 'Großer Wagen', fact: 'Teil des Großen Bären. Am mittleren Deichselstern Mizar erkennt man mit scharfem Blick einen zweiten Stern, Alkor.',
    stars: [[6, 30], [22, 46], [38, 50], [52, 46], [86, 32], [92, 66], [56, 74]], edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]] },
  { id: 'orion', name: 'Orion', fact: 'Der Jäger des Winterhimmels. Drei Sterne in einer Reihe bilden seinen Gürtel, rot leuchtet Beteigeuze.',
    stars: [[50, 6], [28, 16], [72, 18], [40, 46], [50, 48], [60, 50], [24, 88], [76, 86]], edges: [[0, 1], [0, 2], [1, 3], [2, 5], [3, 4], [4, 5], [3, 6], [5, 7]] },
  { id: 'loewe', name: 'Löwe', fact: 'Ein Frühlingssternbild. Sein hellster Stern Regulus sitzt am Ende einer Sichel, die wie ein Fragezeichen aussieht.',
    stars: [[18, 76], [24, 58], [28, 40], [36, 24], [46, 12], [56, 18], [66, 36], [62, 64], [94, 48]], edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [2, 6], [6, 8], [8, 7], [7, 0]] },
  { id: 'skorpion', name: 'Skorpion', fact: 'Im Sommer tief im Süden. Der rote Antares in seiner Mitte gilt als Herz des Skorpions.',
    stars: [[76, 8], [64, 18], [58, 32], [52, 46], [46, 58], [40, 70], [32, 84], [40, 94], [54, 88]], edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8]] },
];

/** Das Sternbild einer Gewohnheit auf einer Stufe. seed verschiebt die Reihenfolge, damit nicht jede Gewohnheit mit demselben beginnt. */
export const forLevel = (seed, level) => POOL[(((seed % POOL.length) + POOL.length) % POOL.length + level) % POOL.length];

/** Aus der Gesamtzahl entzündeter Sterne: aktuelle Stufe, wie viele Sterne dort leuchten, wie viele es sind. */
export function progress(seed, total) {
  let level = 0, rest = Math.max(0, total);
  for (;;) {
    const c = forLevel(seed, level), n = c.stars.length;
    if (rest < n) return { level, lit: rest, size: n, constellation: c };
    rest -= n; level++;
  }
}

/** Alle vollendeten Sternbilder, mit dem Tag, an dem der letzte Stern entzündet wurde. dates: aufsteigend sortierte Tage. */
export function completions(seed, dates) {
  const out = []; let cum = 0, level = 0;
  for (;;) {
    const c = forLevel(seed, level);
    cum += c.stars.length;
    if (cum > dates.length) return out;
    out.push({ level, constellation: c, date: dates[cum - 1] });
    level++;
  }
}
