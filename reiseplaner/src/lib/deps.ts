import { getDb } from "./db.ts";
import { sqliteStore } from "./sqlite-store.ts";
import { geocode } from "./geocode.ts";
import type { ImportDeps } from "./import.ts";
import { llmExtract } from "./llm.ts";
import { fetchPageText } from "./safe-fetch.ts";

/** Produktiv-Abhängigkeiten. LLM nur, wenn LLM_BASE_URL und LLM_MODEL gesetzt sind (lokal, z. B. Ollama). */
export function defaultDeps(): ImportDeps {
  const baseUrl = process.env.LLM_BASE_URL?.trim();
  const model = process.env.LLM_MODEL?.trim();
  return {
    store: sqliteStore(getDb()),
    geocode: (name, o) => geocode(name, o),
    fetchPage: (url) => fetchPageText(url),
    llm: baseUrl && model ? (input) => llmExtract(input, { baseUrl, model }) : null,
  };
}
