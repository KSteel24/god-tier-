// Zwischenablage mit Ersatzweg: bei Misserfolg wird der Text markiert, damit man von Hand kopieren kann.

export const canShareNow = () => typeof navigator.share === 'function';

/** Schreibt Text; liefert true bei Erfolg. Wirft nie. */
export const writeNow = (text) => navigator.clipboard.writeText(text).then(() => true, () => false);

export function selectNode(node) {
  const r = document.createRange();
  r.selectNodeContents(node);
  const s = getSelection();
  s.removeAllRanges();
  s.addRange(r);
}

export async function copyText(text, node) {
  const ok = await writeNow(text);
  if (!ok) selectNode(node);
  return ok;
}
