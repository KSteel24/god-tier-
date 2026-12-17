"use client";
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { snapTarget, SNAPS, type Snap } from "@/lib/sheet.ts";

const PEEK = 78; // Griff plus Kopfzeile
const HALF = 0.55; // Anteil der Vollhöhe

interface Props {
  snap: Snap;
  onSnap: (s: Snap) => void;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}

export default function BottomSheet({ snap, onSnap, title, subtitle, actions, children }: Props) {
  const root = useRef<HTMLElement>(null);
  const [fullH, setFullH] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);
  const suppress = useRef(false);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setFullH(el.offsetHeight));
    ro.observe(el);
    setFullH(el.offsetHeight);
    return () => ro.disconnect();
  }, []);

  const visible = (s: Snap) => (s === "peek" ? PEEK : s === "half" ? Math.round(fullH * HALF) : fullH);
  const base = Math.max(0, fullH - visible(snap));
  const y = Math.min(Math.max(0, fullH - PEEK * 0.8), Math.max(0, base + (drag ?? 0)));

  // Attribution der Karte bleibt über dem Sheet sichtbar.
  useEffect(() => {
    const px = Math.min(visible(snap), Math.round(window.innerHeight * 0.55));
    document.documentElement.style.setProperty("--sheet-visible", `calc(var(--nav-total) + ${px}px)`);
    return () => { document.documentElement.style.removeProperty("--sheet-visible"); };
  });

  // Bewegung und Ende hängen am window: so bleibt die Geste auch bei schnellem Wischen
  // oder mit der Maus erhalten, wenn der Zeiger den Griff verlässt (Touch fängt implizit).
  const down = (e: PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const { pointerId } = e;
    const startY = e.clientY;
    const startSnap = snap;
    let moved = false;
    let samples = [{ y: startY, t: e.timeStamp }];

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
    };
    const onMove = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      const dy = ev.clientY - startY;
      if (!moved) {
        if (Math.abs(dy) < 8) return;
        moved = true;
      }
      samples = [...samples.slice(-4), { y: ev.clientY, t: ev.timeStamp }];
      setDrag(dy);
    };
    const finish = (ev: globalThis.PointerEvent, cancelled: boolean) => {
      if (ev.pointerId !== pointerId) return;
      cleanup();
      if (!moved) return;
      suppress.current = true;
      setTimeout(() => { suppress.current = false; }, 60);
      setDrag(null);
      if (cancelled) return;
      const a = samples[0];
      const b = samples[samples.length - 1];
      const v = b.t > a.t ? (b.y - a.y) / (b.t - a.t) : 0;
      onSnap(snapTarget(startSnap, ev.clientY - startY, v));
    };
    const onUp = (ev: globalThis.PointerEvent) => finish(ev, false);
    const onCancel = (ev: globalThis.PointerEvent) => finish(ev, true);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
  };

  const handlers = { onPointerDown: down };
  const cycle = () => onSnap(SNAPS[(SNAPS.indexOf(snap) + 1) % SNAPS.length]);
  const scrollable = snap === "full";

  return (
    // Der äußere Rahmen schneidet das Sheet an der Oberkante der Navigation ab.
    <div className="pointer-events-none fixed inset-x-0 top-0 z-30 overflow-hidden" style={{ bottom: "var(--nav-total)" }}>
    <section
      ref={root}
      aria-label="Tagesliste"
      onClickCapture={(e) => { if (suppress.current) { e.stopPropagation(); e.preventDefault(); } }}
      className="pointer-events-auto absolute inset-x-0 bottom-0 flex flex-col overflow-hidden rounded-t-[28px] bg-surface shadow-[0_-8px_32px_rgb(8_16_40/0.28)]"
      style={{
        height: "calc(100dvh - env(safe-area-inset-top) - 72px - var(--nav-total))",
        transform: `translateY(${y}px)`,
        transition: drag === null ? "transform 280ms cubic-bezier(0.2, 0.8, 0.2, 1)" : "none",
        visibility: fullH === 0 ? "hidden" : "visible",
      }}
    >
      <div {...handlers} className="shrink-0 select-none" style={{ touchAction: "none" }}>
        <div className="airmail" aria-hidden="true" />
        <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-line" aria-hidden="true" />
        <div className="flex min-h-[56px] items-center gap-2 px-4">
          <div className="min-w-0 flex-1">
            <h2 className="font-display truncate text-[22px] font-bold leading-tight">{title}</h2>
            {subtitle ? <p className="truncate text-sm text-muted">{subtitle}</p> : null}
          </div>
          {actions}
          <button
            type="button"
            onClick={cycle}
            aria-expanded={snap !== "peek"}
            aria-label={snap === "full" ? "Liste verkleinern" : "Liste vergrößern"}
            className="grid size-11 place-items-center rounded-full text-ink active:bg-surface-2"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
              style={{ transform: snap === "full" ? "rotate(180deg)" : undefined }}>
              <path d="M6 15l6-6 6 6" />
            </svg>
          </button>
        </div>
      </div>
      <div
        {...(scrollable ? {} : handlers)}
        inert={snap === "peek"}
        className={`min-h-0 flex-1 px-4 pb-4 ${scrollable ? "overflow-y-auto overscroll-contain" : "overflow-hidden"}`}
        style={{
          touchAction: scrollable ? "pan-y" : "none",
          // Im Peek-Zustand nichts vom Inhalt zeigen (auch kein Anschnitt unter der Kopfzeile).
          visibility: snap === "peek" ? "hidden" : "visible",
          transition: `visibility 0s linear ${snap === "peek" ? "280ms" : "0s"}`,
        }}
      >
        {children}
        <p className="pt-3 text-center text-sm text-muted">Kartendaten © OpenStreetMap-Mitwirkende</p>
      </div>
    </section>
    </div>
  );
}
