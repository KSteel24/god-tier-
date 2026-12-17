"use client";
import { useRef, useState, type FormEvent } from "react";
import type { Trip } from "@/lib/types.ts";

interface Props {
  trips: Trip[];
  activeId: number | null;
  onSelect: (id: number) => void;
  onCreate: (name: string, destination: string) => Promise<void>;
  local?: boolean;
  onExport?: () => string;
  onRestore?: (json: string) => Promise<void>;
}

const input = "min-h-11 w-full rounded-xl border border-line bg-surface-2 px-3 text-base text-ink";

export default function TripsPanel({ trips, activeId, onSelect, onCreate, local, onExport, onRestore }: Props) {
  const [name, setName] = useState("");
  const [destination, setDestination] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const endpoint = typeof window === "undefined" ? "" : `${window.location.origin}/api/import-shortcut`;

  function exportFile() {
    const url = URL.createObjectURL(new Blob([onExport?.() ?? ""], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `reiseplaner-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setMsg("Sicherung erstellt. Speichere sie in Dateien oder iCloud Drive.");
  }

  async function restoreFile(f: File | undefined) {
    if (!f || !onRestore) return;
    try {
      if (f.size > 10 * 1024 * 1024) throw new Error("Sicherung abgelehnt: Datei zu groß.");
      const json = await f.text();
      if (!window.confirm("Alle aktuellen Reisen und Orte werden durch die Sicherung ersetzt. Fortfahren?")) return;
      await onRestore(json);
      setMsg("Sicherung wiederhergestellt.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Wiederherstellung fehlgeschlagen.");
    } finally {
      if (file.current) file.current.value = "";
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    try {
      await onCreate(name.trim(), destination.trim());
      setName("");
      setDestination("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="absolute inset-0 z-20 overflow-y-auto bg-bg px-4"
      style={{ paddingTop: "calc(env(safe-area-inset-top) + 16px)", paddingBottom: "calc(var(--nav-total) + 16px)" }}
    >
      <h2 className="font-display text-3xl font-bold">Reisen</h2>
      {trips.length === 0 ? <p className="mt-3 text-muted">Noch keine Reise. Lege unten eine an.</p> : null}
      <ul className="mt-3 space-y-2">
        {trips.map((t) => (
          <li key={t.id}>
            <button
              type="button"
              onClick={() => onSelect(t.id)}
              aria-pressed={t.id === activeId}
              className={`flex min-h-14 w-full flex-col justify-center rounded-2xl border px-4 py-2 text-left ${
                t.id === activeId ? "border-accent bg-surface ring-2 ring-accent" : "border-transparent bg-surface"
              }`}
            >
              <span className="font-display text-lg font-bold">{t.name}</span>
              {t.destination ? <span className="text-sm text-muted">{t.destination}</span> : null}
            </button>
          </li>
        ))}
      </ul>

      <form onSubmit={submit} className="mt-6 space-y-3 rounded-2xl border border-line bg-surface p-4">
        <h3 className="text-lg font-semibold">Neue Reise</h3>
        <label className="block text-sm text-muted">
          Name
          <input className={`${input} mt-1`} value={name} maxLength={80} required onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="block text-sm text-muted">
          Reiseziel (hilft beim Finden der Orte)
          <input className={`${input} mt-1`} value={destination} maxLength={80} placeholder="z. B. Lissabon" onChange={(e) => setDestination(e.target.value)} />
        </label>
        <button
          type="submit"
          disabled={busy || !name.trim()}
          className="min-h-11 w-full rounded-xl bg-accent px-4 font-semibold text-accent-ink disabled:opacity-50"
        >
          Reise anlegen
        </button>
      </form>

      {local ? (
        <section className="mt-6 rounded-2xl border border-line bg-surface p-4">
          <h3 className="text-lg font-semibold">Sicherung</h3>
          <p className="mt-2 text-base text-muted">Alle Daten liegen nur auf diesem iPhone. Sichere sie regelmäßig als Datei.</p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={exportFile} className="min-h-11 flex-1 rounded-xl border border-line bg-surface-2 font-semibold">Sicherung speichern</button>
            <button type="button" onClick={() => file.current?.click()} className="min-h-11 flex-1 rounded-xl border border-line bg-surface-2 font-semibold">Wiederherstellen</button>
          </div>
          <input ref={file} type="file" accept="application/json,.json" className="hidden" aria-label="Sicherungsdatei" onChange={(e) => void restoreFile(e.target.files?.[0])} />
          {msg ? <p role="status" className="mt-3 text-base">{msg}</p> : null}
        </section>
      ) : (
  <section className="mt-6 rounded-2xl border border-line bg-surface p-4">
          <h3 className="text-lg font-semibold">Orte per Kurzbefehl hinzufügen</h3>
          <p className="mt-2 text-base text-muted">
            Kurzbefehle-App: Aktion „Inhalte von URL abrufen“, Methode POST, JSON mit url, text, imageBase64, tripId und
            Header <code>Authorization: Bearer &lt;IMPORT_TOKEN&gt;</code>.
          </p>
          <p className="mt-2 break-all rounded-lg bg-surface-2 p-2 font-mono text-sm select-all">{endpoint}</p>
        </section>
      )}
    </div>
  );
}
