import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import { isIP } from "node:net";

export interface FetchOptions {
  maxBytes?: number;
  timeoutMs?: number;
  maxRedirects?: number;
}

/** Adresse darf nicht abgerufen werden (privat, lokal, Link-Local, Multicast, reserviert). Unbekanntes Format gilt als gesperrt. */
export function isPrivateAddress(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) return blockedV4(ip.split(".").map(Number));
  if (v === 6) return blockedV6(parseV6(ip));
  return true;
}

function blockedV4(p: number[]): boolean {
  const [a, b, c] = p;
  return (
    a === 0 || a === 10 || a === 127 ||
    (a === 100 && b >= 64 && b <= 127) || // CGNAT, auch Tailscale
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0 && c === 0) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

function parseV6(ip: string): number[] {
  let s = ip.toLowerCase().split("%")[0];
  const dotted = /(\d+\.\d+\.\d+\.\d+)$/.exec(s);
  if (dotted) {
    const o = dotted[1].split(".").map(Number);
    s = s.slice(0, -dotted[1].length) + ((o[0] << 8) | o[1]).toString(16) + ":" + ((o[2] << 8) | o[3]).toString(16);
  }
  const [head, tail] = s.split("::");
  const h = head ? head.split(":") : [];
  const t = tail !== undefined && tail ? tail.split(":") : [];
  const fill = tail === undefined ? [] : Array(8 - h.length - t.length).fill("0");
  return [...h, ...fill, ...t].map((x) => parseInt(x, 16));
}

function blockedV6(g: number[]): boolean {
  const v4 = (hi: number, lo: number) => blockedV4([hi >> 8, hi & 255, lo >> 8, lo & 255]);
  if (g.every((x) => x === 0)) return true; // ::
  if (g.slice(0, 7).every((x) => x === 0) && g[7] === 1) return true; // ::1
  if (g.slice(0, 5).every((x) => x === 0) && g[5] === 0xffff) return v4(g[6], g[7]); // IPv4-mapped
  if (g[0] === 0x64 && g[1] === 0xff9b) return v4(g[6], g[7]); // NAT64
  if (g[0] === 0x2002) return v4(g[1], g[2]); // 6to4
  if ((g[0] & 0xfe00) === 0xfc00) return true; // fc00::/7
  if ((g[0] & 0xffc0) === 0xfe80) return true; // fe80::/10
  if ((g[0] & 0xff00) === 0xff00) return true; // Multicast
  if (g[0] === 0x2001 && g[1] === 0x0db8) return true; // Dokumentation
  return false;
}

export function fetchPageText(url: string, opts: FetchOptions = {}): Promise<string> {
  return fetchPageTextWith(url, opts, isPrivateAddress);
}

/** Wie `fetchPageText`, aber mit austauschbarer Sperrprüfung (nur für Tests der übrigen Pfade). */
export async function fetchPageTextWith(
  url: string,
  opts: FetchOptions,
  blocked: (ip: string) => boolean,
): Promise<string> {
  const maxRedirects = opts.maxRedirects ?? 3;
  let current = url;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const res = await once(current, opts, blocked);
    if (res.redirect === undefined) return res.body;
    current = new URL(res.redirect, current).toString();
  }
  throw new Error("Zu viele Weiterleitungen");
}

function once(
  raw: string,
  opts: FetchOptions,
  blocked: (ip: string) => boolean,
): Promise<{ body: string; redirect?: string }> {
  let u: URL;
  try { u = new URL(raw); } catch { return Promise.reject(new Error("Ungültige URL")); }
  if (u.protocol !== "http:" && u.protocol !== "https:") return Promise.reject(new Error("Protokoll nicht erlaubt"));
  if (u.username || u.password) return Promise.reject(new Error("Zugangsdaten in der URL nicht erlaubt"));
  const host = u.hostname.replace(/^\[|\]$/g, "");
  // IP-Literale löst Node nicht auf, daher hier direkt prüfen.
  if (isIP(host) && blocked(host)) return Promise.reject(new Error("Zieladresse gesperrt"));

  const maxBytes = opts.maxBytes ?? 512 * 1024;
  const lookup = ((name: string, o: dns.LookupOptions, cb: (...a: unknown[]) => void) => {
    dns.lookup(name, { ...o, all: true }, (err, addrs) => {
      if (err) return cb(err);
      const list = addrs as dns.LookupAddress[];
      if (list.length === 0 || list.some((a) => blocked(a.address))) return cb(new Error("Zieladresse gesperrt"));
      return o.all ? cb(null, list) : cb(null, list[0].address, list[0].family);
    });
  }) as unknown as http.RequestOptions["lookup"];

  return new Promise((resolve, reject) => {
    const mod = u.protocol === "https:" ? https : http;
    const req = mod.request(
      u,
      {
        method: "GET",
        lookup,
        timeout: opts.timeoutMs ?? 8000,
        signal: AbortSignal.timeout(opts.timeoutMs ?? 8000),
        headers: { "User-Agent": "Mozilla/5.0 (compatible; reiseplaner-private/1.0)", Accept: "text/html,text/plain;q=0.8" },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400 && res.headers.location) {
          res.resume();
          return resolve({ body: "", redirect: res.headers.location });
        }
        const type = String(res.headers["content-type"] ?? "");
        if (status < 200 || status >= 300 || !/^(text\/|application\/xhtml)/i.test(type)) {
          res.resume();
          return resolve({ body: "" });
        }
        const chunks: Buffer[] = [];
        let size = 0;
        res.on("data", (c: Buffer) => {
          size += c.length;
          chunks.push(size > maxBytes ? c.subarray(0, c.length - (size - maxBytes)) : c);
          if (size >= maxBytes) { res.destroy(); resolve({ body: Buffer.concat(chunks).toString("utf8") }); }
        });
        res.on("end", () => resolve({ body: Buffer.concat(chunks).toString("utf8") }));
        res.on("error", (e) => (size >= maxBytes ? undefined : reject(e)));
      },
    );
    req.on("timeout", () => req.destroy(new Error("Zeitüberschreitung")));
    req.on("error", reject);
    req.end();
  });
}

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
