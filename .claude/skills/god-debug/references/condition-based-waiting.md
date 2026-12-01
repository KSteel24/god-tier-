# Warten auf Bedingungen statt auf Zeit

## Überblick
Flackernde Tests raten oft beim Timing mit willkürlichen Verzögerungen. Das erzeugt Race Conditions: Tests bestehen auf schnellen Maschinen und scheitern unter Last oder in CI.

**Kernprinzip:** Auf die tatsächliche Bedingung warten, die einen interessiert, nicht auf eine Vermutung, wie lange etwas dauert.

## Wann einsetzen
Ablauf:
- Test nutzt setTimeout/sleep? Ja → Wird echtes Timing-Verhalten getestet? Ja → Dokumentieren, WARUM das Timeout nötig ist. Nein → Bedingungsbasiertes Warten verwenden.

**Einsetzen, wenn:**
- Tests willkürliche Verzögerungen haben (`setTimeout`, `sleep`, `time.sleep()`)
- Tests flackern (bestehen manchmal, scheitern unter Last)
- Tests bei paralleler Ausführung in ein Timeout laufen
- Auf das Ende asynchroner Operationen gewartet wird

**Nicht einsetzen, wenn:**
- Echtes Timing-Verhalten getestet wird (Debounce, Throttle-Intervalle)
- Bei willkürlichem Timeout immer dokumentieren, WARUM

## Kernmuster
```typescript
// ❌ BEFORE: Guessing at timing
await new Promise(r => setTimeout(r, 50));
const result = getResult();
expect(result).toBeDefined();

// ✅ AFTER: Waiting for condition
await waitFor(() => getResult() !== undefined);
const result = getResult();
expect(result).toBeDefined();
```

## Schnellmuster
| Szenario | Muster |
|---|---|
| Auf Ereignis warten | `waitFor(() => events.find(e => e.type === 'DONE'))` |
| Auf Zustand warten | `waitFor(() => machine.state === 'ready')` |
| Auf Anzahl warten | `waitFor(() => items.length >= 5)` |
| Auf Datei warten | `waitFor(() => fs.existsSync(path))` |
| Komplexe Bedingung | `waitFor(() => obj.ready && obj.value > 10)` |

## Umsetzung
Generische Abfragefunktion:
```typescript
async function waitFor<T>(
  condition: () => T | undefined | null | false,
  description: string,
  timeoutMs = 5000
): Promise<T> {
  const startTime = Date.now();

  while (true) {
    const result = condition();
    if (result) return result;

    if (Date.now() - startTime > timeoutMs) {
      throw new Error(`Timeout waiting for ${description} after ${timeoutMs}ms`);
    }

    await new Promise(r => setTimeout(r, 10)); // Poll every 10ms
  }
}
```
Kleine Hilfen schreiben (waitForEvent, waitForEventCount, waitForEventMatch), die eine Bedingung mit Timeout abfragen.

## Häufige Fehler
**❌ Zu schnell abfragen:** `setTimeout(check, 1)` verschwendet CPU.
**✅ Behebung:** Alle 10 ms abfragen.

**❌ Kein Timeout:** Endlosschleife, wenn die Bedingung nie eintritt.
**✅ Behebung:** Immer ein Timeout mit klarer Fehlermeldung einbauen.

**❌ Veraltete Daten:** Zustand vor der Schleife zwischenspeichern.
**✅ Behebung:** Den Getter innerhalb der Schleife aufrufen, um frische Daten zu erhalten.

## Wann ein willkürliches Timeout KORREKT ist
```typescript
// Tool ticks every 100ms - need 2 ticks to verify partial output
await waitForEvent(manager, 'TOOL_STARTED'); // First: wait for condition
await new Promise(r => setTimeout(r, 200));   // Then: wait for timed behavior
// 200ms = 2 ticks at 100ms intervals - documented and justified
```
**Anforderungen:**
1. Zuerst auf die auslösende Bedingung warten
2. Auf bekanntem Timing beruhen (nicht geraten)
3. Kommentar, der erklärt, WARUM

## Wirkung in der Praxis
Aus einer Debugging-Sitzung (2025-10-03):
- 15 flackernde Tests in 3 Dateien behoben
- Erfolgsquote: 60 % → 100 %
- Ausführungszeit: 40 % schneller
- Keine Race Conditions mehr
