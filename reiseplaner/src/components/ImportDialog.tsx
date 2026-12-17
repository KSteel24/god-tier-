"use client";
import { useEffect, useRef, useState } from "react";
import type { ImportOutcome } from "@/lib/data-source.ts";
import { summarize } from "@/lib/import-summary.ts";

interface Props {
  onImport: (text: string) => Promise<ImportOutcome>;
  onClose: () => void;
}

export default function ImportDialog({ onImport, onClose }: Props) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [lines, setLines] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [stamped, setStamped] = useState(0);
  const area = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { area.current?.focus(); }, []);

  async function paste() {
    try {
      const t = await navigator.clipboard.readText();
      if (t) setText(t);
      else setLines(["Die Zwischenablage ist leer."]);
    } catch {
      setLines(["Zugriff auf die Zwischenablage nicht erlaubt. Halte im Feld gedrückt und wähle „Einfügen“."]);
      setFailed(true);
    }
  }

  async function submit() {
    if (!text.trim() || busy) return;
    setBusy(true);
    try {
      const o = await onImport(text);
      setLines(summarize(o));
      setFailed(!o.ok);
      if (o.ok) { setText(""); setStamped((n) => n + 1); }
    } catch (e) {
      setLines([e instanceof Error ? e.message : "Import fehlgeschlagen."]);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Orte hinzufügen"
      className="slide-up absolute inset-0 z-50 flex flex-col overflow-y-auto bg-bg px-4"
      style={{ paddingTop: "calc(env(safe-area-inset-top) + 16px)", paddingBottom: "calc(env(safe-area-inset-bottom) + 16px)" }}
    >
      <div className="flex items-center justify-between">
        <h2 className="font-display text-3xl font-bold">Orte hinzufügen</h2>
        <button type="button" onClick={onClose} className="min-h-11 rounded-xl px-3 font-semibold text-accent">Fertig</button>
      </div>
      <p className="mt-2 text-base text-muted">Link, Kartenlink oder Text mit Ortsnamen einfügen. Zeilen mit 📍 und Hashtags wie #bar werden erkannt.</p>
      <textarea
        ref={area}
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={20000}
        rows={8}
        aria-label="Text oder Link"
        className="mt-3 w-full flex-none rounded-2xl border-2 border-line bg-surface p-3 text-base text-ink"
      />
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => void paste()} className="min-h-12 flex-1 rounded-2xl border-2 border-line bg-surface font-semibold">
          Aus Zwischenablage einfügen
        </button>
        <button type="button" onClick={() => void submit()} disabled={busy || !text.trim()}
          className="min-h-12 flex-1 rounded-2xl bg-accent font-semibold text-accent-ink shadow-[0_3px_0_rgb(8_16_40/0.3)] disabled:opacity-50">
          {busy ? "Suche Orte …" : "Orte suchen"}
        </button>
      </div>
      {stamped > 0 && !failed ? (
        <div className="mt-5 flex justify-center" aria-hidden="true">
          <span key={stamped} className="rubber">Gespeichert</span>
        </div>
      ) : null}
      {lines ? (
        <ul role={failed ? "alert" : "status"} className="mt-4 space-y-1 rounded-2xl bg-surface p-4 text-base">
          {lines.map((l) => <li key={l}>{l}</li>)}
        </ul>
      ) : null}
    </div>
  );
}
