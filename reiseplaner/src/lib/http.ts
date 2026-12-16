export type JsonResult = { ok: true; value: unknown } | { ok: false; status: 400 | 413 };

/** Liest einen JSON-Body höchstens bis `max` Bytes, unabhängig von Content-Length. */
export async function readJsonCapped(req: Request, max: number): Promise<JsonResult> {
  const declared = Number(req.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > max) return { ok: false, status: 413 };
  const reader = req.body?.getReader();
  if (!reader) return { ok: false, status: 400 };
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel();
      return { ok: false, status: 413 };
    }
    chunks.push(value);
  }
  try {
    return { ok: true, value: JSON.parse(Buffer.concat(chunks).toString("utf8")) };
  } catch {
    return { ok: false, status: 400 };
  }
}

/** Schreibende UI-Routen: Browser-Anfragen von fremden Seiten (CSRF) ablehnen. */
export function fromSameOrigin(req: Request): boolean {
  const site = req.headers.get("sec-fetch-site");
  return site === null || site === "same-origin" || site === "none";
}
