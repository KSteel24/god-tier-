import { stripTypeScriptTypes } from "node:module";

/** Module des Workers (relativ zu `reiseplaner/`); der Name ist der flache Name im Upload. */
export const MODULES = [
  { name: "worker.js", path: "bridge/src/worker.ts" },
  { name: "handler.js", path: "bridge/src/handler.ts" },
  { name: "guard.js", path: "bridge/src/guard.ts" },
  { name: "captions.js", path: "bridge/src/captions.ts" },
  { name: "clipboard-import.js", path: "src/lib/clipboard-import.ts" },
  { name: "extract.js", path: "src/lib/extract.ts" },
];

/** Entfernt TypeScript-Typen und schreibt Importe auf flache `.js`-Namen um (ohne Bündler). */
export function buildModule(source: string): string {
  const js = stripTypeScriptTypes(source, { mode: "strip" });
  return js.replace(/(from\s+|import\s+)(["'])((?:\.{1,2}\/)[^"']*?)([^/"']+)\.ts\2/g, (_m, kw: string, q: string, _dir: string, base: string) => `${kw}${q}./${base}.js${q}`);
}

/** Metadaten für den Upload: vorhandene Secrets bleiben erhalten, nur übergebene Werte werden gesetzt. */
export function metadata(opts: { secret?: string; chatId?: string }): object {
  const bindings: object[] = [];
  if (opts.secret) bindings.push({ type: "secret_text", name: "WEBHOOK_SECRET", text: opts.secret });
  if (opts.chatId) bindings.push({ type: "plain_text", name: "ALLOWED_CHAT_ID", text: opts.chatId });
  return { main_module: "worker.js", compatibility_date: "2025-01-01", keep_bindings: ["secret_text", "plain_text"], bindings };
}
