export const CATEGORIES = ["food", "cafe", "sights", "bar", "other"] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABEL: Record<Category, string> = {
  food: "Essen",
  cafe: "Café",
  sights: "Sightseeing",
  bar: "Bar",
  other: "Sonstiges",
};

export interface Trip {
  id: number;
  name: string;
  destination: string | null;
  days: number;
  createdAt: string;
}

export interface Spot {
  id: number;
  tripId: number;
  name: string;
  category: Category;
  lat: number;
  lon: number;
  address: string | null;
  osmType: string | null;
  osmId: number | null;
  sourceUrl: string | null;
  note: string | null;
  day: number | null;
  position: number;
  createdAt: string;
}

export interface NewSpot {
  tripId: number;
  name: string;
  category: Category;
  lat: number;
  lon: number;
  address?: string | null;
  osmType?: string | null;
  osmId?: number | null;
  sourceUrl?: string | null;
  note?: string | null;
}

export const isCategory = (v: unknown): v is Category =>
  typeof v === "string" && (CATEGORIES as readonly string[]).includes(v);
