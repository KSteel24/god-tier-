import type { ImportOutcome } from "./data-source.ts";

const NONE = "Kein Ort erkannt. Füge einen Kartenlink, eine Zeile mit 📍 oder einen Text mit Ortsnamen ein.";

/** Zeilen für die Ergebnisanzeige nach einem Import. */
export function summarize(o: ImportOutcome): string[] {
  const lines: string[] = [];
  if (!o.ok && o.spots.length === 0) lines.push(o.error ?? (o.skipped.length === 0 ? NONE : "Nichts gespeichert."));
  const added = o.spots.filter((s) => !s.duplicate).map((s) => s.name);
  const known = o.spots.filter((s) => s.duplicate).map((s) => s.name);
  if (added.length) lines.push(`Gespeichert: ${added.join(", ")}`);
  if (known.length) lines.push(`Schon vorhanden: ${known.join(", ")}`);
  if (o.skipped.length) lines.push(`Nicht gefunden: ${o.skipped.map((s) => s.name).join(", ")}`);
  return lines;
}
