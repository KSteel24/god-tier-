import type { Category } from "./types.ts";

/** Marker-Farbe und Symbol je Kategorie (Emoji: keine Icon-Schrift, kein Fremdbild). */
export const CATEGORY_STYLE: Record<Category, { color: string; icon: string }> = {
  food: { color: "#d9480f", icon: "🍽️" },
  cafe: { color: "#8a5a2b", icon: "☕" },
  sights: { color: "#0b7a75", icon: "🏛️" },
  bar: { color: "#6d3fd1", icon: "🍸" },
  other: { color: "#4a5875", icon: "📍" },
};

/** Kategorien, die als Filter erscheinen (Reihenfolge der Chips). */
export const FILTERS: Category[] = ["food", "cafe", "sights", "bar"];

/** Linienfarbe je Reisetag (zyklisch), unterscheidbar auch ohne Rot-Grün-Sicht. */
const DAY_COLORS = ["#2563eb", "#d97706", "#7c3aed", "#0891b2", "#be123c", "#4d7c0f", "#475569"];
export const dayColor = (day: number): string => DAY_COLORS[(day - 1) % DAY_COLORS.length];
