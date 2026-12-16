import type { Spot } from "./types.ts";

/** Apple Karten per URL-Schema (iOS öffnet die App direkt). */
export function appleMapsUrl(s: Pick<Spot, "name" | "lat" | "lon">): string {
  return `maps://?q=${encodeURIComponent(s.name)}&ll=${s.lat},${s.lon}`;
}

/** Google Maps Suche über Name und Adresse, funktioniert in App und Browser. */
export function googleMapsUrl(s: Pick<Spot, "name" | "address">): string {
  const query = [s.name, s.address].filter(Boolean).join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
