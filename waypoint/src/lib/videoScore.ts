export interface LabelScore { id: string; share: number; peak: number; frames: number }

const SCALE = 100;
const MIN_SIM = 0.25;
const MIN_SHARE = 0.15;
const MIN_FRAMES = 2;

const norm = (v: number[]): number[] => {
  if (!v.length) throw new Error('Leerer Vektor.');
  const n = Math.sqrt(v.reduce((s, x) => s + x * x, 0)) || 1;
  return v.map((x) => x / n);
};
const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i]!, 0);

/**
 * Pro Bild entscheidet Softmax (Faktor 100) über die Cosinus-Ähnlichkeit zu den Etiketten.
 * Ein Etikett gilt im Bild als erkannt, wenn es vorn liegt und mindestens 0,25 Ähnlichkeit hat.
 */
export function scoreFrames(frames: number[][], labels: { id: string; vec: number[] }[]): LabelScore[] {
  if (!frames.length || !labels.length) return [];
  const L = labels.map((l) => ({ id: l.id, vec: norm(l.vec) }));
  const dim = L[0]!.vec.length;
  if (L.some((l) => l.vec.length !== dim)) throw new Error('Etiketten haben verschiedene Längen.');
  const out = new Map(L.map((l) => [l.id, { id: l.id, share: 0, peak: 0, frames: 0 }]));
  for (const f of frames) {
    const v = norm(f);
    if (v.length !== dim) throw new Error('Bild-Vektor hat falsche Länge.');
    const sims = L.map((l) => dot(v, l.vec));
    const max = Math.max(...sims);
    const exp = sims.map((s) => Math.exp((s - max) * SCALE));
    const sum = exp.reduce((a, b) => a + b, 0);
    const probs = exp.map((e) => e / sum);
    const best = sims.indexOf(max);
    const s = out.get(L[best]!.id)!;
    if (max >= MIN_SIM) { s.frames++; }
    s.peak = Math.max(s.peak, probs[best]!);
  }
  for (const s of out.values()) s.share = s.frames / frames.length;
  return [...out.values()].sort((a, b) => b.share - a.share || b.peak - a.peak);
}

export function pickSuggestions(scores: LabelScore[], max: number, _frameCount: number): LabelScore[] {
  return scores.filter((s) => s.share >= MIN_SHARE && s.frames >= MIN_FRAMES).sort((a, b) => b.share - a.share || b.peak - a.peak).slice(0, max);
}
