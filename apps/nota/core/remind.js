// Erinnerungs-Kern: lokale Zeit, Fälligkeit und der Kurzbefehl-Link für Apple Erinnerungen. Reine Logik, ohne DOM.

export const DEFAULT_NAME = "Nota Erinnerung";
const NAME_MAX = 60;
const TITLE_MAX = 200;
const BODY_MAX = 1500;
const p2 = (n) => String(n).padStart(2, "0");
const ok = (t) => typeof t === "number" && Number.isFinite(t) && t > 0;

/** Zeitstempel als Wert für <input type="datetime-local"> in lokaler Zeit; ungültig ergibt "". */
export function toInput(ts) {
  if (!ok(ts)) return "";
  const d = new Date(ts);
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
}

/** Gegenstück zu toInput; unmögliche Daten und Jahre außerhalb 2000 bis 2100 ergeben null. */
export function fromInput(text) {
  const m = typeof text === "string" ? /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(text) : null;
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  if (y < 2000 || y > 2100) return null;
  const t = new Date(y, mo - 1, d, h, mi);
  const same = t.getFullYear() === y && t.getMonth() === mo - 1 && t.getDate() === d && t.getHours() === h && t.getMinutes() === mi;
  return same ? t.getTime() : null;
}

/** Schnellwahl: in einer Stunde (auf die Minute), heute 18:00 (nur wenn noch kommend), morgen 09:00. */
export function presets(now) {
  const n = new Date(now);
  const list = [{ label: "IN 1 STD", ts: Math.floor((now + 3600e3) / 60e3) * 60e3 }];
  const abend = new Date(n.getFullYear(), n.getMonth(), n.getDate(), 18, 0).getTime();
  if (abend > now + 60e3) list.push({ label: "HEUTE 18:00", ts: abend });
  list.push({ label: "MORGEN 09:00", ts: new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 9, 0).getTime() });
  return list;
}

export const isDue = (note, now) => ok(note?.remind) && note.remind <= now && note.deleted == null;

/** Fällige Notizen, älteste Erinnerung zuerst. */
export const dueNotes = (notes, now) =>
  notes.filter((n) => isDue(n, now)).sort((a, b) => a.remind - b.remind || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

const dayStart = (t) => new Date(new Date(t).getFullYear(), new Date(t).getMonth(), new Date(t).getDate()).getTime();

/** Kurze Zeitangabe in Großbuchstaben; Tage zählen nach Kalender, nicht nach 24 Stunden. */
export function fmtRemind(ts, now) {
  if (!ok(ts)) return "—";
  const d = new Date(ts);
  const hm = `${p2(d.getHours())}:${p2(d.getMinutes())}`;
  const diff = Math.round((dayStart(ts) - dayStart(now)) / 864e5);
  if (diff === 0) return `HEUTE ${hm}`;
  if (diff === 1) return `MORGEN ${hm}`;
  if (diff === -1) return `GESTERN ${hm}`;
  const date = `${p2(d.getDate())}.${p2(d.getMonth() + 1)}.`;
  return `${date}${d.getFullYear() === new Date(now).getFullYear() ? "" : d.getFullYear()} ${hm}`;
}

/** Link, der den Kurzbefehl `name` mit JSON-Text startet (titel, notiz, faellig, iso). Jeder Wert wird kodiert. */
export function shortcutUrl(name, note) {
  const nm = String(name ?? "").trim().slice(0, NAME_MAX) || DEFAULT_NAME;
  const body = String(note?.body ?? "");
  const firstLine = body.split("\n").map((l) => l.trim()).find(Boolean) ?? "";
  const titel = (String(note?.title ?? "").trim() || firstLine || "Notiz").slice(0, TITLE_MAX);
  const input = toInput(note?.remind);
  const d = ok(note?.remind) ? new Date(note.remind) : null;
  const payload = {
    titel,
    notiz: body.slice(0, BODY_MAX),
    faellig: d ? `${p2(d.getDate())}.${p2(d.getMonth() + 1)}.${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}` : "",
    iso: input ? `${input}:00` : "",
  };
  return `shortcuts://run-shortcut?name=${encodeURIComponent(nm)}&input=text&text=${encodeURIComponent(JSON.stringify(payload))}`;
}
