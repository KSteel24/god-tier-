// Zwischenablage. Schreiben immer sofort in der Nutzergeste, Animationen kommen danach.
import { toast } from './dom.js';
import { T } from './strings.js';

/** Schreibt Text; liefert true bei Erfolg. Wirft nie. */
export const writeNow = (text) => navigator.clipboard.writeText(text).then(() => true, () => false);

/** Markiert den Inhalt eines Knotens, damit der Nutzer von Hand kopieren kann (Ersatzweg). */
export function selectNode(node) {
  const r = document.createRange();
  r.selectNodeContents(node);
  const s = getSelection();
  s.removeAllRanges();
  s.addRange(r);
}

/** Kopieren mit Ersatzweg: bei Misserfolg wird der Knoten markiert. */
export async function copyText(text, node) {
  const ok = await writeNow(text);
  if (!ok) selectNode(node);
  return ok;
}

/** Überschreibt die Zwischenablage, damit keine echten Daten dort liegen bleiben (bestmöglich, ohne Fehler). */
export function scrub() { navigator.clipboard.writeText(' ').catch(() => {}); }

/** Fügt die Zwischenablage in ein Textfeld ein. Auf iOS fragt das System nach, dann gibt es einen erklärenden Hinweis. */
export async function pasteInto(ta) {
  try {
    ta.value = await navigator.clipboard.readText();
    ta.dispatchEvent(new Event('input'));
    return true;
  } catch {
    toast(T.pasteBlocked, 7000);
    return false;
  }
}
