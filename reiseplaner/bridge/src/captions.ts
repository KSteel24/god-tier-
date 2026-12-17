import { guessPlace } from "../../src/lib/clipboard-import.ts";

const MAX_PER_BLOCK = 10;
const MAX_NAME_WORDS = 8;
const MAX_NAME_CHARS = 60;

const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Beschreibung und Ortstag aus dem Seiten-JSON eines TikTok-Videos. */
export function tiktokMeta(html: string): { desc: string; poi: string | null } | null {
  const m = /<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/.exec(html);
  if (!m) return null;
  try {
    const data = JSON.parse(m[1]) as Record<string, any>;
    const item = data["__DEFAULT_SCOPE__"]?.["webapp.video-detail"]?.itemInfo?.itemStruct;
    if (!item || typeof item.desc !== "string") return null;
    const poi = typeof item.poi?.name === "string" && item.poi.name.trim() ? item.poi.name.trim() : null;
    return { desc: item.desc, poi };
  } catch {
    return null;
  }
}

/** Stadt: Ortstag des Videos, sonst aus den Hashtags der Beschreibung. */
export function cityFrom(desc: string, poi: string | null): string | null {
  if (poi) return poi;
  // Nur die Hashtags auswerten: Einzeiler-Beschreibungen enthalten Fließtext, den die Zeilenregeln als Ort missdeuten.
  const tags = (desc.match(/#[\p{L}\p{N}_]+/gu) ?? []).join(" ");
  return tags ? (guessPlace("", tags).city ?? null) : null;
}

// Aufzählungspunkt: optionales Emoji, optionale Nummer, Name, Trennstrich, Erläuterung.
const ITEM = /^\s*(?:\p{Extended_Pictographic}\uFE0F?\s*)+(?:\d{1,2}[.)]\s*)?(\p{Lu}[^–—]*?)\s+(?:[–—]|-)\s+\S/u;

function cleanName(raw: string): string | null {
  let n = raw.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
  const at = /\s(?:at|in|bei)\s(\p{Lu}.*)$/u.exec(n);
  if (at) n = at[1];
  n = n.replace(/^[\s"'„“”«».:;,\-–—]+|[\s"'„“”«».:;,\-–—]+$/gu, "");
  if (n.length < 2 || n.length > MAX_NAME_CHARS) return null;
  if (/[?!.:]/.test(n)) return null;
  if (n.split(" ").length > MAX_NAME_WORDS) return null;
  return n;
}

/** Zerlegt eine Beschreibung in Ortsnamen (Aufzählungen mit Emoji oder Nummer und Trennstrich). */
export function spotsFromCaption(text: string): string[] {
  // Eine Zeile mit mehreren Punkten (TikTok) wird vor jedem Emoji mit Großbuchstabe oder Nummer aufgetrennt.
  const pieces = text
    .split(/\r?\n/)
    .flatMap((line) => line.split(/(?=\p{Extended_Pictographic}\uFE0F?\s*(?:\d{1,2}[.)]\s*)?\p{Lu})/u));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const piece of pieces) {
    const m = ITEM.exec(piece);
    if (!m) continue;
    const name = cleanName(m[1]);
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    out.push(name);
  }
  return out;
}

/** Kopierfertige HTML-Blöcke (`<pre>`), je höchstens 10 Orte (Grenze der App), mit Quell-Link am Ende. */
export function formatBlocks(spots: string[], city: string | null, url: string | null): string[] {
  const blocks: string[] = [];
  for (let i = 0; i < spots.length; i += MAX_PER_BLOCK) {
    const lines = spots.slice(i, i + MAX_PER_BLOCK).map((n) => `📍${esc(n)}${city ? `, ${esc(city)}` : ""}`);
    if (url) lines.push(esc(url));
    blocks.push(`<pre>${lines.join("\n")}</pre>`);
  }
  return blocks;
}
