import { FACTORS } from './checkin.js';

const DAY_MS = 86400000;
const MIN_VALUES = 3;
const MIN_EFFECT = 0.5;
const MIN_CHECKINS = 7;

const toMs = (day) => Date.parse(`${day}T00:00:00Z`);
const offset = (day, today) => Math.round((toMs(today) - toMs(day)) / DAY_MS);
const avg = (values) => values.reduce((sum, v) => sum + v, 0) / values.length;

function windowValues(checkins, key, today, from, to) {
  return checkins
    .filter((c) => c[key] !== undefined && offset(c.day, today) >= from && offset(c.day, today) <= to)
    .map((c) => c[key]);
}

function trendOf(checkins, key, today) {
  const recent = windowValues(checkins, key, today, 0, 6);
  const before = windowValues(checkins, key, today, 7, 13);
  const avgRecent = recent.length >= MIN_VALUES ? avg(recent) : null;
  const avgBefore = before.length >= MIN_VALUES ? avg(before) : null;
  return { avg: avgRecent, delta: avgRecent !== null && avgBefore !== null ? avgRecent - avgBefore : null };
}

function leversOf(checkins) {
  const byDay = new Map(checkins.map((c) => [c.day, c]));
  const pairs = [];
  for (const c of checkins) {
    if (!Array.isArray(c.factors)) continue;
    const next = byDay.get(new Date(toMs(c.day) + DAY_MS).toISOString().slice(0, 10));
    if (next && next.sleep !== undefined) pairs.push({ factors: c.factors, sleep: next.sleep });
  }
  const levers = [];
  for (const { id, label } of FACTORS) {
    const withF = pairs.filter((p) => p.factors.includes(id)).map((p) => p.sleep);
    const withoutF = pairs.filter((p) => !p.factors.includes(id)).map((p) => p.sleep);
    if (withF.length < MIN_VALUES || withoutF.length < MIN_VALUES) continue;
    const delta = avg(withF) - avg(withoutF);
    if (Math.abs(delta) < MIN_EFFECT) continue;
    levers.push({ factor: id, label, withAvg: avg(withF), withoutAvg: avg(withoutF), delta, nWith: withF.length, nWithout: withoutF.length });
  }
  return levers.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
}

export function analyze(checkins, today) {
  const upToToday = checkins.filter((c) => offset(c.day, today) >= 0);
  const sleep = trendOf(upToToday, 'sleep', today);
  const stress = trendOf(upToToday, 'stress', today);
  return {
    count: upToToday.length,
    trend: { sleepAvg: sleep.avg, stressAvg: stress.avg, sleepDelta: sleep.delta, stressDelta: stress.delta },
    levers: leversOf(upToToday),
  };
}

export function hints(a) {
  if (a.count < MIN_CHECKINS) {
    return [`Noch zu wenig Daten: ${a.count} von ${MIN_CHECKINS} Check-ins. Erfasse ein paar Tage, dann zeigt sich ein Muster.`];
  }
  if (a.levers.length === 0) return ['Noch kein klarer Hebel erkennbar. Check-ins weiter erfassen.'];
  return a.levers.map((l) => {
    const worse = l.delta < 0;
    return (
      `Nach "${l.label}" schläfst du im Schnitt ${Math.abs(l.delta).toFixed(1)} Punkte ${worse ? 'schlechter' : 'besser'} ` +
      `(${l.nWith} gegen ${l.nWithout} Nächte). Teste 7 Tage lang ${worse ? 'ohne' : 'mit'} diesen Faktor. ` +
      'Das ist eine Korrelation, kein Beweis.'
    );
  });
}
