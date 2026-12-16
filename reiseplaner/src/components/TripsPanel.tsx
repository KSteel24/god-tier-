"use client";
import { useState, type FormEvent } from "react";
import type { Trip } from "@/lib/types.ts";

interface Props {
  trips: Trip[];
  activeId: number | null;
  onSelect: (id: number) => void;
  onCreate: (name: string, destination: string) => Promise<void>;
}

const input = "min-h-11 w-full rounded-xl border border-line bg-surface-2 px-3 text-base text-ink";

export default function TripsPanel({ trips, activeId, onSelect, onCreate }: Props) {
  const [name, setName] = useState("");
  const [destination, setDestination] = useState("");
  const [busy, setBusy] = useState(false);
  const endpoint = typeof window === "undefined" ? "" : `${window.location.origin}/api/import-shortcut`;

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
      <h2 className="text-2xl font-bold">Reisen</h2>
      {trips.length === 0 ? <p className="mt-3 text-muted">Noch keine Reise. Lege unten eine an.</p> : null}
      <ul className="mt-3 space-y-2">
        {trips.map((t) => (
          <li key={t.id}>
            <button
              type="button"
              onClick={() => onSelect(t.id)}
              aria-pressed={t.id === activeId}
              className={`flex min-h-14 w-full flex-col justify-center rounded-2xl border px-4 py-2 text-left ${
                t.id === activeId ? "border-accent bg-surface ring-2 ring-accent" : "border-line bg-surface"
              }`}
            >
              <span className="text-base font-semibold">{t.name}</span>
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

      <section className="mt-6 rounded-2xl border border-line bg-surface p-4">
        <h3 className="text-lg font-semibold">Orte per Kurzbefehl hinzufügen</h3>
        <p className="mt-2 text-base text-muted">
          Kurzbefehle-App: Aktion „Inhalte von URL abrufen“, Methode POST, JSON mit url, text, imageBase64, tripId und
          Header <code>Authorization: Bearer &lt;IMPORT_TOKEN&gt;</code>.
        </p>
        <p className="mt-2 break-all rounded-lg bg-surface-2 p-2 font-mono text-sm select-all">{endpoint}</p>
      </section>
    </div>
  );
}
