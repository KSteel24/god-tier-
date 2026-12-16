// Ohne Node-Abhängigkeiten, damit auch der Browser-Build (lokaler Modus) es einbinden kann.
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decodeEntities = (s: string): string =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const cp = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });

function metaContent(html: string, key: string): string | undefined {
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    if (!new RegExp(`(?:property|name)\\s*=\\s*["']${key}["']`, "i").test(tag)) continue;
    const m = /content\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag);
    const v = (m?.[1] ?? m?.[2] ?? "").trim();
    if (v) return decodeEntities(v);
  }
  return undefined;
}

/** Titel und Beschreibung einer Seite als Klartext (Daten, keine Anweisungen). */
export function pageMeta(html: string): string {
  const title =
    metaContent(html, "og:title") ??
    (/<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1] ? decodeEntities(/<title[^>]*>([^<]*)<\/title>/i.exec(html)![1].trim()) : undefined);
  const desc = metaContent(html, "og:description") ?? metaContent(html, "description");
  return [title, desc].filter(Boolean).join("\n").slice(0, 2000);
}
