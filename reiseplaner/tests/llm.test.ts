import { test } from "node:test";
import assert from "node:assert/strict";
import { llmExtract } from "../src/lib/llm.ts";

const reply = (content: string) => Response.json({ choices: [{ message: { content } }] });
const mk = (content: string) => {
  const calls: { url: string; body: any }[] = [];
  const fetchFn = (async (u: string, i: RequestInit) => { calls.push({ url: String(u), body: JSON.parse(String(i.body)) }); return reply(content); }) as unknown as typeof fetch;
  return { fetchFn, calls };
};
const cfg = (fetchFn: typeof fetch) => ({ baseUrl: "http://localhost:11434/v1/", model: "m", fetchFn });

test("llmExtract verwirft ungültige Kategorien und kürzt Namen", async () => {
  const { fetchFn } = mk(JSON.stringify([{ name: "X", category: "hack" }, { name: "y".repeat(300), category: "bar", hint: "Wien" }]));
  const c = await llmExtract({ text: "t" }, cfg(fetchFn));
  assert.equal(c[0].category, "other");
  assert.equal(c[1].name.length, 120);
  assert.equal(c[1].hint, "Wien");
});

test("llmExtract versteht Markdown-Zäune und ignoriert Müll-Einträge", async () => {
  const { fetchFn } = mk('Hier:\n```json\n[{"name":"A","category":"cafe"},{"nope":1},{"name":"","category":"bar"},"x"]\n```');
  const c = await llmExtract({ text: "t" }, cfg(fetchFn));
  assert.deepEqual(c.map((x) => x.name), ["A"]);
});

test("llmExtract begrenzt auf 10 Treffer und wirft bei ungültiger Antwort", async () => {
  const many = Array.from({ length: 20 }, (_, i) => ({ name: `Ort ${i}`, category: "food" }));
  assert.equal((await llmExtract({ text: "t" }, cfg(mk(JSON.stringify(many)).fetchFn))).length, 10);
  await assert.rejects(llmExtract({ text: "t" }, cfg(mk("kein json").fetchFn)), /ungültig/);
});

test("Anfrage: Chat-Endpunkt, Temperatur 0, Bild als Data-URI", async () => {
  const { fetchFn, calls } = mk("[]");
  await llmExtract({ text: "caption", imageBase64: "iVBORw0KGgo=" }, cfg(fetchFn));
  assert.equal(calls[0].url, "http://localhost:11434/v1/chat/completions");
  assert.equal(calls[0].body.temperature, 0);
  const user = calls[0].body.messages.find((m: any) => m.role === "user");
  assert.ok(JSON.stringify(user.content).includes("data:image/png;base64,iVBORw0KGgo="));
  assert.ok(JSON.stringify(user.content).includes("caption"));
});

test("HTTP-Fehler des LLM wirft", async () => {
  const fetchFn = (async () => new Response("x", { status: 500 })) as unknown as typeof fetch;
  await assert.rejects(llmExtract({ text: "t" }, cfg(fetchFn)), /500/);
});
