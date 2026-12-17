"use client";
import { CATEGORY_STYLE } from "@/lib/category-style.ts";
import { appleMapsUrl, googleMapsUrl } from "@/lib/maplinks.ts";
import { CATEGORY_LABEL, type Spot } from "@/lib/types.ts";

interface Props {
  spot: Spot;
  selected: boolean;
  onSelect: () => void;
  /** Reihenfolge innerhalb der Gruppe: staffelt das Austeilen der Karten. */
  index?: number;
}

const btn =
  "flex min-h-11 flex-1 items-center justify-center rounded-xl bg-surface-2 px-3 text-[15px] font-semibold text-ink active:scale-[0.97] transition-transform";

export default function SpotCard({ spot, selected, onSelect, index = 0 }: Props) {
  const style = CATEGORY_STYLE[spot.category];
  const tilt = ((spot.id * 37) % 11) - 5;
  return (
    <li id={`spot-${spot.id}`} className="deal-in" style={{ ["--i" as string]: Math.min(index, 10) }}>
      <article
        className={`rounded-2xl p-3 transition-colors ${selected ? "bg-surface-2 shadow-[inset_4px_0_0_var(--stamp)]" : "bg-transparent"}`}
      >
        <button type="button" onClick={onSelect} aria-pressed={selected} className="flex w-full items-start gap-3 text-left">
          <span
            className="grid size-12 shrink-0 place-items-center rounded-full border-[3px] border-white text-xl shadow-[0_0_0_2px_var(--c),0_2px_6px_rgb(8_16_40/0.3)]"
            style={{ background: style.color, ["--c" as string]: style.color, transform: `rotate(${tilt}deg)` }}
            aria-hidden="true"
          >
            {style.icon}
          </span>
          <span className="min-w-0 flex-1">
            <span className="font-display block truncate text-[19px] font-bold leading-snug">{spot.name}</span>
            <span className="block text-sm text-muted">{CATEGORY_LABEL[spot.category]}</span>
            {spot.address ? <span className="mt-0.5 line-clamp-2 block text-sm text-muted">{spot.address}</span> : null}
          </span>
        </button>
        <div className="mt-3 flex items-center gap-2 pl-[60px]">
          <a href={appleMapsUrl(spot)} aria-label={`${spot.name} in Apple Karten öffnen`} className={btn}>
            Apple Karten
          </a>
          <a
            href={googleMapsUrl(spot)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${spot.name} in Google Maps öffnen`}
            className={btn}
          >
            Google Maps
          </a>
        </div>
        {spot.sourceUrl && /^https?:\/\//i.test(spot.sourceUrl) ? (
          <a
            href={spot.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 ml-[60px] flex min-h-11 items-center text-sm text-muted underline"
          >
            Quelle ansehen
          </a>
        ) : null}
      </article>
    </li>
  );
}
