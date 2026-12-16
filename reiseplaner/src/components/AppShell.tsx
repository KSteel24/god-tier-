"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { dayColor } from "@/lib/category-style.ts";
import { MAX_DAYS, MIN_DAYS } from "@/lib/route.ts";
import { filterSpots, groupByDay } from "@/lib/spots-view.ts";
import type { Snap } from "@/lib/sheet.ts";
import { CATEGORIES, type Category, type Spot, type Trip } from "@/lib/types.ts";
import BottomNav, { type Tab } from "./BottomNav.tsx";
import BottomSheet from "./BottomSheet.tsx";
import CategoryFilter from "./CategoryFilter.tsx";
import SpotCard from "./SpotCard.tsx";
import TripsPanel from "./TripsPanel.tsx";

const MapView = dynamic(() => import("./MapView.tsx"), {
  ssr: false,
  loading: () => <div className="absolute inset-0 bg-surface-2" aria-hidden="true" />,
});

const STORE_KEY = "reiseplaner.trip";

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { credentials: "same-origin", cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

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

  const refresh = useCallback(async () => {
    try {
      const list = await getJson<Trip[]>("/api/trips");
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
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  useEffect(() => {
    if (tripId === null) { setSpots([]); return; }
    localStorage.setItem(STORE_KEY, String(tripId));
    let cancelled = false;
    getJson<Spot[]>(`/api/spots?tripId=${tripId}`)
      .then((s) => { if (!cancelled) { setSpots(s); setError(null); } })
      .catch(() => { if (!cancelled) setError("Orte konnten nicht geladen werden."); });
    return () => { cancelled = true; };
  }, [tripId]);

  // Nach einem Import per Kurzbefehl zurück in die App: neu laden.
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === "visible") void refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [refresh]);

  const reloadSpots = useCallback(async () => {
    await refresh();
    if (tripId !== null) setSpots(await getJson<Spot[]>(`/api/spots?tripId=${tripId}`).catch(() => spots));
  }, [refresh, tripId, spots]);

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
    if (tripId === null || spots.length === 0 || optimizing) return;
    if (spots.some((s) => s.day !== null) && !window.confirm("Die bestehende Tageszuordnung wird überschrieben. Fortfahren?")) return;
    setOptimizing(true);
    try {
      const res = await fetch("/api/optimize", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId, days }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setSpots((await res.json()) as Spot[]);
      setTrips((list) => list.map((t) => (t.id === tripId ? { ...t, days } : t)));
      setError(null);
    } catch {
      setError("Tagesroute konnte nicht berechnet werden.");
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
    const res = await fetch("/api/trips", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, destination }),
    });
    if (!res.ok) { setError("Reise konnte nicht angelegt werden."); return; }
    const created = (await res.json()) as Trip;
    await refresh();
    setTripId(created.id);
    setTab("map");
  }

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
            ) : trip === null ? (
              <div className="py-6 text-center">
                <p className="text-base text-muted">Noch keine Reise.</p>
                <button type="button" onClick={() => setTab("trips")} className="mt-3 min-h-11 rounded-xl bg-accent px-5 font-semibold text-accent-ink">
                  Reise anlegen
                </button>
              </div>
            ) : visible.length === 0 ? (
              <p className="py-6 text-center text-base text-muted">
                {spots.length === 0
                  ? "Noch keine Orte. Teile einen Link, Text oder Screenshot über den Kurzbefehl."
                  : "Keine Orte in dieser Auswahl."}
              </p>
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
                <section key={g.label} className="mb-4" aria-label={g.label}>
                  <h3 className="sticky top-0 flex items-center gap-2 bg-surface py-2 text-sm font-semibold tracking-wide text-muted uppercase">
                    {g.day !== null ? <span aria-hidden="true" className="inline-block h-1.5 w-5 rounded-full" style={{ background: dayColor(g.day) }} /> : null}
                    {g.label}
                    {g.km !== null && g.spots.length > 1 ? <span className="font-normal normal-case">· {g.km.toLocaleString("de-DE")} km</span> : null}
                  </h3>
                  <ul className="space-y-2">
                    {g.spots.map((s) => (
                      <SpotCard key={s.id} spot={s} selected={s.id === selected} onSelect={() => select(s.id)} />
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
        />
      )}

      <BottomNav tab={tab} onTab={setTab} />
    </div>
  );
}
