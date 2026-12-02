---
name: god-branch-finish
description: Zweig-Abschluss, wenn die Umsetzung fertig ist und alle Tests bestehen und über die Integration entschieden werden muss: Tests prüfen, Umgebung erkennen, Basis bestätigen, Optionen anbieten (lokal zusammenführen, Pull Request, belassen), Entscheidung von Sir abwarten, ausführen, bereinigen. Nutzen bei "fertig", "Branch abschließen", "mergen", "PR erstellen", "Worktree aufräumen". Kompilierte Fassung von finishing-a-development-branch.
---

# God-Branch-Finish

Quelle: obra/superpowers (MIT), kompiliert, siehe NOTICE.md. Vollständigkeitsliste: `references/parity.md`. Dialogtexte, Bereinigungsmatrix und Ausreden-Tabelle im Volltext: `references/vorlagen.md`. `gate` bedeutet `python3 scripts/branchfinish_gate.py --state "$STATE"` mit `STATE=<Hauptverzeichnis>/.branchfinish-state.json` (absoluter Pfad, sonst entstehen getrennte Zustände je Verzeichnis).

## Kern
Grundsatz: Tests prüfen → Umgebung erkennen → Optionen anbieten → Wahl ausführen → bereinigen.
Zu Beginn ansagen: "Ich nutze god-branch-finish, um diese Arbeit abzuschließen."
Die Integrationsentscheidung gehört Sir. Nie selbst mergen, pushen, verwerfen oder löschen, bevor Sir gewählt hat.

## Ablauf
### 1. Tests prüfen
Die volle Suite des Projekts laufen lassen (`npm test`, `cargo test`, `pytest`, `go test ./...`), auf dem Baum, der integriert wird. Schlagen Tests fehl: Fehlschläge melden und anhalten, das Menü kommt erst nach grüner Suite. Bei grüner Suite weiter mit Schritt 2.
`gate tests --exit E --tests N --failures F --head $(git rev-parse HEAD) --dirty yes|no`

### 2. Umgebung erkennen
`GIT_DIR=$(cd "$(git rev-parse --git-dir)" 2>/dev/null && pwd -P)`, `GIT_COMMON=$(cd "$(git rev-parse --git-common-dir)" 2>/dev/null && pwd -P)`, `WORKTREE_PATH=$(git rev-parse --show-toplevel)`. Jetzt festhalten, solange man im Arbeitsbereich steht: Schritt 5 wechselt das Verzeichnis, Schritt 6 braucht die Werte.
`gate detect --git-dir "$GIT_DIR" --git-common-dir "$GIT_COMMON" --branch "$(git branch --show-current)" --worktree-path "$WORKTREE_PATH" --main-root <Hauptverzeichnis>`

| Zustand | Menü | Bereinigung |
|---|---|---|
| `GIT_DIR == GIT_COMMON` (normales Repo) | Standard, 3 Optionen | Kein Worktree zu bereinigen |
| `GIT_DIR != GIT_COMMON`, benannter Branch | Standard, 3 Optionen | Nach Herkunft (Schritt 6) |
| `GIT_DIR != GIT_COMMON`, detached HEAD | Reduziert, 2 Optionen (kein Merge) | Extern verwaltet: stehen lassen |

### 3. Basis-Branch bestimmen
Basis ist der Branch, von dem die Arbeit abging, meist genannt im Plan, im Gespräch oder im Upstream. Unbekannt: fragen "Dieser Branch ging von <bester Tipp> aus, stimmt das?". Vor dem Merge bestätigen lassen: falsche Basis ist teuer rückgängig zu machen.
`gate base <Name> --confirmed yes|no`

### 4. Optionen anbieten
`gate menu --head $(git rev-parse HEAD) --dirty no` gibt das Menü aus (Texte in `references/vorlagen.md`). Es ist genau so zu zeigen, kurz, mit jeder Option aus der Liste und keiner weiteren. Verwerfen steht nie im Menü, es geschieht nur, wenn Sir es ausdrücklich verlangt. Auf die Antwort warten, die Entscheidung ist Sirs.
`gate choose --option merge|pr|keep --quote <Wortlaut von Sir>`

### 5. Wahl ausführen
**Option 1, lokal zusammenführen:** ins Hauptverzeichnis wechseln (`MAIN_ROOT=$(git -C "$(git rev-parse --git-common-dir)/.." rev-parse --show-toplevel)`), zuerst mergen und Erfolg prüfen, bevor etwas entfernt wird: `git checkout <Basis>`, `git pull` (Netzzugriff: nur mit Freigabe von Sir, sonst lokalen Stand nehmen), `git merge <Branch>`, dann die Tests auf dem Ergebnis. Rot: anhalten, Worktree und Branch stehen lassen und untersuchen, nichts ist gepusht, der lokale Merge ist rückholbar. Grün: Worktree bereinigen (Schritt 6), danach `git branch -d <Branch>`.
`gate merged --on-branch <Basis> --contains yes|no --exit E --tests N --failures F --head <ID>` (`--contains`: `git merge-base --is-ancestor <Branch> HEAD`; nach rotem Ergebnis zählt nur ein Lauf mit neuer Commit-ID)
**Option 2, pushen und PR:** `git push -u origin <Branch>`, aus detached HEAD den neuen Remote-Branch benennen: `git push origin HEAD:refs/heads/<neuer-Branch>`. Dann den Pull/Merge Request gegen die Basis mit dem Werkzeug der Forge erstellen (deren CLI oder die beim Push gedruckte Adresse), nach Vorlage und Konventionen des Repos, und Sir die Adresse nennen. Worktree behalten: dort wird Review-Rückmeldung bearbeitet. Push nur auf den zugewiesenen Branch (das Gate lehnt die Basis und fremde Branchnamen ab).
`gate pushed --exit E --url <Adresse> [--remote-branch <Name>]`
**Option 3, belassen:** melden: "Branch <Name> bleibt. Worktree erhalten unter <Pfad>."
**Verwerfen** (nur auf ausdrücklichen Wunsch von Sir): zuerst bestätigen lassen, zeigen: Branch, alle Commits, Worktree, "Zum Bestätigen 'discard' tippen." Auf genau dieses Wort warten. Dann ins Hauptverzeichnis wechseln, Worktree bereinigen (Schritt 6), Branch erzwungen löschen: `git branch -D <Branch>`.
`gate choose --option discard --quote <Wortlaut mit dem Wort discard> --confirm discard`

### 6. Arbeitsbereich bereinigen
Gilt für Option 1 und bestätigtes Verwerfen. Option 2 und 3 behalten den Worktree immer. Entfernen läuft von außerhalb des Worktrees, mit den Werten aus Schritt 2.
- `GIT_DIR == GIT_COMMON`: normales Repo, nichts zu bereinigen.
- `WORKTREE_PATH` unter `.worktrees/` oder `worktrees/`: Superpowers hat ihn erstellt, wir bereinigen: `git worktree remove "$WORKTREE_PATH"`, `git worktree prune` (heilt veraltete Registrierungen).
- **Entfernung verweigert** (`contains modified or untracked files`): Dateien existieren nirgends sonst (nicht committete Pläne, Notizen, Skizzen). Nie `--force` aus eigenem Antrieb. `git -C "$WORKTREE_PATH" status --porcelain -uall` zeigen, Sir wählen lassen: 1 in den Branch committen, 2 ins Hauptverzeichnis verschieben, 3 löschen (unwiederbringlich). Wahl ausführen, dann entfernen.
- Sonst: der Host besitzt den Arbeitsbereich, stehen lassen. Gibt es ein Werkzeug zum Verlassen des Arbeitsbereichs, dieses nutzen.
`gate cleanup --worktree none|removed|left|refused --branch-delete none|d|D [--force yes]`, nach Verweigerung `gate decide-files --choice commit|move|delete --quote <Wortlaut>`.
Schluss: `gate report --summary <..>`.

| Option | Merge | Push | Worktree behalten | Branch löschen |
|---|---|---|---|---|
| 1 Lokal zusammenführen | ja | - | - | ja |
| 2 Pull Request | - | ja | ja | - |
| 3 Belassen | - | - | ja | - |
| Verwerfen (nur auf Wunsch) | - | - | - | ja (erzwungen) |

## Gate-Skript, Verdrahtung, Fallbacks
- `gate` führt weder Git noch Tests aus und nutzt kein Netz. Es verlangt die Angaben und erzwingt: grüne Suite auf dem aktuellen Commit vor dem Menü, bestätigte Basis, Menü vor Wahl, Wahl mit Wortlaut von Sir, discard nur mit getipptem `discard`, Merge-Ergebnis grün (auf der Basis, Spitze enthalten) vor Bereinigung, Bereinigung nach Herkunft (fremde Worktrees nie), `--force` nur nach Entscheidung `delete`, Bericht erst nach vollständiger Ausführung. Jeder Abschlusspfad (merge, pr, keep, discard, rotes Merge-Ergebnis, verweigerte Entfernung, Abbruch) hat eigene Regeln. Nach Abschluss nur noch `check`, `status`, `reset`.
- Zustandsdatei `.branchfinish-state.json` nicht committen; `reset` löscht fremde Dateien und einen laufenden Ablauf nach der Entscheidung nur mit `--force`. Tests: `python3 -B -I scripts/test_branchfinish_gate.py`.
- Grenzen: Das Gate beweist weder, dass Git lief, noch dass Zählungen, Commit-IDs oder Wortlaute echt sind (Selbstauskunft). Es erfindet nie Freigaben. Die Zustandsdatei ist Selbstauskunft, kein Manipulationsschutz: Pfade, Eigentum am Worktree und Adressen sind gemeldete Werte.
- Ausreden-Tabelle (10 Zeilen): `references/vorlagen.md`. Vor "fertig" `god-verify`.
- Ein rotes Merge-Ergebnis oder Testfehler: `god-debug`. Isolierter Arbeitsbereich zuvor: `god-worktree`.
