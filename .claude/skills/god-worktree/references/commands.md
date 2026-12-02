# Befehle im Volltext

## Schritt 0: Erkennung
```bash
GIT_DIR=$(cd "$(git rev-parse --git-dir)" 2>/dev/null && pwd -P)
GIT_COMMON=$(cd "$(git rev-parse --git-common-dir)" 2>/dev/null && pwd -P)
BRANCH=$(git branch --show-current)
```
**Submodul-Wächter:** `GIT_DIR != GIT_COMMON` gilt auch innerhalb von Git-Submodulen. Bevor man schließt "schon in einem Worktree", prüfen, dass man nicht in einem Submodul ist:
```bash
# If this returns a path, you're in a submodule, not a worktree — treat as normal repo
git rev-parse --show-superproject-working-tree 2>/dev/null
```
Die Ausgaben gehen in `gate detect`: `--git-dir "$GIT_DIR" --git-common-dir "$GIT_COMMON" --branch "$BRANCH"` und, falls der Wächter einen Pfad lieferte, `--superproject <Pfad>`.

## Schritt 1b: Verzeichniswahl und Ignorier-Prüfung
```bash
ls -d .worktrees 2>/dev/null     # Preferred (hidden)
ls -d worktrees 2>/dev/null      # Alternative
```
Ergebnis in `gate dir --dot yes|no --plain yes|no`.
```bash
git check-ignore -q .worktrees 2>/dev/null || git check-ignore -q worktrees 2>/dev/null
```
Exit 0 heißt ignoriert (`gate ignored yes`), sonst `gate ignored no`, dann in `.gitignore` eintragen, committen, `gate ignore-fixed --committed`.

## Schritt 1b: Anlegen
```bash
# Determine path based on chosen location
path="$LOCATION/$BRANCH_NAME"

git worktree add "$path" -b "$BRANCH_NAME"
cd "$path"
```

## Schritt 2: Projekt-Setup
```bash
# Node.js
if [ -f package.json ]; then npm install; fi

# Rust
if [ -f Cargo.toml ]; then cargo build; fi

# Python
if [ -f requirements.txt ]; then pip install -r requirements.txt; fi
if [ -f pyproject.toml ]; then poetry install; fi

# Go
if [ -f go.mod ]; then go mod download; fi
```
Installationen aus Paketquellen brauchen Freigabe von Sir (CLAUDE.md, Kernrichtlinie 4), wenn sie neue Pakete ins System holen.

## Schritt 3: Baseline
```bash
# Use project-appropriate command
npm test / cargo test / pytest / go test ./...
```

## Bericht
```
Worktree bereit unter <vollständiger-Pfad>
Tests bestehen (<N> Tests, 0 Fehlschläge)
Bereit, <Funktionsname> umzusetzen
```
