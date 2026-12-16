import assert from 'node:assert/strict';

// Lädt ein Modul zur Laufzeit. Fehlt es oder eine Funktion, scheitert der Test mit Assertion statt mit Ladefehler.
export async function lazy(path, names = []) {
  const m = await import(path).catch(() => ({}));
  const out = { raw: m };
  for (const n of names) {
    out[n] = (...a) => {
      assert.equal(typeof m[n], 'function', `${n} fehlt in ${path}`);
      return m[n](...a);
    };
  }
  return out;
}
