import { getDb } from "@/lib/db.ts";
import { fromSameOrigin, readJsonCapped } from "@/lib/http.ts";
import { sqliteStore } from "@/lib/sqlite-store.ts";
import { MAX_DAYS, MIN_DAYS, planDays } from "@/lib/route.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const json = (status: number, body: unknown) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Verteilt die Spots einer Reise nach Nähe auf Tage. Body: { tripId, days? } (days Standard: Tageszahl der Reise). */
export async function POST(req: Request) {
  if (!fromSameOrigin(req)) return json(403, { error: "Fremde Herkunft." });
  if (!(req.headers.get("content-type") ?? "").includes("application/json")) return json(415, { error: "JSON erwartet." });
  const body = await readJsonCapped(req, 1024);
  if (!body.ok) return json(body.status, { error: "Ungültige Anfrage." });
  const v = body.value as Record<string, unknown> | null;
  const tripId = Number(v?.tripId);
  if (!Number.isSafeInteger(tripId) || tripId < 1) return json(400, { error: "tripId erforderlich." });
  const store = sqliteStore(getDb());
  const trip = await store.getTrip(tripId);
  if (!trip) return json(404, { error: "Reise nicht gefunden." });
  const days = v?.days === undefined ? trip.days : v.days;
  if (typeof days !== "number" || !Number.isInteger(days) || days < MIN_DAYS || days > MAX_DAYS) {
    return json(400, { error: `days muss eine Ganzzahl von ${MIN_DAYS} bis ${MAX_DAYS} sein.` });
  }
  await store.applyPlan(tripId, planDays(await store.listSpots(tripId), days), days);
  return json(200, await store.listSpots(tripId));
}
