// Ansicht Zurückholen: Platzhalter der KI-Antwort werden wieder zu den echten Angaben.
import { restore } from './core.js';
import { $, el, setLabel, toast } from './dom.js';
import { S } from './state.js';
import { T } from './strings.js';
import { reduced, noise, scramble, showStamp, hideStamp } from './motion.js';
import { copyText, pasteInto } from './clip.js';
import { bus } from './bus.js';
import { destroy } from './vanish.js';

export function renderVaultInfo() {
  const n = Object.keys(S.vault.byPh).length;
  $('vaultinfo').textContent = n === 0 ? T.vaultEmpty : T.vaultCount(n);
}

export function setRMode(m) {
  const was = S.rMode;
  S.rMode = m;
  $('ai').hidden = $('ai-label').hidden = m !== 'before';
  $('rpaper').hidden = m === 'before';
  $('r-edit').hidden = m === 'before';
  $('r-destroy').hidden = m === 'before';
  if (m === 'before') hideStamp('rstamp');
  $('paste-ai').classList.toggle('primary', m === 'before' && !$('ai').value.trim());
  renderRestore(m === 'after' && was === 'before');
}

export function renderRestore(animate = false) {
  const text = $('ai').value;
  const r = restore(text, S.vault);
  const total = [...text.matchAll(/<[A-Z]+_\d+>/g)].length;
  if (S.rMode === 'after') {
    const frag = document.createDocumentFragment();
    const decode = [];
    const play = animate && !reduced();
    for (const part of text.split(/(<[A-Z]+_\d+>)/)) {
      if (!part) continue;
      if (!/^<[A-Z]+_\d+>$/.test(part)) { frag.append(part); continue; }
      if (Object.hasOwn(S.vault.byPh, part)) {
        const value = S.vault.byPh[part];
        const v = el('span', 'val', play && decode.length < 12 ? noise(value) : value);
        if (play && decode.length < 12) decode.push([v, value]);
        frag.append(v);
      } else frag.append(el('span', 'chip unknown', part));
    }
    $('rdoc').replaceChildren(frag);
    decode.forEach(([node, value], i) => scramble(node, value, 520, i * 110, true));   // entschlüsselt sich Buchstabe für Buchstabe
    if (animate) showStamp('rstamp', T.stampDecoded, T.places(r.restored));
  }
  $('rdoc').dataset.text = S.rMode === 'after' ? r.text : '';
  $('restore-summary').textContent = !text.trim() ? T.restoreEmpty
    : S.rMode === 'after' ? T.restored(r.restored, r.unknown)
    : total === 0 ? T.restoreNone
    : T.restoreFound(total - r.unknown.length, r.unknown);
  setLabel($('do-restore'), S.rMode === 'before' ? 'Originaldaten einsetzen' : 'Ergebnis kopieren');
}

export function initRestore() {
  $('paste-ai').addEventListener('click', async () => {
    if (await pasteInto($('ai'))) { if ($('ai').value.trim()) setRMode('after'); else renderRestore(); } else { setRMode('before'); $('ai').focus(); }
  });
  $('ai').addEventListener('input', () => { renderRestore(); $('paste-ai').classList.toggle('primary', !$('ai').value.trim()); });
  $('r-destroy').addEventListener('click', () => destroy(T.destroyed));
  $('r-edit').addEventListener('click', () => { setRMode('before'); $('ai').focus(); });
  $('do-restore').addEventListener('click', async () => {
    if (S.rMode === 'before') { if ($('ai').value.trim()) setRMode('after'); else renderRestore(); return; }
    const ok = await copyText($('rdoc').dataset.text || '', $('rdoc'));
    if (ok) S.clipDirty = true;
    toast(ok ? T.copiedPlain : T.copyFailed, ok ? 3500 : 7000);
  });
  bus.on('reset', () => setRMode('before'));
}
