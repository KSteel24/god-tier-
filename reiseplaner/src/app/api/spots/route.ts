import { getDb, getTrip, listSpots } from "@/lib/db.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("tripId") ?? "";
  const tripId = /^\d+$/.test(raw) ? Number(raw) : NaN;
  const headers = { "Cache-Control": "no-store" };
  if (!Number.isSafeInteger(tripId)) return Response.json({ error: "tripId erforderlich." }, { status: 400, headers });
  const db = getDb();
  if (!getTrip(db, tripId)) return Response.json({ error: "Reise nicht gefunden." }, { status: 404, headers });
  return Response.json(listSpots(db, tripId), { headers });
}
