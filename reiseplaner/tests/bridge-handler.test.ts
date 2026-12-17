import { test } from "node:test";
import assert from "node:assert/strict";
import { handle, type BotEnv } from "../bridge/src/handler.ts";

const env: BotEnv = { BOT_TOKEN: "tok", WEBHOOK_SECRET: "geheim", ALLOWED_CHAT_ID: "5" };

function update(text: string, secret: string | null = "geheim", chatId = 5): Request {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (secret !== null) headers["x-telegram-bot-api-secret-token"] = secret;
  return new Request("https://bot.example/hook", { method: "POST", headers, body: JSON.stringify({ update_id: 1, message: { chat: { id: chatId }, text } }) });
}
function deps(fetchFn: typeof fetch = async () => { throw new Error("kein Abruf erwartet"); }) {
  const sent: [string, string][] = [];
  const hooks: [string, string][] = [];
  return { fetchFn, sent, hooks, send: async (c: string, h: string) => { sent.push([c, h]); }, setWebhook: async (u: string, sec: string): Promise<string | null> => { hooks.push([u, sec]); return null; } };
}
const ttPage = (desc: string, poi: string | null): typeof fetch => async () =>
  new Response(
    `<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__">${JSON.stringify({ __DEFAULT_SCOPE__: { "webapp.video-detail": { itemInfo: { itemStruct: { desc, poi: poi ? { name: poi } : undefined } } } } })}</script>`,
    { status: 200, headers: { "content-type": "text/html" } },
  );
const TT = "🌟 Best spots 👇 🏛️ 1. Praça do Comércio – Platz am Wasser. 🏘️ 2. Alfama Neighbourhood – ältester Bezirk. #lisbon";
const IG = "🌅 Miradouro de Santa Luzia – schöner Aussichtspunkt\n🚋 Tram 28 – Klassiker\n\n#lisbon";

test("ohne Konfiguration 503, falsches Geheimnis 401, Präfix-Geheimnis 401, ohne Header 401", async () => {
  assert.equal((await handle(update("hi"), {}, deps())).status, 503);
  assert.equal((await handle(update("hi"), { BOT_TOKEN: "t" }, deps())).status, 503);
  assert.equal((await handle(update("hi", "falsch"), env, deps())).status, 401);
  assert.equal((await handle(update("hi", "geheim-"), env, deps())).status, 401);
  assert.equal((await handle(update("hi", "geheim"), env, deps())).status, 200);
  assert.equal((await handle(update("hi", null), env, deps())).status, 401);
  assert.equal((await handle(new Request("https://bot.example/hook"), env, deps())).status, 405);
});

test("fremder Chat bekommt nichts, ohne ALLOWED_CHAT_ID nur /id", async () => {
  const d = deps();
  const fremd = await handle(update("https://vm.tiktok.com/x/", "geheim", 999), env, d);
  assert.equal(fremd.status, 200);
  assert.equal(d.sent.length, 0);
  const open = { ...env, ALLOWED_CHAT_ID: undefined };
  await handle(update("/id", "geheim", 5), open, d);
  assert.deepEqual(d.sent, [["5", "Ihre Chat-ID: 5"]]);
  await handle(update("https://vm.tiktok.com/x/", "geheim", 5), open, d);
  assert.equal(d.sent.length, 1);
});

test("TikTok-Link wird abgerufen und als kopierfertige Blöcke beantwortet", async () => {
  const d = deps(ttPage(TT, "Lisbon"));
  await handle(update("schau https://vm.tiktok.com/x/ an", "geheim", 5), env, d);
  assert.equal(d.sent.length, 1);
  assert.match(d.sent[0][1], /^<pre>📍Praça do Comércio, Lisbon\n📍Alfama Neighbourhood, Lisbon\nhttps:\/\/vm\.tiktok\.com\/x\/<\/pre>/);
  assert.match(d.sent[0][1], /2 Orte/);
});

test("Instagram-Link wird nicht abgerufen, eingefügter Text wird zerlegt, Müll bekommt ehrliche Meldung", async () => {
  const d = deps();
  await handle(update("https://www.instagram.com/reel/x/", "geheim", 5), env, d);
  assert.match(d.sent[0][1], /Beschreibung/);
  await handle(update(IG, "geheim", 5), env, d);
  assert.match(d.sent[1][1], /^<pre>📍Miradouro de Santa Luzia, Lisbon\n📍Tram 28, Lisbon<\/pre>/);
  await handle(update("hallo", "geheim", 5), env, d);
  assert.match(d.sent[2][1], /Kein Ort/);
});

test("TikTok ohne Orte in der Beschreibung und Abruffehler melden ehrlich, ohne URL", async () => {
  const d = deps(ttPage("nur ein Tanz #fyp", null));
  await handle(update("https://vm.tiktok.com/x/", "geheim", 5), env, d);
  assert.match(d.sent[0][1], /Kein Ort/);
  const e = deps(async () => { throw new Error("boom https://vm.tiktok.com/geheim-pfad"); });
  await handle(update("https://vm.tiktok.com/geheim-pfad/", "geheim", 5), env, e);
  assert.match(e.sent[0][1], /nicht gelesen/);
  assert.ok(!e.sent[0][1].includes("geheim-pfad"));
});

test("zu großer Body 413, zu langer Text und kaputtes JSON werden abgewiesen, Sendefehler stürzen nicht", async () => {
  const big = new Request("https://bot.example/hook", { method: "POST", headers: { "x-telegram-bot-api-secret-token": "geheim" }, body: "x".repeat(150_000) });
  assert.equal((await handle(big, env, deps())).status, 413);
  const bad = new Request("https://bot.example/hook", { method: "POST", headers: { "x-telegram-bot-api-secret-token": "geheim" }, body: "{kaputt" });
  assert.equal((await handle(bad, env, deps())).status, 200);
  const d = deps();
  await handle(update("x".repeat(9000), "geheim", 5), env, d);
  assert.match(d.sent[0][1], /zu lang/);
  const failing = { ...deps(), send: async () => { throw new Error("telegram down"); } };
  assert.equal((await handle(update(IG, "geheim", 5), env, failing)).status, 200);
});

test("GET /setup registriert den Webhook selbst, nur mit Konfiguration; andere GET bleiben 405", async () => {
  const d = deps();
  assert.equal((await handle(new Request("https://bot.example/setup"), {}, d)).status, 503);
  const ok = await handle(new Request("https://bot.example/setup"), env, d);
  assert.equal(ok.status, 200);
  assert.deepEqual(d.hooks, [["https://bot.example/", "geheim"]]);
  assert.ok(!(await ok.text()).includes("geheim"));
  const bad = await handle(new Request("https://bot.example/setup"), env, { ...d, setWebhook: async () => "Unauthorized" });
  assert.equal(bad.status, 502);
  assert.match(await bad.text(), /Unauthorized/);
  assert.equal((await handle(new Request("https://bot.example/setup"), env, { ...d, setWebhook: async () => { throw new Error("x"); } })).status, 502);
  assert.equal((await handle(new Request("https://bot.example/anderes"), env, d)).status, 405);
});
