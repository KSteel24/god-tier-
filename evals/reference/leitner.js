const DAY = 86400000; const INTERVAL = { 1: 1, 2: 2, 3: 4, 4: 8, 5: 16 };
function schedule(card, correct, now) {
  const c = { box: 1, reps: 0, lapses: 0, ...card };
  if (!Number.isInteger(c.box) || c.box < 1 || c.box > 5) throw new RangeError("box muss 1..5 sein");
  const box = correct ? Math.min(5, c.box + 1) : 1;
  return { ...c, box, due: now + INTERVAL[box] * DAY, reps: c.reps + 1, lapses: c.lapses + (correct ? 0 : 1) };
}
function dueCards(cards, now) { return cards.filter((c) => c.due <= now).sort((a, b) => a.due - b.due || a.box - b.box); }
module.exports = { schedule, dueCards };
