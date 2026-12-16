"use client";
import { CATEGORY_STYLE } from "@/lib/category-style.ts";
import { appleMapsUrl, googleMapsUrl } from "@/lib/maplinks.ts";
import { CATEGORY_LABEL, type Spot } from "@/lib/types.ts";

interface Props {
  spot: Spot;
  selected: boolean;
  onSelect: () => void;
}

const btn =
  "flex min-h-11 flex-1 items-center justify-center rounded-xl border border-line bg-surface-2 px-3 text-[15px] font-medium text-ink active:opacity-70";

export default function SpotCard({ spot, selected, onSelect }: Props) {
  const style = CATEGORY_STYLE[spot.category];
  return (
    <li id={`spot-${spot.id}`}>
      <article
        className={`rounded-2xl border bg-surface p-3 ${selected ? "border-accent ring-2 ring-accent" : "border-line"}`}
      >
        <button type="button" onClick={onSelect} aria-pressed={selected} className="flex w-full items-start gap-3 text-left">
          <span
            className="grid size-11 shrink-0 place-items-center rounded-full text-xl"
            style={{ background: style.color }}
            aria-hidden="true"
          >
            {style.icon}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-base font-semibold">{spot.name}</span>
            <span className="block text-sm text-muted">{CATEGORY_LABEL[spot.category]}</span>
            {spot.address ? <span className="mt-0.5 line-clamp-2 block text-sm text-muted">{spot.address}</span> : null}
          </span>
        </button>
        <div className="mt-3 flex items-center gap-2">
          <span className="text-sm text-muted">Öffnen in</span>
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
            className="mt-2 flex min-h-11 items-center text-sm text-muted underline"
          >
            Quelle ansehen
          </a>
        ) : null}
      </article>
    </li>
  );
}
