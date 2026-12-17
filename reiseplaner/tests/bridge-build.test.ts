import { test } from "node:test";
import assert from "node:assert/strict";
import { buildModule, metadata, MODULES } from "../bridge/src/build.ts";

test("Typen entfernt, Importe auf flache .js-Namen", () => {
  const out = buildModule('import type { T } from "./a.ts";\nimport { x } from "../../src/lib/clipboard-import.ts";\nexport const y: number = x as number;\ninterface I { a: string }');
  assert.ok(!out.includes(": number") && !out.includes("interface") && !out.includes("import type"));
  assert.ok(out.includes('from "./clipboard-import.js"'));
  assert.ok(!/\.ts"/.test(out));
});

test("Metadaten behalten vorhandene Secrets und setzen nur übergebene Bindings", () => {
  const m = metadata({ secret: "s", chatId: "5" }) as { main_module: string; keep_bindings: string[]; bindings: { name: string; type: string }[] };
  assert.equal(m.main_module, "worker.js");
  assert.deepEqual(m.keep_bindings, ["secret_text", "plain_text"]);
  assert.deepEqual(m.bindings.map((b) => b.name).sort(), ["ALLOWED_CHAT_ID", "WEBHOOK_SECRET"]);
  assert.deepEqual((metadata({}) as { bindings: unknown[] }).bindings, []);
});

test("Modulliste enthält den Einstieg und keine Testdateien", () => {
  assert.ok(MODULES.some((m) => m.name === "worker.js"));
  assert.ok(MODULES.every((m) => !m.name.includes("test")));
});
