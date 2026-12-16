import { checkBearer } from "@/lib/auth.ts";
import { defaultDeps } from "@/lib/deps.ts";
import { readJsonCapped } from "@/lib/http.ts";
import { runImport } from "@/lib/import.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 8 MB Bild als Base64 (~10,7 MB) plus Text und URL.
const MAX_BODY = 12 * 1024 * 1024;

const json = (status: number, body: object, headers?: HeadersInit) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });

/** Webhook für iOS-Kurzbefehle: Authorization: Bearer <IMPORT_TOKEN>, Body { url, text, imageBase64, tripId }. */
export async function POST(req: Request) {
  const token = process.env.IMPORT_TOKEN ?? "";
  if (!token) return json(503, { error: "IMPORT_TOKEN ist auf dem Server nicht gesetzt." });
  if (!checkBearer(req.headers.get("authorization"), token)) {
    return json(401, { error: "Nicht autorisiert." }, { "WWW-Authenticate": "Bearer" });
  }
  const body = await readJsonCapped(req, MAX_BODY);
  if (!body.ok) return json(body.status, { error: body.status === 413 ? "Anfrage zu groß." : "Ungültiges JSON." });
  const result = await runImport(body.value, defaultDeps());
  return json(result.status, result.body);
}
