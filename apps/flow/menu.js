// Kleines Menü unten: Namen der Gewohnheiten, Klang, Sicherung, Aufräumen.
import { $, closeDialog, openDialog, toast } from './dom.js';
import { NAME_MAX, defaults, exportData, importData } from './store.js';
import { downloadText } from './files.js';

export function initMenu(app) {
  const dlg = $('sheet');
  const names = [0, 1, 2].map((i) => $(`name${i}`));
  const fill = () => { names.forEach((n, i) => { n.value = app.state.habits[i].name; n.maxLength = NAME_MAX; }); $('snd').checked = app.state.sound; };
  $('menu').addEventListener('click', () => { fill(); openDialog(dlg); $('sheet-close').focus(); });   // nicht ins Textfeld: sonst springt auf dem iPhone die Tastatur auf
  $('sheet-close').addEventListener('click', () => closeDialog(dlg));
  dlg.addEventListener('click', (e) => { if (e.target === dlg) closeDialog(dlg); });
  names.forEach((n, i) => n.addEventListener('input', () => { app.rename(i, n.value); }));
  names.forEach((n, i) => n.addEventListener('blur', () => { if (!n.value.trim()) { n.value = app.state.habits[i].name; } }));
  $('snd').addEventListener('change', () => app.setSound($('snd').checked));
  $('export').addEventListener('click', () => { downloadText(`flow-sicherung-${app.today()}.json`, exportData(app.state, app.today()), 'application/json'); toast('Sicherung erstellt.'); });
  $('import-btn').addEventListener('click', () => $('import-file').click());
  $('import-file').addEventListener('change', async () => {
    const f = $('import-file').files?.[0]; $('import-file').value = '';
    if (!f) return;
    if (f.size > 2_000_000) { toast('Die Datei ist zu groß.'); return; }
    const r = importData(await f.text());
    if (!r.ok) { toast(r.error, 6000); return; }
    app.replaceAll(r.state); fill(); toast('Wiederhergestellt.');
  });
  $('wipe').addEventListener('click', () => {
    $('wipe').hidden = true; $('wipe-ask').hidden = false;
  });
  $('wipe-no').addEventListener('click', () => { $('wipe').hidden = false; $('wipe-ask').hidden = true; });
  $('wipe-yes').addEventListener('click', () => { app.replaceAll(defaults(), true); fill(); $('wipe').hidden = false; $('wipe-ask').hidden = true; toast('Alles gelöscht.'); });
  dlg.addEventListener('close', () => { $('wipe').hidden = false; $('wipe-ask').hidden = true; });
}
