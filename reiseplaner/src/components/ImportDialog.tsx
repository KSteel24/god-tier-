"use client";
import { useEffect, useRef, useState } from "react";
import type { ImportOutcome } from "@/lib/data-source.ts";
import { placeImportText } from "@/lib/clipboard-import.ts";
import { summarize } from "@/lib/import-summary.ts";

/** Aus der Zwischenablage vorbelegte Felder (untrusted: wird nur angezeigt und nach Prüfung durch Sir gespeichert). */
export interface PendingImport { key: number; url: string; place: string; city: string; tags: string[]; fromClipboard: boolean }

interface Props {
  onImport: (text: string) => Promise<ImportOutcome>;
  onClose: () => void;
  initial?: PendingImport | null;
  /** Liest die Zwischenablage (aus einem Tipp heraus) und liefert einen Hinweistext, wenn nichts übernommen wurde. */
  onClipboard: () => Promise<string | null>;
  note?: string | null;
}

export default function ImportDialog({ onImport, onClose, initial, onClipboard, note }: Props) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [lines, setLines] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [stamped, setStamped] = useState(0);
  const [link, setLink] = useState<string | null>(null);
  const [place, setPlace] = useState("");
  const [city, setCity] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [prefilled, setPrefilled] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { if (!initial) area.current?.focus(); }, [initial]);

  // Zwischenablage-Import: Link ins Link-Feld, Ort (oder bereinigter Titel) ins gelbe Namensfeld.
  useEffect(() => {
    if (!initial) return;
    setText(initial.url);
    setLink(initial.url);
    setPlace(initial.place);
    setCity(initial.city);
    setTags(initial.tags);
    setPrefilled(initial.fromClipboard);
    setLines(null);
    setFailed(false);
  }, [initial]);

  useEffect(() => { if (note) { setLines([note]); setFailed(true); } }, [note]);

  async function fromClipboard() {
    const n = await onClipboard();
    if (n) { setLines([n]); setFailed(true); setLink(null); }
  }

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

  async function run(input: string) {
    if (!input.trim() || busy) return;
    setBusy(true);
    try {
      const o = await onImport(input);
      setLines(summarize(o));
      setFailed(!o.ok);
      // Nur ein Link und kein Ort darin: die App darf fremde Seiten nicht lesen, also nach dem Namen fragen.
      const url = /https?:\/\/[^\s<>"']+/i.exec(input)?.[0] ?? null;
      setLink(!o.ok && o.spots.length === 0 ? url : null);
      if (!o.ok) setPrefilled(false);
      if (o.ok) { setText(""); setPlace(""); setCity(""); setStamped((n) => n + 1); }
    } catch (e) {
      setLines([e instanceof Error ? e.message : "Import fehlgeschlagen."]);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  const submit = () => run(text);
  const submitPlace = () => {
    if (!link) return;
    const t = placeImportText({ name: place, city, url: link, tags });
    if (t) void run(t);
  };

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
      <button type="button" onClick={() => void fromClipboard()}
        className="mt-4 min-h-14 w-full rounded-2xl bg-gold px-4 text-lg font-bold text-gold-ink shadow-[0_4px_0_rgb(8_16_40/0.3)] active:translate-y-1 active:shadow-none">
        Geteilten Link aus Zwischenablage importieren
      </button>
      <p className="mt-4 text-base text-muted">Link, Kartenlink oder Text mit Ortsnamen einfügen. Zeilen mit 📍 und Hashtags wie #bar werden erkannt.</p>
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
      {link ? (
        <div className="mt-4 rounded-2xl border-2 border-gold bg-surface p-4">
          <p className="font-display text-lg font-bold">Wie heißt der Ort im Video?</p>
          {prefilled ? <p className="mt-1 text-sm font-semibold text-accent">Aus der Zwischenablage vorbelegt. Bitte prüfen, dann speichern.</p> : null}
          <p className="mt-1 text-sm text-muted">Aus dem Link allein liest die App keinen Ort, denn sie darf fremde Seiten nicht öffnen. Tippe den Namen ein, der Link bleibt als Quelle am Ort.</p>
          <label className="mt-3 block text-sm text-muted">
            Ort
            <input value={place} onChange={(e) => setPlace(e.target.value)} maxLength={120} placeholder="z. B. Pastéis de Belém"
              className="mt-1 min-h-12 w-full rounded-xl border-2 border-line bg-bg px-3 text-base text-ink" />
          </label>
          <label className="mt-3 block text-sm text-muted">
            Stadt (hilft beim Finden, kann leer bleiben)
            <input value={city} onChange={(e) => setCity(e.target.value)} maxLength={80} placeholder="z. B. Lissabon"
              className="mt-1 min-h-12 w-full rounded-xl border-2 border-line bg-bg px-3 text-base text-ink" />
          </label>
          <button type="button" onClick={submitPlace} disabled={busy || !place.trim()}
            className="mt-3 min-h-12 w-full rounded-2xl bg-gold font-semibold text-gold-ink shadow-[0_3px_0_rgb(8_16_40/0.3)] disabled:opacity-50">
            Mit Link speichern
          </button>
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
