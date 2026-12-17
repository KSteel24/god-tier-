"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { dayColor } from "@/lib/category-style.ts";
import type { DataSource } from "@/lib/data-source.ts";
import { openSource } from "@/lib/source.ts";
import { MAX_DAYS, MIN_DAYS } from "@/lib/route.ts";
import { filterSpots, groupByDay } from "@/lib/spots-view.ts";
import type { Snap } from "@/lib/sheet.ts";
import { CATEGORIES, type Category, type Spot, type Trip } from "@/lib/types.ts";
import BottomNav, { type Tab } from "./BottomNav.tsx";
import BottomSheet from "./BottomSheet.tsx";
import CategoryFilter from "./CategoryFilter.tsx";
import { guessPlace, parseTravelImport } from "@/lib/clipboard-import.ts";
import ImportDialog, { type PendingImport } from "./ImportDialog.tsx";
import SpotCard from "./SpotCard.tsx";
import TripsPanel from "./TripsPanel.tsx";

const MapView = dynamic(() => import("./MapView.tsx"), {
  ssr: false,
  loading: () => <div className="absolute inset-0 bg-surface-2" aria-hidden="true" />,
});

const STORE_KEY = "reiseplaner.trip";

export default function AppShell() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [tripId, setTripId] = useState<number | null>(null);
  const [spots, setSpots] = useState<Spot[]>([]);
  const [active, setActive] = useState<ReadonlySet<Category>>(new Set());
  const [selected, setSelected] = useState<number | null>(null);
  const [snap, setSnap] = useState<Snap>("peek");
  const [tab, setTab] = useState<Tab>("map");
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [days, setDays] = useState(3);
  const [optimizing, setOptimizing] = useState(false);
  const [source, setSource] = useState<DataSource | null>(null);
  const [importing, setImporting] = useState(false);
  const [pending, setPending] = useState<PendingImport | null>(null);
  const [clipNote, setClipNote] = useState<string | null>(null);
  const lastClip = useRef("");
  const lastCheck = useRef(0);

  useEffect(() => {
    openSource().then(setSource, (e: unknown) => {
      setError(e instanceof Error ? e.message : "Daten konnten nicht geladen werden.");
      setLoaded(true);
    });
  }, []);

  const refresh = useCallback(async () => {
    if (!source) return;
    try {
      const list = await source.listTrips();
      setTrips(list);
      setTripId((cur) => {
        const stored = Number(localStorage.getItem(STORE_KEY));
        const pick = [cur, stored].find((id) => id && list.some((t) => t.id === id));
        return pick ?? list[0]?.id ?? null;
      });
      setError(null);
    } catch {
      setError("Daten konnten nicht geladen werden.");
    } finally {
      setLoaded(true);
    }
  }, [source]);

  useEffect(() => { void refresh(); }, [refresh]);

  useEffect(() => {
    if (tripId === null || !source) { setSpots([]); return; }
    localStorage.setItem(STORE_KEY, String(tripId));
    let cancelled = false;
    source.listSpots(tripId)
      .then((s) => { if (!cancelled) { setSpots(s); setError(null); } })
      .catch(() => { if (!cancelled) setError("Orte konnten nicht geladen werden."); });
    return () => { cancelled = true; };
  }, [tripId, source]);

  // Nach einem Import per Kurzbefehl zurück in die App: neu laden.
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === "visible") void refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [refresh]);

  const reloadSpots = useCallback(async () => {
    await refresh();
    if (tripId !== null && source) setSpots(await source.listSpots(tripId).catch(() => spots));
  }, [refresh, tripId, spots, source]);

  const visible = useMemo(() => filterSpots(spots, active), [spots, active]);
  const groups = useMemo(() => groupByDay(visible), [visible]);
  const counts = useMemo(() => {
    const c = Object.fromEntries(CATEGORIES.map((k) => [k, 0])) as Record<Category, number>;
    for (const s of spots) c[s.category]++;
    return c;
  }, [spots]);
  const trip = trips.find((t) => t.id === tripId) ?? null;
  const tripDays = trip?.days;
  useEffect(() => { if (tripDays) setDays(tripDays); }, [tripId, tripDays]);
  const routes = useMemo(
    () => groups.filter((g) => g.day !== null && g.spots.length > 1)
      .map((g) => ({ day: g.day as number, points: g.spots.map((s) => [s.lat, s.lon] as [number, number]) })),
    [groups],
  );

  async function optimize() {
    if (!source || tripId === null || spots.length === 0 || optimizing) return;
    if (spots.some((s) => s.day !== null) && !window.confirm("Die bestehende Tageszuordnung wird überschrieben. Fortfahren?")) return;
    setOptimizing(true);
    try {
      setSpots(await source.optimize(tripId, days));
      setTrips((list) => list.map((t) => (t.id === tripId ? { ...t, days } : t)));
      setError(null);
    } catch (e) {
      setError(source.mode === "local" && e instanceof Error && e.message.startsWith("Speichern") ? e.message : "Tagesroute konnte nicht berechnet werden.");
    } finally {
      setOptimizing(false);
    }
  }

  const toggle = (c: Category) =>
    setActive((cur) => { const n = new Set(cur); if (!n.delete(c)) n.add(c); return n; });

  const select = (id: number) => {
    setSelected(id);
    setSnap((s) => (s === "peek" ? "half" : s));
    requestAnimationFrame(() => document.getElementById(`spot-${id}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
  };

  async function createTrip(name: string, destination: string) {
    if (!source) return;
    let created: Trip;
    try {
      created = await source.createTrip(name, destination);
    } catch (e) {
      setError(e instanceof Error && e.message.startsWith("Speichern") ? e.message : "Reise konnte nicht angelegt werden.");
      return;
    }
    await refresh();
    setTripId(created.id);
    setTab("map");
  }

  const local = source?.mode === "local";

  /**
   * Liest die Zwischenablage. manual = aus einem Tipp heraus (immer erlaubt, meldet Gründe),
   * sonst automatisch beim Öffnen oder Zurückkehren (still, höchstens alle 4 s, jeden Inhalt nur einmal).
   * Es wird nie automatisch gespeichert: der Inhalt füllt nur die Felder vor.
   */
  const checkClipboard = useCallback(async (manual: boolean): Promise<string | null> => {
    if (!manual) {
      if (Date.now() - lastCheck.current < 4000) return null;
      lastCheck.current = Date.now();
    }
    let text: string;
    try {
      text = await navigator.clipboard.readText();
    } catch {
      return manual ? "Zugriff auf die Zwischenablage nicht erlaubt. Tippe auf „Einfügen“, wenn iOS fragt, oder füge den Text unten ein." : null;
    }
    const parsed = parseTravelImport(text);
    if (!parsed) {
      return manual ? "In der Zwischenablage liegt kein Reiseplaner-Import. Teile ein Video mit dem Kurzbefehl und tippe dann hier erneut." : null;
    }
    if (!manual && text === lastClip.current) return null;
    lastClip.current = text;
    const g = guessPlace(parsed.title, parsed.raw);
    setPending({ key: Date.now(), url: parsed.url, place: g.place ?? g.title, city: g.city ?? "", tags: g.tags, fromClipboard: true });
    setClipNote(null);
    setImporting(true);
    return null;
  }, []);

  const importFromClipboard = async () => {
    const note = await checkClipboard(true);
    if (note) { setClipNote(note); setImporting(true); }
  };

  // Beim Öffnen und bei Rückkehr in den Fokus (visibilitychange und focus) nachsehen.
  useEffect(() => {
    if (!local || !loaded) return;
    const check = () => { if (document.visibilityState === "visible") void checkClipboard(false); };
    check();
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => { document.removeEventListener("visibilitychange", check); window.removeEventListener("focus", check); };
  }, [local, loaded, checkClipboard]);

  async function importText(text: string) {
    if (!source?.importText) throw new Error("Import ist nur im lokalen Modus verfügbar.");
    try {
      return await source.importText(text, tripId ?? undefined);
    } finally {
      await reloadSpots(); // auch nach Schreibfehler zeigt die App den Zustand im Speicher
    }
  }

  async function restore(json: string) {
    if (!source?.restoreBackup) return;
    await source.restoreBackup(json);
    setSelected(null);
    await reloadSpots();
  }

  const emptySteps = (
                <div className="py-4">
                  <p className="font-display text-2xl font-bold leading-tight">Dein erster Stempel wartet.</p>
                  <ol className="mt-4 space-y-3 text-base">
                    {["Kopiere in TikTok, Instagram oder Safari einen Link oder Text mit einem Ortsnamen.", "Tippe unten auf das gelbe Plus.", "Füge den Text ein. Der Ort landet als Stempel auf der Karte."].map((t, i) => (
                      <li key={t} className="flex items-start gap-3">
                        <span className="font-mono grid size-8 shrink-0 place-items-center rounded-full bg-accent font-bold text-accent-ink" aria-hidden="true">{i + 1}</span>
                        <span className="pt-0.5">{t}</span>
                      </li>
                    ))}
                  </ol>
                  <button type="button" onClick={() => void importFromClipboard()}
                    className="mt-5 min-h-14 w-full rounded-2xl bg-gold px-4 text-lg font-bold text-gold-ink shadow-[0_4px_0_rgb(8_16_40/0.3)] active:translate-y-1 active:shadow-none">
                    Geteilten Link aus Zwischenablage importieren
                  </button>
                </div>
  );

  const subtitle = trip
    ? `${trip.destination ? `${trip.destination} · ` : ""}${visible.length} ${visible.length === 1 ? "Ort" : "Orte"}`
    : undefined;

  return (
    <div className="absolute inset-0 overflow-hidden">
      <MapView
        spots={visible}
        selectedId={selected}
        onSelect={select}
        routes={routes}
        onBackground={() => { setSelected(null); setSnap((s) => (s === "full" ? "half" : s)); }}
        fitKey={`${tripId}:${spots.length === 0 ? "leer" : "voll"}`}
      />

      {tab === "map" ? (
        <>
          <CategoryFilter active={active} counts={counts} onToggle={toggle} />
          <BottomSheet
            snap={snap}
            onSnap={setSnap}
            title={trip?.name ?? "Keine Reise"}
            subtitle={subtitle}
            actions={
              <button
                type="button"
                onClick={() => void reloadSpots()}
                aria-label="Aktualisieren"
                className="grid size-11 place-items-center rounded-full text-ink active:bg-surface-2"
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M20 11a8 8 0 1 0-2.3 5.7" /><path d="M20 4v7h-7" />
                </svg>
              </button>
            }
          >
            {error ? (
              <p role="alert" className="mb-3 rounded-xl border border-accent p-3 text-base">
                {error}{" "}
                <button type="button" className="min-h-11 underline" onClick={() => void refresh()}>Erneut versuchen</button>
              </p>
            ) : null}
            {!loaded ? (
              <p className="py-6 text-center text-muted">Lade …</p>
            ) : trip === null && local ? (
              emptySteps
            ) : trip === null ? (
              <div className="py-6 text-center">
                <p className="text-base text-muted">Noch keine Reise.</p>
                <button type="button" onClick={() => setTab("trips")} className="mt-3 min-h-11 rounded-xl bg-accent px-5 font-semibold text-accent-ink">
                  Reise anlegen
                </button>
              </div>
            ) : visible.length === 0 ? (
              spots.length > 0 ? (
                <p className="py-6 text-center text-base text-muted">Keine Orte in dieser Auswahl.</p>
              ) : local ? (
                emptySteps
              ) : (
                <p className="py-6 text-center text-base text-muted">Noch keine Orte. Teile einen Link, Text oder Screenshot über den Kurzbefehl.</p>
              )
            ) : (
              <>
              {spots.length > 0 ? (
                <div className="mb-3 flex items-center gap-2 rounded-2xl border border-line bg-surface-2 p-2">
                  <div role="group" aria-label="Anzahl Tage" className="flex items-center">
                    <button type="button" aria-label="Einen Tag weniger" disabled={days <= MIN_DAYS} onClick={() => setDays((d) => Math.max(MIN_DAYS, d - 1))}
                      className="grid size-11 place-items-center rounded-full text-2xl text-ink disabled:opacity-40 active:bg-surface">−</button>
                    <span aria-live="polite" className="min-w-[4.5rem] text-center text-base font-semibold">{days} {days === 1 ? "Tag" : "Tage"}</span>
                    <button type="button" aria-label="Einen Tag mehr" disabled={days >= MAX_DAYS} onClick={() => setDays((d) => Math.min(MAX_DAYS, d + 1))}
                      className="grid size-11 place-items-center rounded-full text-2xl text-ink disabled:opacity-40 active:bg-surface">+</button>
                  </div>
                  <button type="button" onClick={() => void optimize()} disabled={optimizing}
                    className="min-h-11 flex-1 rounded-xl bg-accent px-3 font-semibold text-accent-ink disabled:opacity-50">
                    {optimizing ? "Berechne …" : "Tagesroute optimieren"}
                  </button>
                </div>
              ) : null}
              {groups.map((g) => (
                <section key={g.label} className="mb-5" aria-label={g.label}>
                  {g.day !== null ? (
                    <h3 className="ticket sticky top-0 z-10 mb-1" style={{ ["--day" as string]: dayColor(g.day) }}>
                      <span className="ticket-stub" aria-hidden="true"><span><small>Tag</small>{g.day}</span></span>
                      <span className="ticket-body">
                        <span className="sr-only">{g.label}, </span>
                        <span className="font-display text-lg font-bold">{g.spots.length} {g.spots.length === 1 ? "Ort" : "Orte"}</span>
                        {g.km !== null && g.spots.length > 1 ? <span className="font-mono text-base font-semibold">{g.km.toLocaleString("de-DE")} km</span> : null}
                      </span>
                    </h3>
                  ) : (
                    <h3 className="font-display sticky top-0 z-10 bg-surface py-2 text-lg font-bold">{g.label}</h3>
                  )}
                  <ul className="space-y-1">
                    {g.spots.map((s, i) => (
                      <SpotCard key={s.id} spot={s} index={i} selected={s.id === selected} onSelect={() => select(s.id)} />
                    ))}
                  </ul>
                </section>
              ))}
              </>
            )}
          </BottomSheet>
        </>
      ) : (
        <TripsPanel
          trips={trips}
          activeId={tripId}
          onSelect={(id) => { setTripId(id); setSelected(null); setTab("map"); }}
          onCreate={createTrip}
          local={local}
          onExport={() => source?.exportBackup?.() ?? ""}
          onRestore={restore}
        />
      )}
      {importing && local ? (
        <ImportDialog
          onImport={importText}
          onClose={() => { setImporting(false); setPending(null); setClipNote(null); }}
          initial={pending}
          note={clipNote}
          onClipboard={() => checkClipboard(true)}
        />
      ) : null}

      <BottomNav tab={tab} onTab={setTab} onAdd={local ? () => { setPending(null); setClipNote(null); setImporting(true); } : undefined} hint={local && loaded && spots.length === 0} />
    </div>
  );
}
