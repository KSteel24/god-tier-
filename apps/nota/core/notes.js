// Notiz-Kern: reine Logik ohne DOM, ohne Speicher. Alles hier ist per `node --test` prüfbar.

/** @typedef {{id:string,title:string,body:string,pinned:boolean,created:number,updated:number,deleted:number|null}} Note */

const TAG_RE = /(^|\s)#([\p{L}\p{N}_-]{1,32})(?![\p{L}\p{N}_-])/gu;
const CHECK_RE = /^[ \t]*[-*][ \t]\[([ xX])\]/gm;
const DAY = 864e5;

export function newNote(id, now) {
  return { id, title: "", body: "", pinned: false, created: now, updated: now, deleted: null };
}

/** `#tag` am Anfang oder nach Leerraum; mindestens ein Buchstabe; klein; eindeutig. Anker in URLs zählen nicht. */
export function extractTags(text) {
  const out = [];
  for (const m of String(text ?? "").matchAll(TAG_RE)) {
    const t = m[2].toLowerCase();
    if (/\p{L}/u.test(t) && !out.includes(t)) out.push(t);
  }
  return out;
}

export function noteTags(note) {
  return extractTags(`${note.title ?? ""}\n${note.body ?? ""}`);
}

export function wordCount(text) {
  const t = String(text ?? "").trim();
  return t ? t.split(/\s+/).length : 0;
}

export function snippet(body, max) {
  const flat = String(body ?? "")
    .replace(/^[ \t]*[-*][ \t]\[[ xX]\][ \t]?/gm, "")
    .replace(/\s+/g, " ")
    .trim();
  return flat.length > max ? flat.slice(0, Math.max(0, max - 1)) + "…" : flat;
}

export function checklistProgress(body) {
  let done = 0;
  let total = 0;
  for (const m of String(body ?? "").matchAll(CHECK_RE)) {
    total++;
    if (m[1] !== " ") done++;
  }
  return { done, total };
}

export function displayTitle(note) {
  const t = String(note.title ?? "").trim();
  if (t) return t;
  const line = String(note.body ?? "").split("\n").map((l) => l.trim()).find(Boolean);
  return line ? line.slice(0, 60) : "OHNE TITEL";
}

const byNew = (a, b) => b.updated - a.updated || (a.id < b.id ? -1 : 1);

export function sortNotes(notes, mode) {
  const list = notes.slice();
  switch (mode) {
    case "alt":
      return list.sort((a, b) => a.updated - b.updated || (a.id < b.id ? -1 : 1));
    case "az":
      return list.sort((a, b) => displayTitle(a).localeCompare(displayTitle(b), "de", { sensitivity: "base" }) || byNew(a, b));
    case "fix":
      return list.filter((n) => n.pinned).sort(byNew);
    default:
      return list.sort(byNew);
  }
}

export function searchNotes(notes, query) {
  const terms = String(query ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return notes.slice();
  return notes.filter((n) => {
    const hay = `${n.title ?? ""}\n${n.body ?? ""}`.toLowerCase();
    const tags = noteTags(n);
    return terms.every((t) => (t.startsWith("#") ? tags.includes(t.slice(1)) : hay.includes(t)));
  });
}

const sameDay = (a, b) => {
  const x = new Date(a);
  const y = new Date(b);
  return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate();
};

export function groupByTag(notes, now) {
  const map = new Map();
  for (const n of notes) {
    for (const tag of noteTags(n)) {
      const g = map.get(tag) ?? { tag, count: 0, today: 0 };
      g.count++;
      if (sameDay(n.updated, now)) g.today++;
      map.set(tag, g);
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count || (a.tag < b.tag ? -1 : 1));
}

export function untagged(notes) {
  return notes.filter((n) => noteTags(n).length === 0);
}

const midnightUTC = (t) => {
  const d = new Date(t);
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
};

/** Relative Zeit in Großbuchstaben. Ungültige Zeit ergibt "—" (nie 1970). */
export function relDate(ts, now) {
  if (typeof ts !== "number" || !Number.isFinite(ts) || ts <= 0) return "—";
  const diff = now - ts;
  if (diff < 60e3) return "JETZT";
  if (diff < 3600e3) return `VOR ${Math.floor(diff / 60e3)} MIN`;
  if (diff < DAY) return `VOR ${Math.floor(diff / 3600e3)} STD`;
  const days = Math.round((midnightUTC(now) - midnightUTC(ts)) / DAY);
  if (days <= 1) return "GESTERN";
  if (days < 7) return `VOR ${days} TAGEN`;
  const d = new Date(ts);
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}`;
}
