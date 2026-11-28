// Ansicht Mehr: Absender, Sicherung, Aufräumen, Über die App.
import { $, toast } from './dom.js';
import { S, save } from './state.js';
import { storage } from './storage.js';
import { exportData, importData } from './cases.js';
import { downloadText } from './files.js';
import { T } from './strings.js';
import { bus } from './bus.js';
import { confirmBox } from './confirm.js';
import { todayISO } from './dates.js';
import { BUILD, VERSION } from './version.js';

export function initMore() {
  const fields = { 'p-name': 'name', 'p-addr': 'address', 'p-place': 'place' };
  for (const [id, key] of Object.entries(fields)) $(id).value = S.profile[key] ?? '';
  let t;
  for (const [id, key] of Object.entries(fields)) {
    $(id).addEventListener('input', () => {
      S.profile = { ...S.profile, [key]: $(id).value };
      clearTimeout(t);
      t = setTimeout(() => { if (!storage.setProfile(S.profile)) toast(T.saveFailed, 7000); bus.emit('profile-changed'); }, 300);
    });
  }
  bus.on('profile', () => { for (const [id, key] of Object.entries(fields)) $(id).value = S.profile[key] ?? ''; });

  $('export').addEventListener('click', () => {
    downloadText(`fristenpost-sicherung-${todayISO()}.json`, exportData(S.cases, S.profile), 'application/json');
    toast(T.exported);
  });
  $('import-btn').addEventListener('click', () => $('import-file').click());
  $('import-file').addEventListener('change', async () => {
    const file = $('import-file').files?.[0];
    $('import-file').value = '';
    if (!file) return;
    if (file.size > 5_000_000) { toast('Die Datei ist zu groß.'); return; }
    const r = importData(await file.text());
    if (!r.ok) { toast(r.error, 6000); return; }
    const have = new Set(S.cases.map((c) => c.id));
    const fresh = r.cases.filter((c) => !have.has(c.id));
    S.cases = [...S.cases, ...fresh];
    if (!S.profile.name && r.profile.name) { S.profile = r.profile; storage.setProfile(S.profile); for (const [id, key] of Object.entries(fields)) $(id).value = S.profile[key] ?? ''; }
    save(); bus.emit('cases-changed');
    toast(fresh.length ? T.imported(fresh.length, r.rejected) : T.importNone, 5000);
  });
  $('wipe').addEventListener('click', async () => {
    if (!(await confirmBox(T.confirmWipe, 'Alles löschen'))) return;
    storage.clearAll();
    S.cases = []; S.profile = { name: '', address: '', place: '' }; S.open = null;
    for (const id of Object.keys(fields)) $(id).value = '';
    bus.emit('cases-changed'); bus.emit('profile-changed');
    toast(T.wiped);
  });
  $('version').textContent = `${VERSION} (Build ${BUILD})`;
  $('help2').addEventListener('click', () => bus.emit('help'));
}
