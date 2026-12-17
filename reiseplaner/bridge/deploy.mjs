// Lädt den Telegram-Bot als Cloudflare-Worker hoch (ohne Bündler). Aufruf aus reiseplaner/:
//   node bridge/deploy.mjs --dry                 zeigt nur die gebauten Module
//   node bridge/deploy.mjs [--chat-id=123]       lädt hoch; WEBHOOK_SECRET wird beim ersten Mal erzeugt
// Zugang zu Cloudflare liefert der Proxy; der Bot-Token wird nie hier gesetzt, sondern von Sir im Dashboard.
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { buildModule, metadata, MODULES } from "./src/build.ts";

const NAME = "reise-bot";
const API = "https://api.cloudflare.com/client/v4";
const args = process.argv.slice(2);
const dry = args.includes("--dry");
const chatId = args.find((a) => a.startsWith("--chat-id="))?.slice(10);
const secretFile = process.env.BOT_SECRET_FILE;

const parts = MODULES.map((m) => ({ name: m.name, code: buildModule(readFileSync(m.path, "utf8")) }));
if (dry) {
  for (const p of parts) console.log(`${p.name}: ${p.code.length} Zeichen, .ts-Importe: ${/\.ts["']/.test(p.code)}`);
  process.exit(0);
}

let secret;
if (secretFile && existsSync(secretFile)) secret = readFileSync(secretFile, "utf8").trim();
else if (secretFile) { secret = randomBytes(24).toString("hex"); writeFileSync(secretFile, secret, { mode: 0o600 }); }

const call = async (path, init) => (await fetch(`${API}${path}`, init)).json();
const acc = (await call("/accounts")).result?.[0]?.id;
if (!acc) throw new Error("Kein Cloudflare-Konto");

const form = new FormData();
form.append("metadata", new Blob([JSON.stringify(metadata({ secret, chatId }))], { type: "application/json" }));
for (const p of parts) form.append(p.name, new Blob([p.code], { type: "application/javascript+module" }), p.name);
const up = await call(`/accounts/${acc}/workers/scripts/${NAME}`, { method: "PUT", body: form });
console.log("Upload:", up.success, up.errors?.map((e) => e.message).join("; ") || "");
const sub = await call(`/accounts/${acc}/workers/scripts/${NAME}/subdomain`, {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ enabled: true, previews_enabled: false }),
});
console.log("Subdomain:", sub.success);
const dom = await call(`/accounts/${acc}/workers/subdomain`);
console.log(`Adresse: https://${NAME}.${dom.result?.subdomain}.workers.dev`);
