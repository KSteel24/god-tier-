// Dialog zum Anlegen und Ändern einer Gewohnheit.
import { $, closeDialog, el, openDialog, toast } from './dom.js';
import { S, commit, find, newId, replace, today } from './state.js';
import { bus } from './bus.js';
import { T } from './strings.js';
import { ALL_DAYS, LIMITS, WEEKEND, WORK_DAYS, newHabit } from './habits.js';
import { WEEKDAY_SHORT } from './dates.js';

let editing = null;   // id oder null (neu)
const ORDER = [1, 2, 3, 4, 5, 6, 0];   // Montag zuerst

const chips = () => [...$('e-days').querySelectorAll('button')];
const selected = () => chips().filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => Number(b.dataset.day));
function setDays(days) { for (const b of chips()) b.setAttribute('aria-pressed', String(days.includes(Number(b.dataset.day)))); }
function syncRemind() { $('e-remind').disabled = !$('e-remind-on').checked; }

export function openEdit(id, presetName = '') {
  editing = id;
  const h = id ? find(id) : null;
  $('edit-title').textContent = h ? 'Gewohnheit bearbeiten' : 'Neues Sternbild';
  $('e-name').value = h?.name ?? presetName;
  $('e-why').value = h?.why ?? '';
  setDays(h?.days ?? ALL_DAYS);
  $('e-remind-on').checked = !!h?.remind;
  $('e-remind').value = h?.remind ?? '08:00';
  syncRemind();
  $('e-error').hidden = true;
  openDialog($('dlg-edit'));
  $('e-name').focus();
}

function save() {
  const name = $('e-name').value.trim(), days = selected();
  if (!name) { $('e-error').textContent = T.nameMissing; $('e-error').hidden = false; $('e-name').focus(); return; }
  if (!days.length) { $('e-error').textContent = 'Wähle mindestens einen Wochentag.'; $('e-error').hidden = false; return; }
  const remind = $('e-remind-on').checked && /^\d{2}:\d{2}$/.test($('e-remind').value) ? $('e-remind').value : null;
  const why = $('e-why').value;
  if (editing) {
    const h = find(editing);
    if (h) { const n = newHabit({ ...h, name, why, days, remind, created: h.created }); replace({ ...h, name: n.name, why: n.why, days: n.days, remind }); }
    toast(T.saved);
  } else {
    if (S.habits.length >= LIMITS.habits) { toast('Mehr als 60 Gewohnheiten sind nicht möglich.'); return; }
    const h = newHabit({ id: newId(), name, why, days, remind, created: today(), seed: S.habits.length });
    commit([...S.habits, h]);
    toast(T.created);
  }
  closeDialog($('dlg-edit'));
}

export function initEdit() {
  $('e-days').replaceChildren(...ORDER.map((d) => {
    const b = el('button', 'chip day', WEEKDAY_SHORT[d]);
    b.type = 'button'; b.dataset.day = String(d); b.setAttribute('aria-pressed', 'true');
    b.addEventListener('click', () => b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')));
    return b;
  }));
  $('e-preset-all').addEventListener('click', () => setDays(ALL_DAYS));
  $('e-preset-work').addEventListener('click', () => setDays(WORK_DAYS));
  $('e-preset-we').addEventListener('click', () => setDays(WEEKEND));
  $('e-remind-on').addEventListener('change', syncRemind);
  $('e-save').addEventListener('click', save);
  $('e-cancel').addEventListener('click', () => closeDialog($('dlg-edit')));
  $('e-name').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } });
  bus.on('edit', openEdit);
}
