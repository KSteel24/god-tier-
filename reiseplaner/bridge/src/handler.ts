import { allowedUrl, fetchGuarded } from "./guard.ts";
import { cityFrom, formatBlocks, spotsFromCaption, tiktokMeta } from "./captions.ts";

export interface BotEnv { BOT_TOKEN?: string; WEBHOOK_SECRET?: string; ALLOWED_CHAT_ID?: string }
export interface BotDeps {
  fetchFn: typeof fetch;
  send: (chatId: string, html: string) => Promise<void>;
  /** Registriert den Webhook bei Telegram; null = Erfolg, sonst der Ablehnungsgrund von Telegram. */
  setWebhook: (url: string, secret: string) => Promise<string | null>;
}

const MAX_BODY = 100_000;
const MAX_TEXT = 8000;
const URL_RE = /https:\/\/[^\s<>"]+/i;

const reply = (status: number, body: string | null = null): Response =>
  new Response(body, { status, headers: { "cache-control": "no-store", "content-type": "text/plain; charset=utf-8" } });

/** Vergleich in konstanter Zeit über alle Bytes. */
function same(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

const FOOTER = (n: number): string => `\n${n} ${n === 1 ? "Ort" : "Orte"} erkannt. Block antippen zum Kopieren, dann in der App im Importfeld einfügen.`;

const MSG = {
  start: "Senden Sie mir einen geteilten TikTok-Link oder die kopierte Beschreibung eines Beitrags. Ich antworte mit den erkannten Orten zum Einfügen in die App.",
  noPlace: "Kein Ort erkannt. Die Beschreibung enthält keine Liste mit Ortsnamen. Senden Sie den Namen im Format „📍Name, Stadt“ selbst.",
  noRead: "Der Link wurde nicht gelesen (Seite nicht erreichbar oder ohne öffentliche Beschreibung). Kopieren Sie die Beschreibung des Beitrags und senden Sie sie als Text.",
  other: "Instagram und YouTube lassen sich nicht abrufen. Kopieren Sie die Beschreibung des Beitrags und senden Sie sie hier als Text.",
  tooLong: "Der Text ist zu lang (höchstens 8000 Zeichen).",
};

async function answer(text: string, deps: BotDeps): Promise<string[]> {
  const link = URL_RE.exec(text)?.[0] ?? null;
  const tiktok = link ? allowedUrl(link) : null;
  let caption = text;
  let poi: string | null = null;
  let source: string | null = null;
  if (tiktok) {
    try {
      const meta = tiktokMeta(await fetchGuarded(tiktok.href, deps.fetchFn));
      if (!meta) return [MSG.noRead];
      caption = meta.desc;
      poi = meta.poi;
      source = tiktok.href.split("?")[0];
    } catch {
      return [MSG.noRead];
    }
  }
  const spots = spotsFromCaption(caption);
  if (spots.length === 0) return [link && !tiktok ? MSG.other : MSG.noPlace];
  const blocks = formatBlocks(spots, cityFrom(caption, poi), source);
  blocks[blocks.length - 1] += FOOTER(spots.length);
  return blocks;
}

export async function handle(req: Request, env: BotEnv, deps: BotDeps): Promise<Response> {
  const path = new URL(req.url).pathname;
  if (req.method === "GET" && path === "/setup") {
    if (!env.BOT_TOKEN || !env.WEBHOOK_SECRET) return reply(503);
    try {
      const why = await deps.setWebhook(`${new URL(req.url).origin}/`, env.WEBHOOK_SECRET);
      return why === null
        ? reply(200, "Webhook gesetzt. Schreiben Sie dem Bot /id.")
        : reply(502, `Telegram hat abgelehnt: ${why.slice(0, 120)}. Bot-Token im Dashboard prüfen.`);
    } catch {
      return reply(502, "Telegram nicht erreichbar.");
    }
  }
  if (req.method !== "POST") return reply(405);
  if (!env.BOT_TOKEN || !env.WEBHOOK_SECRET) return reply(503);
  if (!same(req.headers.get("x-telegram-bot-api-secret-token") ?? "", env.WEBHOOK_SECRET)) return reply(401);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return reply(413);
  const raw = await req.text();
  if (raw.length > MAX_BODY) return reply(413);

  let msg: { chat?: { id?: unknown }; text?: unknown } | undefined;
  try { msg = (JSON.parse(raw) as { message?: typeof msg }).message; } catch { return reply(200); }
  const id = msg?.chat?.id;
  if (typeof id !== "number" || typeof msg?.text !== "string") return reply(200);
  const chatId = String(id);
  const text = msg.text.trim();

  try {
    if (!env.ALLOWED_CHAT_ID) {
      if (/^\/id(?:@\w+)?$/.test(text)) await deps.send(chatId, `Ihre Chat-ID: ${chatId}`);
      return reply(200);
    }
    if (chatId !== env.ALLOWED_CHAT_ID) return reply(200);
    if (/^\/start(?:@\w+)?$/.test(text)) { await deps.send(chatId, MSG.start); return reply(200); }
    if (/^\/id(?:@\w+)?$/.test(text)) { await deps.send(chatId, `Ihre Chat-ID: ${chatId}`); return reply(200); }
    const out = text.length > MAX_TEXT ? [MSG.tooLong] : await answer(text, deps);
    for (const html of out) await deps.send(chatId, html);
  } catch {
    // Sendefehler dürfen Telegram nicht zu Wiederholungen verleiten; nichts wird protokolliert.
  }
  return reply(200);
}
