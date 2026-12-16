import type { Category } from "./types.ts";

/** Marker-Farbe und Symbol je Kategorie (Emoji: keine Icon-Schrift, kein Fremdbild). */
export const CATEGORY_STYLE: Record<Category, { color: string; icon: string }> = {
  food: { color: "#c2410c", icon: "🍽️" },
  cafe: { color: "#8a5a2b", icon: "☕" },
  sights: { color: "#0f766e", icon: "🏛️" },
  bar: { color: "#6d28d9", icon: "🍸" },
  other: { color: "#57534e", icon: "📍" },
};

/** Kategorien, die als Filter erscheinen (Reihenfolge der Chips). */
export const FILTERS: Category[] = ["food", "cafe", "sights", "bar"];
