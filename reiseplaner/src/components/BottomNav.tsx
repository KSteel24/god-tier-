"use client";

export type Tab = "map" | "trips";

const item = (active: boolean) =>
  `flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[13px] font-medium ${active ? "text-accent" : "text-muted"}`;

export default function BottomNav({ tab, onTab }: { tab: Tab; onTab: (t: Tab) => void }) {
  return (
    <nav
      aria-label="Hauptnavigation"
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-surface/95 backdrop-blur-md"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <button type="button" className={item(tab === "map")} aria-current={tab === "map" ? "page" : undefined} onClick={() => onTab("map")}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" />
        </svg>
        Karte
      </button>
      <button type="button" className={item(tab === "trips")} aria-current={tab === "trips" ? "page" : undefined} onClick={() => onTab("trips")}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="4" y="7" width="16" height="13" rx="2" /><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
        </svg>
        Reisen
      </button>
    </nav>
  );
}
