// Ansicht "Mehr": Sicherung, Archiv, Aufräumen, Über die App.
import { $, el, toast } from './dom.js';
import { S, commit, replace, setSetting, today } from './state.js';
import { ACCENTS } from './settings.js';
import { feedback } from './feedback.js';
import { storage } from './storage.js';
import { exportData, importData } from './habits.js';
import { downloadText } from './files.js';
import { T } from './strings.js';
import { bus } from './bus.js';
import { confirmBox } from './confirm.js';
import { BUILD, VERSION } from './version.js';

function renderArchive() {
  const list = S.habits.filter((h) => h.archived);
  $('archive-empty').hidden = list.length > 0;
  $('archive-list').replaceChildren(...list.map((h) => {
    const li = el('li', 'arow');
    li.append(el('span', 'aname', `${h.name} · ${h.done.length} ★`));
    const back = el('button', 'btn small', 'Aktivieren'); back.type = 'button';
    back.addEventListener('click', () => { replace({ ...h, archived: false }); toast(T.restored); });
    const del = el('button', 'btn small danger', 'Löschen'); del.type = 'button';
    del.setAttribute('aria-label', `Löschen: ${h.name}`);
    del.addEventListener('click', async () => { if (await confirmBox(T.confirmDelete(h.name))) { commit(S.habits.filter((x) => x.id !== h.id)); toast(T.deleted); } });
    li.append(back, del);
    return li;
  }));
}

function renderAccents() {
  $('acc-list').replaceChildren(...ACCENTS.map((a) => {
    const b = el('button', 'chip acc'); b.type = 'button'; b.dataset.a = a.id;
    b.setAttribute('aria-pressed', String(S.settings.accent === a.id));
    const sw = el('span', 'sw'); sw.dataset.a = a.id; sw.setAttribute('aria-hidden', 'true');
    b.append(sw, el('span', '', a.name));
    b.addEventListener('click', () => { setSetting({ accent: a.id }); renderAccents(); });
    return b;
  }));
}

export function initMore() {
  renderAccents();
  $('sound-on').checked = S.settings.sound;
  $('bg-on').checked = S.settings.bg;
  $('sound-on').addEventListener('change', () => { setSetting({ sound: $('sound-on').checked }); if (S.settings.sound) feedback('ignite', 1); });
  $('bg-on').addEventListener('change', () => setSetting({ bg: $('bg-on').checked }));
  $('export').addEventListener('click', () => {
    downloadText(`sternbild-sicherung-${today()}.json`, exportData(S.habits, today()), 'application/json');
    toast(T.exported);
  });
  $('import-btn').addEventListener('click', () => $('import-file').click());
  $('import-file').addEventListener('change', async () => {
    const file = $('import-file').files?.[0];
    $('import-file').value = '';
    if (!file) return;
    if (file.size > 5_000_000) { toast(T.fileTooBig); return; }
    const r = importData(await file.text(), today());
    if (!r.ok) { toast(r.error, 6000); return; }
    const have = new Set(S.habits.map((h) => h.id));
    const fresh = r.habits.filter((h) => !have.has(h.id));
    if (fresh.length) commit([...S.habits, ...fresh]);
    toast(fresh.length ? T.imported(fresh.length, r.rejected) : T.importNone, 5000);
  });
  $('wipe').addEventListener('click', async () => {
    if (!(await confirmBox(T.confirmWipe, 'Alles löschen'))) return;
    commit([]);
    storage.clearAll();   // danach bleibt wirklich nichts im Speicher
    toast(T.wiped);
  });
  $('version').textContent = `${VERSION} (Build ${BUILD})`;
  $('help2').addEventListener('click', () => bus.emit('help'));
  bus.on('habits-changed', renderArchive);
  renderArchive();
}
