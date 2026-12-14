// Ablage-Kern: jede Notiz liegt in genau einem Fach; Listen gliedern sich nach Zeit. Reine Logik, ohne DOM.
import { noteTags } from "./notes.js";

const DAY = 864e5;
export const FACH_MAX = 24;

const KEYWORDS = [
  ["kochen", ["kochen", "rezept", "backen", "zutaten", "essen"]],
  ["reisen", ["reise", "urlaub", "flug", "hotel", "packliste"]],
  ["code", ["code", "app", "bug", "git", "programm", "python", "script", "api"]],
  ["kaufen", ["kaufen", "einkauf", "besorgen", "bestellen"]],
  ["sport", ["sport", "training", "laufen", "gym", "workout"]],
  ["geld", ["geld", "budget", "rechnung", "steuer", "miete"]],
  ["arbeit", ["arbeit", "meeting", "projekt", "kunde", "termin"]],
  ["ideen", ["idee", "ideen", "einfall"]],
  ["lernen", ["lernen", "lernplan", "vokabeln", "kurs", "buch"]],
];

/** Fachname: klein, ohne `#`, nur Buchstaben/Ziffern/_/-, höchstens 24 Zeichen. */
export function normFach(input) {
  if (typeof input !== "string") return "";
  const s = input
    .trim()
    .toLowerCase()
    .replace(/^#+/, "")
    .replace(/[^\p{L}\p{N}_-]+/gu, "-")
    .replace(/^-+/, "")
    .slice(0, FACH_MAX)
    .replace(/-+$/, "");
  return s;
}

const words = (text) => String(text ?? "").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const hits = (tokens, list) =>
  tokens.reduce((n, t) => n + (list.some((k) => t === k || (k.length >= 5 && t.startsWith(k))) ? 1 : 0), 0);

/** Stichwort-Zuordnung; Titeltreffer zählen doppelt, Gleichstand entscheidet die Listenreihenfolge. */
export function autoFach(note) {
  const title = words(note?.title);
  const body = words(note?.body);
  let best = "";
  let bestScore = 0;
  for (const [fach, list] of KEYWORDS) {
    const score = 2 * hits(title, list) + hits(body, list);
    if (score > bestScore) {
      best = fach;
      bestScore = score;
    }
  }
  return best;
}

/** Genau ein Fach: manuell, sonst erster Tag (Titel vor Text), sonst Stichwort, sonst "" (OHNE FACH). */
export function fachOf(note) {
  const manual = normFach(note?.fach);
  if (manual) return manual;
  const tag = normFach(noteTags(note)[0] ?? "");
  if (tag) return tag;
  return autoFach(note);
}

const sameDay = (a, b) => {
  const x = new Date(a);
  const y = new Date(b);
  return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate();
};

/** Register: je Fach Anzahl und heute; jede Notiz genau einmal; OHNE FACH ("") zuletzt. */
export function groupByFach(notes, now) {
  const map = new Map();
  for (const n of notes) {
    const f = fachOf(n);
    const g = map.get(f) ?? { fach: f, count: 0, today: 0 };
    g.count++;
    if (sameDay(n.updated, now)) g.today++;
    map.set(f, g);
  }
  return [...map.values()].sort(
    (a, b) => (a.fach === "") - (b.fach === "") || b.count - a.count || (a.fach < b.fach ? -1 : a.fach > b.fach ? 1 : 0),
  );
}

export const inFach = (notes, fach) => notes.filter((n) => fachOf(n) === fach);

export const fachNames = (notes) =>
  [...new Set(notes.map(fachOf).filter(Boolean))].sort((a, b) => a.localeCompare(b, "de"));

const valid = (t) => typeof t === "number" && Number.isFinite(t) && t > 0;
const startOfDay = (t) => new Date(new Date(t).getFullYear(), new Date(t).getMonth(), new Date(t).getDate()).getTime();
const stamp = (n) => (valid(n.updated) ? n.updated : 0);
const byNew = (a, b) => stamp(b) - stamp(a) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

const SECTIONS = [
  ["fix", "FIX"],
  ["heute", "HEUTE"],
  ["woche", "DIESE WOCHE"],
  ["monat", "DIESEN MONAT"],
  ["aelter", "ÄLTER"],
];

/** Zeitabschnitte nach lokalen Kalendertagen; Angeheftete nur in FIX; ungültige Zeit in ÄLTER; leere entfallen. */
export function dateSections(notes, now) {
  const buckets = new Map(SECTIONS.map(([k]) => [k, []]));
  const today = startOfDay(now);
  for (const n of notes) {
    let key = "aelter";
    if (n.pinned) key = "fix";
    else if (valid(n.updated)) {
      const days = Math.round((today - startOfDay(n.updated)) / DAY);
      key = days <= 0 ? "heute" : days <= 6 ? "woche" : days <= 29 ? "monat" : "aelter";
    }
    buckets.get(key).push(n);
  }
  return SECTIONS.map(([key, label]) => ({ key, label, notes: buckets.get(key).sort(byNew) })).filter((s) => s.notes.length);
}
