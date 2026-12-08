// Text im Bild: Zeilen mehrerer Bilder zusammenführen (Dubletten und Rauschen raus).
export function mergeOcrText(parts: string[]): string {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of parts)
    for (const raw of part.split(/\r?\n/)) {
      const line = raw.trim().replace(/\s+/g, ' ');
      if (line.length < 3) continue;
      const key = line.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(line);
    }
  return out.join('\n');
}

/** Höchstzahl der Bilder, die erkannt werden (Zeit auf dem iPhone). */
export const MAX_OCR_FRAMES = 12;

/** Erkennt Text auf Bildern. Worker, Kern und Sprachdaten kommen von der eigenen Adresse (public/ocr/). */
export async function ocrCanvases(canvases: HTMLCanvasElement[], onProgress?: (p: number) => void): Promise<string> {
  const list = canvases.slice(0, MAX_OCR_FRAMES);
  if (!list.length) return '';
  const { createWorker } = await import('tesseract.js');
  const own = (p: string): string => new URL(p, document.baseURI).href;
  const worker = await createWorker(['eng', 'deu'], 1, {
    workerPath: own('ocr/worker.min.js'),
    corePath: own('ocr/core'),
    langPath: own('ocr/lang'),
    cacheMethod: 'none',
  });
  try {
    const texts: string[] = [];
    for (const c of list) {
      const r = await worker.recognize(c);
      texts.push(r.data.text ?? '');
      onProgress?.(texts.length / list.length);
    }
    return mergeOcrText(texts);
  } finally {
    await worker.terminate();
  }
}
