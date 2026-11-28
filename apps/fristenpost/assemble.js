// Setzt aus Eingaben, Vorgang und Profil die Daten für den Brief zusammen. Rein, ohne DOM.
import { addDays, dueDate, nextWorkday } from './dates.js';
import { due as caseDue } from './cases.js';
import { render, typeById } from './letters.js';

const ESC = new Set(['erinnerung', 'beschwerde']);
export const isEscalation = (typeId) => ESC.has(typeId);

/**
 * @param {string} typeId
 * @param {{rname:string,raddr:string,ref:string,detail:string,via:string,sname:string,saddr:string,place:string,date:string}} f Formularwerte
 * @param {object|null} parent der ursprüngliche Vorgang (nur bei Erinnerung und Beschwerde)
 * @param {object|null} own der gespeicherte Vorgang selbst (liefert die echte Frist, wenn er schon versendet ist)
 */
export function buildData(typeId, f, parent = null, own = null) {
  const d = {
    sender: { name: f.sname, address: f.saddr }, recipient: { name: f.rname, address: f.raddr },
    ref: f.ref, detail: f.detail, date: f.date, place: f.place, sentVia: f.via,
  };
  if (isEscalation(typeId)) {
    if (parent) {
      const t = typeById(parent.type);
      Object.assign(d, {
        sentDate: parent.sentDate ?? undefined, due: caseDue(parent) ?? undefined, origBasis: t?.basis, origTitle: t?.title,
        reminded: parent.reminded === true, subjectName: parent.recipient.name, subjectAddress: parent.recipient.address,
      });
      if (!f.ref) d.ref = parent.ref;
    }
    if (typeId === 'erinnerung') d.remindUntil = nextWorkday(addDays(f.date, 14));
  } else {
    d.due = own?.sentDate ? caseDue(own) : dueDate(f.date).due;
  }
  return d;
}

/** Brief zu einem gespeicherten Vorgang, mit dem aktuellen Profil als Absender. */
export function letterForCase(c, cases, profile) {
  const parent = c.parentId ? cases.find((x) => x.id === c.parentId) ?? null : null;
  const f = {
    rname: c.recipient.name, raddr: c.recipient.address, ref: c.ref, detail: c.detail, via: c.sentVia,
    sname: profile.name ?? '', saddr: profile.address ?? '', place: profile.place ?? '', date: c.letterDate,
  };
  return render(c.type, buildData(c.type, f, parent, c));
}
