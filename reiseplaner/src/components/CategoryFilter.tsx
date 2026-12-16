"use client";
import { CATEGORY_STYLE, FILTERS } from "@/lib/category-style.ts";
import { CATEGORY_LABEL, type Category } from "@/lib/types.ts";

interface Props {
  active: ReadonlySet<Category>;
  counts: Record<Category, number>;
  onToggle: (c: Category) => void;
}

export default function CategoryFilter({ active, counts, onToggle }: Props) {
  return (
    <div
      role="group"
      aria-label="Kategorien filtern"
      className="no-scrollbar fixed inset-x-0 z-40 flex gap-2 overflow-x-auto px-3 pb-1"
      style={{ top: "calc(env(safe-area-inset-top) + 8px)" }}
    >
      {FILTERS.map((c) => {
        const on = active.has(c);
        return (
          <button
            key={c}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(c)}
            className={`flex h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-[15px] font-medium shadow-md backdrop-blur-md ${
              on ? "border-accent bg-accent text-accent-ink" : "border-line bg-surface/90 text-ink"
            }`}
          >
            <span aria-hidden="true">{CATEGORY_STYLE[c].icon}</span>
            {CATEGORY_LABEL[c]}
            {counts[c] > 0 ? <span className="text-sm opacity-80">{counts[c]}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
