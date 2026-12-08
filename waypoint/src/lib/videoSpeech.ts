// Sprache im Video: Ton auf Mono 16 kHz bringen und lokal mit Whisper tiny in Text umwandeln.
export const SPEECH_RATE = 16000;

/** Mischt Kanäle zu Mono, rechnet auf 16 kHz (Mittelwert je Fenster) und kürzt auf `maxSeconds`. */
export function toMono16k(channels: Float32Array[], rate: number, maxSeconds: number): Float32Array {
  const len = channels[0]?.length ?? 0;
  if (!len || rate <= 0) return new Float32Array(0);
  const outLen = Math.min(Math.floor((len / rate) * SPEECH_RATE), Math.floor(maxSeconds * SPEECH_RATE));
  const out = new Float32Array(outLen);
  const step = rate / SPEECH_RATE;
  for (let i = 0; i < outLen; i++) {
    const a = Math.floor(i * step);
    const b = Math.max(a + 1, Math.min(len, Math.floor((i + 1) * step)));
    let sum = 0;
    for (let k = a; k < b; k++) for (const ch of channels) sum += ch[k] ?? 0;
    out[i] = sum / ((b - a) * channels.length);
  }
  return out;
}

export const MAX_SPEECH_SECONDS = 180;
export const MAX_SPEECH_FILE_BYTES = 150 * 1024 * 1024;
const SILENCE_RMS = 0.002;
export type SpeechResult = { text: string; note?: string };

const rms = (a: Float32Array): number => {
  if (!a.length) return 0;
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i]! * a[i]!;
  return Math.sqrt(s / a.length);
};

/** Tonspur des Videos als Mono 16 kHz. Leeres Feld, wenn keine Tonspur lesbar ist. */
async function decodeAudio(file: File): Promise<Float32Array> {
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx();
  try {
    const buf = await ctx.decodeAudioData(await file.arrayBuffer());
    const ch = Array.from({ length: buf.numberOfChannels }, (_, i) => buf.getChannelData(i));
    return toMono16k(ch, buf.sampleRate, MAX_SPEECH_SECONDS);
  } catch {
    return new Float32Array(0);
  } finally {
    void ctx.close();
  }
}

/** Sprache im Video lokal in Text umwandeln (Whisper tiny, Modell von der eigenen Adresse). */
export async function transcribe(file: File, onProgress?: (p: number) => void): Promise<SpeechResult> {
  if (file.size > MAX_SPEECH_FILE_BYTES) return { text: '', note: 'Datei zu groß für die Spracherkennung (über 150 MB).' };
  const audio = await decodeAudio(file);
  if (!audio.length) return { text: '', note: 'Keine Tonspur lesbar.' };
  if (rms(audio) < SILENCE_RMS) return { text: '', note: 'Kein Ton hörbar.' };
  onProgress?.(0.1);

  // Gleiche Wasm-Dateien wie die Bildanalyse, bevor transformers sie sonst aus dem Netz holen will.
  const ort = await import('onnxruntime-web/wasm');
  const [{ default: ortGlue }, { default: ortWasm }] = await Promise.all([
    import('../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs?url'),
    import('../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm?url'),
  ]);
  ort.env.wasm.wasmPaths = { mjs: ortGlue, wasm: ortWasm };
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.proxy = false;

  const { env, pipeline } = await import('@huggingface/transformers');
  const { fetchChunked } = await import('./chunked');
  env.allowRemoteModels = false;
  env.allowLocalModels = true;
  // Pfad statt URL: sonst hält transformers die Dateien nicht für lokal und überspringt Prozessor und Tokenizer.
  env.localModelPath = new URL('models/', document.baseURI).pathname;
  env.useBrowserCache = false;
  const plainFetch = env.fetch;
  env.fetch = async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (/\.onnx$/.test(url)) {
      try { return new Response(await fetchChunked(url) as BodyInit); } catch { return new Response('', { status: 404 }); }
    }
    return plainFetch(input as string, init);
  };
  const asr = await pipeline('automatic-speech-recognition', 'whisper_tiny', { dtype: 'q8', device: 'wasm' });
  onProgress?.(0.4);
  try {
    const out = await asr(audio, { chunk_length_s: 30, stride_length_s: 5, task: 'transcribe' });
    onProgress?.(1);
    const text = (Array.isArray(out) ? out.map((o) => o.text).join(' ') : out.text).trim();
    return text ? { text } : { text: '', note: 'Keine Sprache erkannt.' };
  } finally {
    await asr.dispose();
  }
}
