// Dateien und Weitergabe: Download, Teilen, Drucken, Einlesen. Alles lokal.
import { $ } from './dom.js';

export const canShare = () => typeof navigator.share === 'function';

export function downloadText(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Teilt Text über das Systemmenü; liefert true, wenn geteilt oder bewusst abgebrochen. */
export async function shareText(title, text) {
  if (!canShare()) return false;
  try { await navigator.share({ title, text }); return true; } catch (e) { return e?.name === 'AbortError'; }
}

/** Teilt eine Datei, sonst Download. Rückgabe: 'shared' | 'cancelled' | 'downloaded'. */
export async function shareFile(name, text, type, title) {
  try {
    const f = new File([text], name, { type });
    if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], title }); return 'shared'; }
  } catch (e) { if (e?.name === 'AbortError') return 'cancelled'; }
  downloadText(name, text, type);
  return 'downloaded';
}

export function printText(text) { $('print-root').textContent = text; window.print(); }

/** Dateinamen ohne Sonderzeichen. */
export const safeName = (s) => String(s).normalize('NFKD').replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'datei';
