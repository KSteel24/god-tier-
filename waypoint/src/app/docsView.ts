import type { DocMeta, VaultResult } from '../lib/documents';
import { T } from './texts';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

export const reasonText = (r: Extract<VaultResult, { ok: false }>['reason']): string => T.docs.reasons[r];

export function docsHtml(docs: DocMeta[], msg = ''): string {
  const rows = docs.length
    ? docs.map((d) => `<li class="doc" data-doc="${d.id}"><span class="name">${esc(d.name)}</span><span class="tag">${d.kind === 'note' ? 'Notiz' : formatSize(d.size)}</span>
        <button data-act="doc-open" data-doc="${d.id}">${T.docs.open}</button><button data-act="doc-del" data-doc="${d.id}" aria-label="${T.docs.remove}">×</button></li>`).join('')
    : `<li class="sub">${T.docs.empty}</li>`;
  return `<section id="docs"><h2>${T.docs.title}</h2><ul>${rows}</ul>
    <label class="filebtn">${T.docs.addFile}<input id="docfile" type="file" accept="application/pdf,image/*,.pdf,.heic,.heif" hidden></label>
    <form id="docnote"><input name="title" maxlength="120" placeholder="${T.docs.noteTitle}" aria-label="${T.docs.noteTitle}"><textarea name="text" rows="3" maxlength="20000" placeholder="${T.docs.noteText}" aria-label="${T.docs.noteText}"></textarea><button type="submit">${T.docs.addNote}</button></form>
    <p class="sub" id="docmsg" role="status">${esc(msg)}</p></section>`;
}
