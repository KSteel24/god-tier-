"use client";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useRef } from "react";
import { CATEGORY_STYLE, dayColor } from "@/lib/category-style.ts";
import type { Spot } from "@/lib/types.ts";

interface Props {
  spots: Spot[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  onBackground: () => void;
  /** Tagesrouten als Linien (Reihenfolge = Besuchsreihenfolge). */
  routes: { day: number; points: [number, number][] }[];
  /** Wechselt beim Reisewechsel und beim ersten Laden: Karte passt sich dann den Spots an. */
  fitKey: string;
}

const icon = (spot: Spot, selected: boolean, fresh: boolean) => {
  const s = CATEGORY_STYLE[spot.category];
  const tilt = ((spot.id * 37) % 17) - 8; // jeder Stempel sitzt etwas anders
  // Nur feste Werte aus CATEGORY_STYLE und Zahlen im HTML, nie Nutzertext.
  return L.divIcon({
    className: "pin-wrap",
    html: `<span class="pin" data-selected="${selected}" data-new="${fresh}" style="--pin:${s.color};--tilt:${tilt}deg">${s.icon}</span>`,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
  });
};

export default function MapView({ spots, selectedId, onSelect, onBackground, routes, fitKey }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const routeLayer = useRef<L.LayerGroup | null>(null);
  const handlers = useRef({ onSelect, onBackground });
  const latest = useRef(spots);
  const seen = useRef<Set<number> | null>(null);
  handlers.current = { onSelect, onBackground };
  latest.current = spots;

  useEffect(() => {
    if (!host.current) return;
    const m = L.map(host.current, { zoomControl: false, attributionControl: false }).setView([50, 10], 4);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19 }).addTo(m);
    L.control
      .attribution({ position: "bottomright", prefix: false })
      .addAttribution('© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>-Mitwirkende')
      .addTo(m);
    routeLayer.current = L.layerGroup().addTo(m);
    layer.current = L.layerGroup().addTo(m);
    m.on("click", () => handlers.current.onBackground());
    map.current = m;
    return () => { m.remove(); map.current = null; layer.current = null; routeLayer.current = null; };
  }, []);

  useEffect(() => {
    const group = layer.current;
    if (!group) return;
    group.clearLayers();
    // Beim ersten Laden kein Aufschlag, danach schlagen nur neue Orte auf die Karte.
    const known = seen.current;
    for (const s of spots) {
      L.marker([s.lat, s.lon], { icon: icon(s, s.id === selectedId, known !== null && !known.has(s.id)), title: s.name, keyboard: true, riseOnHover: true })
        .on("click", (e) => { L.DomEvent.stopPropagation(e); handlers.current.onSelect(s.id); })
        .addTo(group);
    }
    seen.current = new Set([...(known ?? []), ...spots.map((s) => s.id)]);
  }, [spots, selectedId]);

  useEffect(() => {
    const group = routeLayer.current;
    if (!group) return;
    group.clearLayers();
    for (const r of routes) {
      L.polyline(r.points, { color: dayColor(r.day), weight: 5, opacity: 0.9, dashArray: "2 12", className: "route-line", interactive: false }).addTo(group);
    }
  }, [routes]);

  useEffect(() => {
    const m = map.current;
    const pts = latest.current;
    if (!m || pts.length === 0) return;
    m.fitBounds(L.latLngBounds(pts.map((s) => [s.lat, s.lon] as [number, number])), {
      paddingTopLeft: [40, 72], paddingBottomRight: [40, 200], maxZoom: 16,
    });
  }, [fitKey]);

  useEffect(() => {
    const m = map.current;
    const s = latest.current.find((x) => x.id === selectedId);
    if (m && s) m.panTo([s.lat, s.lon], { animate: true });
  }, [selectedId]);

  return <div ref={host} className="absolute inset-0 z-0 isolate" role="application" aria-label="Karte" />;
}
