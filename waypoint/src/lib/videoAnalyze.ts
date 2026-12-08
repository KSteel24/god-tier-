import ortGlue from '../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs?url';
import ortWasm from '../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm?url';
import { scoreFrames, type LabelScore } from './videoScore';

export const MAX_VIDEO_BYTES = 300 * 1024 * 1024;
export const MAX_VIDEO_SECONDS = 600;
export const MAX_FRAMES = 24;
const MODEL = 'mobileclip_s0';
const SIZE = 256;
const LOAD_TIMEOUT_MS = 20_000;
const SEEK_TIMEOUT_MS = 10_000;

export function checkVideoFile(f: { size: number; type: string }): string | null {
  if (f.size <= 0) return 'Die Datei ist leer.';
  if (!f.type.startsWith('video/')) return 'Bitte eine Video-Datei wählen.';
  if (f.size > MAX_VIDEO_BYTES) return 'Das Video ist größer als 300 MB.';
  return null;
}

/** Gleichmäßig verteilte Zeitpunkte, jeweils in der Mitte eines Abschnitts. Zu langes Video ergibt eine leere Liste. */
export function frameTimes(duration: number, max: number): number[] {
  if (!(duration > 0)) return [0];
  if (duration > MAX_VIDEO_SECONDS) return [];
  const n = Math.max(1, Math.min(max, Math.ceil(duration)));
  return Array.from({ length: n }, (_, i) => ((i + 0.5) * duration) / n);
}

const once = (el: HTMLVideoElement, ok: string, ms: number, fail: string) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(() => { cleanup(); reject(new Error(fail)); }, ms);
    const onOk = () => { cleanup(); resolve(); };
    const onErr = () => { cleanup(); reject(new Error(fail)); };
    const cleanup = () => { clearTimeout(t); el.removeEventListener(ok, onOk); el.removeEventListener('error', onErr); };
    el.addEventListener(ok, onOk);
    el.addEventListener('error', onErr);
  });

async function openVideo(url: string): Promise<HTMLVideoElement> {
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto';
  v.src = url;
  await once(v, 'loadedmetadata', LOAD_TIMEOUT_MS, 'Das Video lässt sich nicht lesen.');
  if (!Number.isFinite(v.duration)) {
    // Aufnahmen ohne Längenangabe: ans Ende springen, dann kennt der Browser die Dauer.
    v.currentTime = 1e6;
    await once(v, 'durationchange', SEEK_TIMEOUT_MS, 'Das Video lässt sich nicht lesen.').catch(() => undefined);
    v.currentTime = 0;
  }
  return v;
}

/** Lokale Analyse: Bilder aus dem Video, Bildmodell im Browser (CPU/Wasm), Rangliste gegen die vorgerechneten Etiketten. Nichts verlässt das Gerät. */
export async function analyzeVideo(file: File, opts: { onProgress(p: number): void; signal?: AbortSignal }): Promise<LabelScore[]> {
  const bad = checkVideoFile(file);
  if (bad) throw new Error(bad);
  const abort = () => { if (opts.signal?.aborted) throw new Error('Abgebrochen.'); };
  opts.onProgress(0);

  const labelsRes = await fetch('/models/labels.json');
  if (!labelsRes.ok) throw new Error('Das Modell ist auf diesem Gerät nicht installiert.');
  const { labels } = (await labelsRes.json()) as { labels: { id: string; vec: number[] }[] };

  const ort = await import('onnxruntime-web/wasm');
  ort.env.wasm.wasmPaths = { mjs: ortGlue, wasm: ortWasm };
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.proxy = false;
  let session: Awaited<ReturnType<typeof ort.InferenceSession.create>>;
  try {
    const m = await fetch(`/models/${MODEL}/onnx/vision_model_quantized.onnx`);
    if (!m.ok) throw new Error(`HTTP ${m.status}`);
    session = await ort.InferenceSession.create(new Uint8Array(await m.arrayBuffer()), { executionProviders: ['wasm'] });
  } catch (e) { console.error('Modell laden:', e); throw new Error('Das Modell ist auf diesem Gerät nicht installiert.'); }
  abort();
  opts.onProgress(0.1);

  const url = URL.createObjectURL(file);
  try {
    const video = await openVideo(url);
    const times = frameTimes(video.duration, MAX_FRAMES);
    if (!times.length) throw new Error('Das Video ist länger als 10 Minuten.');
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    const ctx = canvas.getContext('2d')!;
    const frames: number[][] = [];
    for (let i = 0; i < times.length; i++) {
      abort();
      video.currentTime = times[i]!;
      await once(video, 'seeked', SEEK_TIMEOUT_MS, 'Das Video lässt sich nicht lesen.');
      const side = Math.min(video.videoWidth, video.videoHeight) || 1;
      ctx.drawImage(video, (video.videoWidth - side) / 2, (video.videoHeight - side) / 2, side, side, 0, 0, SIZE, SIZE);
      const rgba = ctx.getImageData(0, 0, SIZE, SIZE).data;
      const px = new Float32Array(3 * SIZE * SIZE);
      for (let k = 0; k < SIZE * SIZE; k++) {
        px[k] = rgba[4 * k]! / 255;
        px[SIZE * SIZE + k] = rgba[4 * k + 1]! / 255;
        px[2 * SIZE * SIZE + k] = rgba[4 * k + 2]! / 255;
      }
      const out = await session.run({ [session.inputNames[0]!]: new ort.Tensor('float32', px, [1, 3, SIZE, SIZE]) });
      frames.push(Array.from(out[session.outputNames.includes('image_embeds') ? 'image_embeds' : session.outputNames[0]!]!.data as Float32Array));
      opts.onProgress(0.1 + (0.9 * (i + 1)) / times.length);
    }
    return scoreFrames(frames, labels);
  } finally { URL.revokeObjectURL(url); }
}

const OCR_MAX_WIDTH = 1280;

/** Bilder in Lesegröße für die Texterkennung (ganzes Bild, höchstens 1280 Pixel breit). */
export async function sampleFrames(file: File, max: number, signal?: AbortSignal): Promise<HTMLCanvasElement[]> {
  const bad = checkVideoFile(file);
  if (bad) throw new Error(bad);
  const url = URL.createObjectURL(file);
  try {
    const video = await openVideo(url);
    const times = frameTimes(video.duration, max);
    const out: HTMLCanvasElement[] = [];
    for (const t of times) {
      if (signal?.aborted) throw new Error('Abgebrochen.');
      video.currentTime = t;
      await once(video, 'seeked', SEEK_TIMEOUT_MS, 'Das Video lässt sich nicht lesen.');
      const w = video.videoWidth, h = video.videoHeight;
      if (!w || !h) continue;
      const k = Math.min(1, OCR_MAX_WIDTH / w);
      const c = document.createElement('canvas');
      c.width = Math.round(w * k); c.height = Math.round(h * k);
      c.getContext('2d')!.drawImage(video, 0, 0, c.width, c.height);
      out.push(c);
    }
    return out;
  } finally { URL.revokeObjectURL(url); }
}
