// Große Modelldateien liegen im KV in Teilen (Wertgrenze 25 MiB). Der Deploy legt
// `<name>.part0…` und `<name>.parts.json` ({size, parts}) ab; ohne Verzeichnis kommt die Datei am Stück.
export async function fetchChunked(url: string, fetchFn: typeof fetch = fetch): Promise<Uint8Array> {
  const dir = await fetchFn(`${url}.parts.json`);
  // Der Entwicklungsserver liefert für fehlende Pfade index.html mit 200: nur gültiges JSON zählt als Verzeichnis.
  const meta = dir.ok ? await dir.json().catch(() => null) as { size?: unknown; parts?: unknown } | null : null;
  if (!meta || typeof meta.parts !== 'number') {
    const whole = await fetchFn(url);
    if (!whole.ok) throw new Error(`Datei nicht ladbar: ${url} (${whole.status})`);
    return new Uint8Array(await whole.arrayBuffer());
  }
  const { size, parts } = meta as { size: number; parts: number };
  if (!Number.isInteger(parts) || parts < 1 || !Number.isFinite(size)) throw new Error(`Teileverzeichnis ungültig: ${url}`);
  const bufs: Uint8Array[] = [];
  for (let i = 0; i < parts; i++) {
    const r = await fetchFn(`${url}.part${i}`);
    if (!r.ok) throw new Error(`Teil ${i} fehlt: ${url} (${r.status})`);
    bufs.push(new Uint8Array(await r.arrayBuffer()));
  }
  const out = new Uint8Array(bufs.reduce((n, b) => n + b.byteLength, 0));
  if (out.byteLength !== size) throw new Error(`Größe stimmt nicht: ${url} (${out.byteLength} statt ${size})`);
  let at = 0;
  for (const b of bufs) { out.set(b, at); at += b.byteLength; }
  return out;
}
