"use client";
import { CATEGORY_STYLE, FILTERS } from "@/lib/category-style.ts";
import { CATEGORY_LABEL, type Category } from "@/lib/types.ts";

interface Props {
  active: ReadonlySet<Category>;
  counts: Record<Category, number>;
  onToggle: (c: Category) => void;
}

/** Filter als Stempelkarten: gedrückt färbt sich die Karte in der Farbe der Kategorie. */
export default function CategoryFilter({ active, counts, onToggle }: Props) {
  return (
    <div
      role="group"
      aria-label="Kategorien filtern"
      className="no-scrollbar fixed inset-x-0 z-40 flex gap-2 overflow-x-auto px-3 pb-2"
      style={{ top: "calc(env(safe-area-inset-top) + 8px)" }}
    >
      {FILTERS.map((c) => {
        const on = active.has(c);
        const color = CATEGORY_STYLE[c].color;
        return (
          <button
            key={c}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(c)}
            style={on ? { background: color, borderColor: color, color: "#fff" } : { borderColor: color }}
            className={`flex h-11 shrink-0 items-center gap-1.5 rounded-xl border-2 px-3.5 text-[15px] font-semibold shadow-[0_3px_0_rgb(8_16_40/0.25)] transition-transform duration-150 active:translate-y-0.5 active:shadow-none ${
              on ? "-rotate-1" : "bg-surface text-ink"
            }`}
          >
            <span aria-hidden="true">{CATEGORY_STYLE[c].icon}</span>
            {CATEGORY_LABEL[c]}
            {counts[c] > 0 ? <span className="font-mono text-sm opacity-90">{counts[c]}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
