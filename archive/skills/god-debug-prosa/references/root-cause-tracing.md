# Ursachenrückverfolgung

## Überblick
Fehler zeigen sich oft tief im Aufrufstapel (git init im falschen Verzeichnis, Datei am falschen Ort angelegt, Datenbank mit falschem Pfad geöffnet). Der Instinkt sagt: dort beheben, wo der Fehler erscheint. Das behandelt ein Symptom.

**Kernprinzip:** Rückwärts durch die Aufrufkette verfolgen, bis der ursprüngliche Auslöser gefunden ist, dann an der Quelle beheben.

## Wann einsetzen
Ablauf:
- Fehler tief im Stapel? → Rückwärts verfolgbar? Ja → Zum ursprünglichen Auslöser verfolgen → BESSER: zusätzlich Defense-in-Depth ergänzen.
- Rückwärts verfolgbar? Nein (Sackgasse) → Am Symptompunkt beheben.

**Einsetzen, wenn:**
- Der Fehler tief in der Ausführung auftritt (nicht am Einstiegspunkt)
- Der Stacktrace eine lange Aufrufkette zeigt
- Unklar ist, wo ungültige Daten herstammen
- Gefunden werden muss, welcher Test oder Code das Problem auslöst

## Der Verfolgungsprozess

### 1. Das Symptom beobachten
```
Error: git init failed in ~/project/packages/core
```

### 2. Unmittelbare Ursache finden
**Welcher Code verursacht das direkt?**
```typescript
await execFileAsync('git', ['init'], { cwd: projectDir });
```

### 3. Fragen: Was hat das aufgerufen?
```typescript
WorktreeManager.createSessionWorktree(projectDir, sessionId)
  → called by Session.initializeWorkspace()
  → called by Session.create()
  → called by test at Project.create()
```

### 4. Weiter nach oben verfolgen
**Welcher Wert wurde übergeben?**
- `projectDir = ''` (leerer String!)
- Ein leerer String als `cwd` wird zu `process.cwd()`
- Das ist das Quellcode-Verzeichnis!

### 5. Den ursprünglichen Auslöser finden
**Woher kam der leere String?**
```typescript
const context = setupCoreTest(); // Returns { tempDir: '' }
Project.create('name', context.tempDir); // Accessed before beforeEach!
```

## Stacktraces ergänzen
Lässt sich nicht von Hand verfolgen, Instrumentierung einbauen:
```typescript
// Before the problematic operation
async function gitInit(directory: string) {
  const stack = new Error().stack;
  console.error('DEBUG git init:', {
    directory,
    cwd: process.cwd(),
    nodeEnv: process.env.NODE_ENV,
    stack,
  });

  await execFileAsync('git', ['init'], { cwd: directory });
}
```
**Kritisch:** In Tests `console.error()` verwenden (nicht den Logger, er zeigt eventuell nichts).

**Ausführen und abgreifen:**
```bash
npm test 2>&1 | grep 'DEBUG git init'
```
**Stacktraces analysieren:**
- Nach Testdateinamen suchen
- Die Zeilennummer finden, die den Aufruf auslöst
- Das Muster erkennen (derselbe Test? derselbe Parameter?)

## Herausfinden, welcher Test Verschmutzung verursacht
Erscheint etwas während der Tests, aber man weiß nicht, welcher Test es erzeugt: Von Hand halbieren (bisect). Die Testdateien einzeln gegen den verschmutzten Zustand laufen lassen und beim ersten anhalten, der ihn erzeugt.

## Reales Beispiel: leeres projectDir
**Symptom:** `.git` wurde in `packages/core/` (Quellcode) angelegt.

**Verfolgungskette:**
1. `git init` läuft in `process.cwd()` ← leerer cwd-Parameter
2. WorktreeManager wurde mit leerem projectDir aufgerufen
3. Session.create() bekam einen leeren String übergeben
4. Der Test griff vor beforeEach auf `context.tempDir` zu
5. setupCoreTest() liefert anfangs `{ tempDir: '' }`

**Grundursache:** Initialisierung einer Top-Level-Variablen greift auf einen leeren Wert zu.

**Fix:** tempDir als Getter umgesetzt, der wirft, wenn vor beforeEach darauf zugegriffen wird.

**Zusätzlich Defense-in-Depth ergänzt:**
- Ebene 1: Project.create() validiert das Verzeichnis
- Ebene 2: WorkspaceManager validiert, dass es nicht leer ist
- Ebene 3: NODE_ENV-Wächter verweigert git init außerhalb von tmpdir
- Ebene 4: Stacktrace-Logging vor git init

## Leitprinzip
Ablauf:
- Unmittelbare Ursache gefunden. Eine Ebene höher verfolgbar? Ja → Rückwärts verfolgen → Ist das die Quelle? Nein, es geht weiter → weiter rückwärts. Ja → An der Quelle beheben → Validierung auf jeder Ebene ergänzen → Fehler unmöglich.
- Eine Ebene höher nicht verfolgbar? → NIEMALS nur das Symptom beheben.

**NIEMALS nur dort beheben, wo der Fehler erscheint.** Zurückverfolgen, um den ursprünglichen Auslöser zu finden.

## Tipps zu Stacktraces
**In Tests:** `console.error()` statt Logger verwenden, der Logger kann unterdrückt sein.
**Vor der Operation:** Vor der gefährlichen Operation protokollieren, nicht erst nach ihrem Scheitern.
**Kontext einschließen:** Verzeichnis, cwd, Umgebungsvariablen, Zeitstempel.
**Stack erfassen:** `new Error().stack` zeigt die vollständige Aufrufkette.

## Wirkung in der Praxis
Aus einer Debugging-Sitzung (2025-10-03):
- Grundursache durch eine Rückverfolgung über 5 Ebenen gefunden
- An der Quelle behoben (Getter-Validierung)
- 4 Verteidigungsebenen ergänzt
- 1847 Tests bestanden, keine Verschmutzung
