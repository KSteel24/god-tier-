# Beispiele (TypeScript)

## ROT: gut
```typescript
test('retries failed operations 3 times', async () => {
  let attempts = 0;
  const operation = () => {
    attempts++;
    if (attempts < 3) throw new Error('fail');
    return 'success';
  };

  const result = await retryOperation(operation);

  expect(result).toBe('success');
  expect(attempts).toBe(3);
});
```
Klarer Name, prüft echtes Verhalten, eine Sache.

## ROT: schlecht
```typescript
test('retry works', async () => {
  const mock = jest.fn()
    .mockRejectedValueOnce(new Error())
    .mockRejectedValueOnce(new Error())
    .mockResolvedValueOnce('success');
  await retryOperation(mock);
  expect(mock).toHaveBeenCalledTimes(3);
});
```
Vager Name, prüft den Mock statt den Code.

## GRÜN: gut
```typescript
async function retryOperation<T>(fn: () => Promise<T>): Promise<T> {
  for (let i = 0; i < 3; i++) {
    try {
      return await fn();
    } catch (e) {
      if (i === 2) throw e;
    }
  }
  throw new Error('unreachable');
}
```
Gerade genug, um zu bestehen.

## GRÜN: schlecht
```typescript
async function retryOperation<T>(
  fn: () => Promise<T>,
  options?: {
    maxRetries?: number;
    backoff?: 'linear' | 'exponential';
    onRetry?: (attempt: number) => void;
  }
): Promise<T> {
  // YAGNI
}
```
Überkonstruiert.

## Beispiel Fehlerbehebung: leere E-Mail wird akzeptiert
**ROT**
```typescript
test('rejects empty email', async () => {
  const result = await submitForm({ email: '' });
  expect(result.error).toBe('Email required');
});
```
**ROT prüfen**
```bash
$ npm test
FAIL: expected 'Email required', got undefined
```
**GRÜN**
```typescript
function submitForm(data: FormData) {
  if (!data.email?.trim()) {
    return { error: 'Email required' };
  }
  // ...
}
```
**GRÜN prüfen**
```bash
$ npm test
PASS
```
**REFACTOR**
Validierung für mehrere Felder herausziehen, falls nötig.

## Aufzeichnung mit tdd_gate.py (Beispielablauf)
```bash
python3 scripts/tdd_gate.py red 1 --kind fail --label "rejects empty email"
python3 scripts/tdd_gate.py green 0
python3 scripts/tdd_gate.py suite 0
python3 scripts/tdd_gate.py check
```

## Gute Tests: Gegenbeispiele
| Qualität | Gut | Schlecht |
|---|---|---|
| Minimal | Eine Sache. "und" im Namen: aufteilen. | `test('validates email and domain and whitespace')` |
| Klar | Name beschreibt Verhalten | `test('test1')` |
| Zeigt Absicht | Demonstriert die gewünschte API | Verschleiert, was der Code tun soll |
