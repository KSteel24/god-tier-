import { handle, type BotEnv } from "./handler.ts";

async function send(token: string, chatId: string, html: string): Promise<void> {
  await fetch(`https://api.telegram.org/bot${token.trim()}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text: html, parse_mode: "HTML", disable_web_page_preview: true }),
  });
}

async function setWebhook(token: string, url: string, secret: string): Promise<string | null> {
  const res = await fetch(`https://api.telegram.org/bot${token.trim()}/setWebhook`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url, secret_token: secret, allowed_updates: ["message"] }),
  });
  const body = (await res.json().catch(() => ({}))) as { ok?: boolean; description?: string };
  return body.ok === true ? null : (body.description ?? `HTTP ${res.status}`);
}

export default {
  async fetch(req: Request, env: BotEnv): Promise<Response> {
    return handle(req, env, {
      fetchFn: fetch, send: (chatId, html) => send(env.BOT_TOKEN ?? "", chatId, html),
      setWebhook: (url, secret) => setWebhook(env.BOT_TOKEN ?? "", url, secret),
    });
  },
};
