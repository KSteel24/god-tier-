import { handle, type BotEnv } from "./handler.ts";

async function send(token: string, chatId: string, html: string): Promise<void> {
  await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text: html, parse_mode: "HTML", disable_web_page_preview: true }),
  });
}

async function setWebhook(token: string, url: string, secret: string): Promise<boolean> {
  const res = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url, secret_token: secret, allowed_updates: ["message"] }),
  });
  return res.ok && ((await res.json()) as { ok?: boolean }).ok === true;
}

export default {
  async fetch(req: Request, env: BotEnv): Promise<Response> {
    return handle(req, env, {
      fetchFn: fetch, send: (chatId, html) => send(env.BOT_TOKEN ?? "", chatId, html),
      setWebhook: (url, secret) => setWebhook(env.BOT_TOKEN ?? "", url, secret),
    });
  },
};
