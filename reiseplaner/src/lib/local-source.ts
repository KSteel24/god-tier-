import { exportBackup, parseBackup } from "./backup.ts";
import type { DataSource, ImportOutcome, Kv } from "./data-source.ts";
import type { GeoHit } from "./geocode.ts";
import { runImport } from "./import.ts";
import { memoryStore, type MemoryStore } from "./memory-store.ts";
import { MAX_DAYS, MIN_DAYS, planDays } from "./route.ts";

export interface LocalDeps {
  geocode: (name: string, o: { hint?: string; destination?: string }) => Promise<GeoHit | null>;
}

/** Erster http(s)-Link im Text: wird als Quelle am Ort gespeichert (nie abgerufen). */
const firstUrl = (t: string): string | undefined => /https?:\/\/[^\s<>"']+/i.exec(t)?.[0];

/**
 * Lokaler Modus: Zustand im Speicher, als ein JSON-Dokument (Sicherungsformat) nach jeder Änderung in `kv`.
 * Schlägt das Schreiben fehl, bleibt der Zustand im Speicher erhalten und die Änderung meldet einen Fehler.
 */
export async function localSource(kv: Kv, deps: LocalDeps): Promise<DataSource> {
  const stored = await kv.get();
  let store: MemoryStore;
  if (stored === null) {
    store = memoryStore();
  } else {
    try {
      store = memoryStore(parseBackup(stored));
    } catch (e) {
      // Nichts überschreiben: der gespeicherte Inhalt bleibt für eine Rettung unverändert.
      throw new Error(`Gespeicherte Daten unlesbar: ${e instanceof Error ? e.message : "unbekannt"}`);
    }
  }

  const write = async (s: MemoryStore): Promise<void> => {
    try {
      await kv.set(exportBackup(s.snapshot()));
    } catch {
      throw new Error("Speichern auf dem Gerät fehlgeschlagen. Die Änderung ist nur vorläufig im Speicher.");
    }
  };
  const save = () => write(store);

  return {
    mode: "local",
    listTrips: () => store.listTrips(),
    listSpots: (tripId) => store.listSpots(tripId),
    async createTrip(name, destination) {
      const n = name.trim();
      if (!n || n.length > 120) throw new Error("Name erforderlich (höchstens 120 Zeichen).");
      const trip = await store.createTrip(n, destination.trim() || null);
      await save();
      return trip;
    },
    async optimize(tripId, days) {
      if (!Number.isInteger(days) || days < MIN_DAYS || days > MAX_DAYS) {
        throw new Error(`days muss eine Ganzzahl von ${MIN_DAYS} bis ${MAX_DAYS} sein.`);
      }
      if (!(await store.getTrip(tripId))) throw new Error("Reise nicht gefunden.");
      await store.applyPlan(tripId, planDays(await store.listSpots(tripId), days), days);
      await save();
      return store.listSpots(tripId);
    },
    async importText(text, tripId): Promise<ImportOutcome> {
      const r = await runImport(
        { text, ...(firstUrl(text) ? { url: firstUrl(text) } : {}), ...(tripId !== undefined ? { tripId } : {}) },
        { store, geocode: deps.geocode, fetchPage: async () => { throw new Error("offline"); }, llm: null },
      );
      await save(); // auch bei Misserfolg: eine Standardreise kann angelegt worden sein
      const b = r.body as {
        spots?: { name: string; duplicate: boolean }[];
        skipped?: { name: string; reason: string }[];
        error?: string;
      };
      return {
        ok: r.status === 200,
        ...(b.error ? { error: b.error } : {}),
        spots: (b.spots ?? []).map((s) => ({ name: s.name, duplicate: s.duplicate })),
        skipped: b.skipped ?? [],
      };
    },
    exportBackup: () => exportBackup(store.snapshot()),
    async restoreBackup(json) {
      const next = memoryStore(parseBackup(json)); // wirft bei jedem Fehler, bevor etwas geändert wird
      await write(next);
      store = next;
    },
  };
}
