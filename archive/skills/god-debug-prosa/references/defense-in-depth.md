# Validierung in der Tiefe (Defense-in-Depth)

## Überblick
Wer einen Fehler durch ungültige Daten behebt, hält eine Validierung an einer Stelle für ausreichend. Doch diese einzelne Prüfung kann durch andere Codepfade, Refactoring oder Mocks umgangen werden.

**Kernprinzip:** An JEDER Ebene validieren, die Daten durchlaufen. Den Fehler strukturell unmöglich machen.

## Warum mehrere Ebenen
Einzelne Validierung: "Wir haben den Fehler behoben."
Mehrere Ebenen: "Wir haben den Fehler unmöglich gemacht."

Verschiedene Ebenen fangen verschiedene Fälle:
- Eingangsvalidierung fängt die meisten Fehler
- Geschäftslogik fängt Randfälle
- Umgebungswächter verhindern kontextspezifische Gefahren
- Debug-Logging hilft, wenn andere Ebenen versagen

## Die vier Ebenen

### Ebene 1: Validierung am Einstiegspunkt
**Zweck:** Offensichtlich ungültige Eingaben an der API-Grenze abweisen.
```typescript
function createProject(name: string, workingDirectory: string) {
  if (!workingDirectory || workingDirectory.trim() === '') {
    throw new Error('workingDirectory cannot be empty');
  }
  if (!existsSync(workingDirectory)) {
    throw new Error(`workingDirectory does not exist: ${workingDirectory}`);
  }
  if (!statSync(workingDirectory).isDirectory()) {
    throw new Error(`workingDirectory is not a directory: ${workingDirectory}`);
  }
  // ... proceed
}
```

### Ebene 2: Validierung der Geschäftslogik
**Zweck:** Sicherstellen, dass die Daten für diese Operation sinnvoll sind.
```typescript
function initializeWorkspace(projectDir: string, sessionId: string) {
  if (!projectDir) {
    throw new Error('projectDir required for workspace initialization');
  }
  // ... proceed
}
```

### Ebene 3: Umgebungswächter
**Zweck:** Gefährliche Operationen in bestimmten Kontexten verhindern.
```typescript
async function gitInit(directory: string) {
  // In tests, refuse git init outside temp directories
  if (process.env.NODE_ENV === 'test') {
    const normalized = normalize(resolve(directory));
    const tmpDir = normalize(resolve(tmpdir()));

    if (!normalized.startsWith(tmpDir)) {
      throw new Error(
        `Refusing git init outside temp dir during tests: ${directory}`
      );
    }
  }
  // ... proceed
}
```

### Ebene 4: Debug-Instrumentierung
**Zweck:** Kontext für die Spurensicherung erfassen.
```typescript
async function gitInit(directory: string) {
  const stack = new Error().stack;
  logger.debug('About to git init', {
    directory,
    cwd: process.cwd(),
    stack,
  });
  // ... proceed
}
```

## Das Muster anwenden
Bei einem gefundenen Fehler:
1. **Datenfluss zurückverfolgen:** Woher stammt der schlechte Wert? Wo wird er verwendet?
2. **Alle Kontrollpunkte erfassen:** Jeden Punkt auflisten, den die Daten durchlaufen.
3. **An jeder Ebene validieren:** Eingang, Geschäftslogik, Umgebung, Debug.
4. **Jede Ebene testen:** Ebene 1 zu umgehen versuchen und prüfen, dass Ebene 2 es fängt.

## Beispiel aus einer Sitzung
Fehler: Leeres `projectDir` löste `git init` im Quellcode aus.

**Datenfluss:**
1. Test-Setup → leerer String
2. `Project.create(name, '')`
3. `WorkspaceManager.createWorkspace('')`
4. `git init` läuft in `process.cwd()`

**Vier ergänzte Ebenen:**
- Ebene 1: `Project.create()` validiert nicht leer, vorhanden, beschreibbar
- Ebene 2: `WorkspaceManager` validiert, dass projectDir nicht leer ist
- Ebene 3: `WorktreeManager` verweigert in Tests git init außerhalb von tmpdir
- Ebene 4: Stacktrace-Logging vor git init

**Ergebnis:** Alle 1847 Tests bestanden, der Fehler ist nicht mehr reproduzierbar.

## Zentrale Erkenntnis
Alle vier Ebenen waren nötig. Beim Testen fing jede Ebene Fehler, die die anderen verpassten:
- Verschiedene Codepfade umgingen die Eingangsvalidierung
- Mocks umgingen die Prüfungen der Geschäftslogik
- Randfälle auf verschiedenen Plattformen brauchten Umgebungswächter
- Debug-Logging deckte strukturellen Missbrauch auf

**Nicht bei einem Validierungspunkt aufhören.** An jeder Ebene prüfen.
