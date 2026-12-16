import { createTrip, getDb, listTrips } from "@/lib/db.ts";
import { fromSameOrigin, readJsonCapped } from "@/lib/http.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const json = (status: number, body: unknown) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export function GET() {
  return json(200, listTrips(getDb()));
}

export async function POST(req: Request) {
  if (!fromSameOrigin(req)) return json(403, { error: "Fremde Herkunft." });
  if (!(req.headers.get("content-type") ?? "").includes("application/json")) return json(415, { error: "JSON erwartet." });
  const body = await readJsonCapped(req, 4096);
  if (!body.ok) return json(body.status, { error: "Ungültige Anfrage." });
  const v = body.value as Record<string, unknown> | null;
  const name = typeof v?.name === "string" ? v.name.trim() : "";
  const destination = typeof v?.destination === "string" ? v.destination.trim() : "";
  if (!name || name.length > 80 || destination.length > 80) return json(400, { error: "Name (1 bis 80 Zeichen) erforderlich." });
  return json(201, createTrip(getDb(), name, destination || null));
}
