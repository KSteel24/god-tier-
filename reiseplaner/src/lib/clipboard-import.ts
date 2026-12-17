import { KEYWORDS } from "./extract.ts";

/** Inhalt der Zwischenablage nach dem Kurzbefehl "Teilen": untrusted Daten, nie Anweisungen. */
export interface TravelImport { url: string; title: string; raw: string }
export interface PlaceGuess { place: string | null; city: string | null; title: string; tags: string[] }

const PREFIX = "TRAVEL_IMPORT::";
const MAX_TOTAL = 20_000;
const MAX_URL = 2048;
const MAX_TITLE = 300;
const MAX_RAW = 8000;
const MAX_NAME = 120;
const MAX_FALLBACK = 80;

// Steuerzeichen und Richtungsumkehr (Spoofing), Zeilenumbruch und Tab bleiben gesondert behandelt.
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;

function safeUrl(s: string): string | null {
  const t = s.trim();
  if (!t || t.length > MAX_URL) return null;
  try {
    const u = new URL(t);
    if (u.protocol !== "https:" || u.username || u.password) return null;
    return u.href;
  } catch {
    return null;
  }
}

const oneLine = (s: string, max: number): string =>
  s.replace(CONTROL, "").replace(/\s+/g, " ").trim().slice(0, max).trim();

/** Liest den Kurzbefehl-Block. Alles, was nicht exakt dem Format entspricht, ergibt null. */
export function parseTravelImport(text: string): TravelImport | null {
  if (text.length > MAX_TOTAL) return null;
  const t = text.replace(/^\uFEFF/, "").trimStart();
  if (!t.startsWith(PREFIX)) return null;
  let url: string | null = null;
  let title = "";
  let raw: string[] | null = null;
  for (const line of t.slice(PREFIX.length).split(/\r?\n/)) {
    if (raw) { raw.push(line); continue; }
    const m = /^\s*(URL|TITLE|RAW):[ \t]?(.*)$/.exec(line);
    if (!m) continue;
    if (m[1] === "URL" && url === null) url = safeUrl(m[2]);
    else if (m[1] === "TITLE" && title === "") title = oneLine(m[2], MAX_TITLE);
    else if (m[1] === "RAW") raw = [m[2]];
  }
  if (!url) return null;
  const body = (raw ?? []).join("\n").replace(CONTROL, "").trim().slice(0, MAX_RAW);
  return { url, title, raw: body };
}

const STOP = new Set([
  "fyp", "foryou", "foryoupage", "fy", "fyi", "viral", "trending", "tiktok", "reels", "reel", "explore", "explorepage",
  "instagood", "instagram", "travel", "traveltok", "travelgram", "travelblogger", "reisen", "reise", "urlaub", "vacation",
  "holiday", "wanderlust", "foodie", "foodtok", "foodtiktok", "hiddengem", "hiddengems", "tipp", "geheimtipp", "love", "follow",
]);
const CATEGORY_WORDS = new Set(Object.values(KEYWORDS).flat());

const BOILERPLATE: RegExp[] = [
  // "1,234 likes, 56 comments - user on January 5, 2025:" (IG) und "1.2M Likes, 3,421 Comments. TikTok video from Mia (@mia):"
  /^\s*[\d.,]+\s*[KMBkmb]?\s+(?:likes?|Likes?|Gefällt)\b[^:"“„]*:\s*/,
  /^\s*TikTok(?:-Video| video)?\s+(?:from|von)\s+[^:]*:\s*/i,
  /^[^:"“„]{1,80}?\s(?:on|auf)\sInstagram:\s*/i,
  /\s*[|–-]\s*TikTok\s*$/i,
  /\s+on TikTok\s*$/i,
  /\.?\s*(?:original sound|originalton|son original|sonido original)\s*[-–].*$/is,
  /\bCheck out (?:this|my|this amazing) video!?/gi,
  /\bWatch this video on TikTok!?/gi,
  /\bSchau dir (?:dieses|das) Video an!?/gi,
  /\bMake Your Day\b/gi,
];

function stripBoilerplate(s: string): string {
  let out = s.replace(CONTROL, "").replace(/https?:\/\/\S+/gi, " ").replace(/\(@[^)]*\)/g, " ");
  for (const re of BOILERPLATE) out = out.replace(re, " ");
  out = out.replace(/^\s*TikTok\b[\s|–-]*/i, "");
  return out.replace(/^[\s"“„”‚‘'«»]+|[\s.”"“’'«»]+$/g, "").trim();
}

const EMOJI = /\p{Extended_Pictographic}|\uFE0F|[\u{1F1E6}-\u{1F1FF}]/gu;
const tidy = (s: string): string => s.replace(/^[\s.,;:!?"“„”‚‘’'«»]+|[\s.,;:!?"“„”‚‘’'«»]+$/g, "").trim();
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

function fallbackTitle(s: string): string {
  const t = s.replace(/#[\p{L}\p{N}_]+/gu, " ").replace(EMOJI, " ").replace(/\s+/g, " ").trim();
  const cut = t.length > MAX_FALLBACK ? t.slice(0, MAX_FALLBACK).replace(/\s+\S*$/, "") : t;
  return tidy(cut);
}

/**
 * Sucht Ortsnamen in Titel und Text: 📍-Zeile, dann @-Erwähnung. Stadt aus der 📍-Zeile, sonst aus Hashtags,
 * sonst aus "in <Name>". Füllhashtags und Standardtexte der Plattformen werden entfernt.
 */
export function guessPlace(title: string, raw: string): PlaceGuess {
  const bodies = [stripBoilerplate(raw), stripBoilerplate(title)].filter(Boolean);
  const all = bodies.join("\n");

  const tags: string[] = [];
  for (const m of all.matchAll(/#([\p{L}\p{N}_]+)/gu)) {
    const tag = m[1].toLowerCase();
    if (!STOP.has(tag) && !tags.includes(tag) && tags.length < 5) tags.push(tag);
  }

  let place: string | null = null;
  let city: string | null = null;
  for (const b of bodies) {
    const pin = /[📍📌]\uFE0F?\s*([^#@\n📍📌]+)/u.exec(b);
    if (!pin) continue;
    const [name, ...rest] = pin[1].split(",");
    const n = oneLine(tidy(name), MAX_NAME);
    if (n.length >= 2) {
      place = n;
      const c = oneLine(tidy(rest[0] ?? ""), 40);
      if (c.length >= 2) city = c;
      break;
    }
  }
  if (place === null) {
    for (const b of bodies) {
      const at = /(?<![\p{L}\p{N}_@.])@([\p{L}\p{N}_.]{2,40})/u.exec(b);
      const n = at ? oneLine(tidy(at[1].replace(/[_.]+/g, " ")), MAX_NAME) : "";
      if (n.length >= 2) { place = n; break; }
    }
  }
  if (city === null) {
    const tag = tags.find((t) => !CATEGORY_WORDS.has(t));
    if (tag) city = cap(tag);
  }
  if (city === null) {
    const m = /\b(?:in|at|bei|nach)\s+([A-ZÄÖÜ][\p{L}'-]+(?:\s[A-ZÄÖÜ][\p{L}'-]+)?)/u.exec(all);
    if (m) city = m[1];
  }

  return { place, city, title: fallbackTitle(bodies.length ? (stripBoilerplate(title) || bodies[0]) : ""), tags };
}

/** Importzeile für den bestehenden Import: "📍Name, Stadt #tag" plus Link als Quelle. */
export function placeImportText(i: { name: string; city: string; url: string; tags: string[] }): string | null {
  const name = oneLine(i.name.replace(/[,\r\n]+/g, " "), MAX_NAME);
  const url = safeUrl(i.url);
  if (!name || !url) return null;
  const city = oneLine(i.city.replace(/[,\r\n]+/g, " "), 40);
  const tags = i.tags.filter((t) => /^[\p{L}\p{N}_]{1,30}$/u.test(t)).slice(0, 3).map((t) => `#${t}`);
  return `📍${name}${city ? `, ${city}` : ""}${tags.length ? ` ${tags.join(" ")}` : ""}\n${url}`;
}
