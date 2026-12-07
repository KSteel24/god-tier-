// Update-Hinweis für den Cache-zuerst-Service-Worker: /version.json (nie gecacht) gegen die eingebaute Build-Kennung prüfen.
export type VersionState = 'same' | 'update' | 'unknown';

export async function checkVersion(fetchFn: typeof fetch, current: string): Promise<VersionState> {
  if (current === 'dev') return 'unknown';
  try {
    const r = await fetchFn('/version.json', { cache: 'no-store', credentials: 'omit' });
    if (!r.ok) return 'unknown';
    const j = (await r.json()) as { id?: unknown } | null;
    if (!j || typeof j.id !== 'string' || !j.id) return 'unknown';
    return j.id === current ? 'same' : 'update';
  } catch { return 'unknown'; }
}

export interface UpdaterOptions {
  current: string;
  onUpdate: () => void;
  fetchFn?: typeof fetch;
  doc?: { readonly visibilityState: string; addEventListener(type: 'visibilitychange', listener: () => void): void };
  intervalMs?: number;
}

/** Prüft beim Start, beim Zurückkehren in den Vordergrund und in Abständen. Meldet höchstens einmal. */
export function initUpdater(o: UpdaterOptions): void {
  const doc = o.doc ?? document;
  const fetchFn = o.fetchFn ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  let notified = false;
  const run = async () => {
    if (notified) return;
    if ((await checkVersion(fetchFn, o.current)) === 'update') { notified = true; o.onUpdate(); }
  };
  void run();
  doc.addEventListener('visibilitychange', () => { if (doc.visibilityState === 'visible') void run(); });
  const every = o.intervalMs ?? 30 * 60_000;
  if (every > 0) setInterval(() => { if (doc.visibilityState === 'visible') void run(); }, every);
}

/** Der Worker holt die neue Startseite samt Dateien in den Cache, erst dann wird neu geladen. Ohne Antwort nach der Frist trotzdem. */
export async function applyUpdate(container: ServiceWorkerContainer, reload: () => void, timeoutMs = 8000): Promise<void> {
  const sw = container.controller;
  if (!sw) { reload(); return; }
  await new Promise<void>((resolve) => {
    const ch = new MessageChannel();
    const done = () => { clearTimeout(timer); ch.port1.close(); resolve(); };
    const timer = setTimeout(done, timeoutMs);
    ch.port1.onmessage = done;
    sw.postMessage({ type: 'REFRESH_SHELL' }, [ch.port2]);
  });
  reload();
}
