const HOSTS = new Set(["tiktok.com", "www.tiktok.com", "vm.tiktok.com", "vt.tiktok.com"]);
const MAX_HOPS = 3;
const MAX_BYTES = 2_097_152;
const TIMEOUT_MS = 8000;

/** https-URL auf einem erlaubten TikTok-Host ohne Zugangsdaten, sonst null. */
export function allowedUrl(raw: string): URL | null {
  let u: URL;
  try { u = new URL(raw); } catch { return null; }
  if (u.protocol !== "https:" || u.username || u.password) return null;
  return HOSTS.has(u.hostname.toLowerCase()) ? u : null;
}

async function readLimited(res: Response, max: number): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return "";
  const parts: Uint8Array[] = [];
  let total = 0;
  while (total < max) {
    const { done, value } = await reader.read();
    if (done || !value) break;
    parts.push(value);
    total += value.length;
  }
  await reader.cancel().catch(() => {});
  const all = new Uint8Array(Math.min(total, max));
  let at = 0;
  for (const p of parts) {
    const take = p.subarray(0, all.length - at);
    all.set(take, at);
    at += take.length;
    if (at >= all.length) break;
  }
  return new TextDecoder().decode(all);
}

/** Ruft eine erlaubte Seite ab: Weiterleitungen werden einzeln gegen die Hostliste geprüft, Größe und Zeit sind begrenzt. */
export async function fetchGuarded(
  start: string,
  fetchFn: typeof fetch,
  opts: { maxBytes?: number; timeoutMs?: number } = {},
): Promise<string> {
  let url = allowedUrl(start);
  if (!url) throw new Error("Host nicht erlaubt");
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), opts.timeoutMs ?? TIMEOUT_MS);
  const signal = ctl.signal;
  try {
  for (let hop = 0; hop <= MAX_HOPS; hop++) {
    const res = await fetchFn(url.href, { redirect: "manual", signal });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) throw new Error("Weiterleitung ohne Ziel");
      const next = allowedUrl(new URL(loc, url).href);
      if (!next) throw new Error("Host nicht erlaubt");
      url = next;
      continue;
    }
    if (res.status !== 200) throw new Error(`Status ${res.status}`);
    if (!(res.headers.get("content-type") ?? "").toLowerCase().includes("text/html")) throw new Error("Typ nicht erlaubt");
    return await readLimited(res, opts.maxBytes ?? MAX_BYTES);
  }
  throw new Error("Zu viele Weiterleitungen");
  } finally {
    clearTimeout(timer);
  }
}
