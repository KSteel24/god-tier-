---
name: god-worktree
description: Isolierten Arbeitsbereich sicherstellen, bevor Feature-Arbeit beginnt oder ein Umsetzungsplan ausgeführt wird: vorhandene Isolation erkennen, native Worktree-Werkzeuge nutzen, sonst Git-Worktree als Rückfall. Nutzen bei "isolierter Worktree", Feature-Start, Plan-Ausführung. Kompilierte Fassung von using-git-worktrees.
---

# God-Worktree

Quelle: obra/superpowers (MIT), kompiliert, siehe NOTICE.md. Vollständigkeitsliste: `references/parity.md`. Befehle, Kurzreferenz und Ausreden im Volltext: `references/commands.md`, `references/quick-reference.md`. `gate` bedeutet `python3 scripts/worktree_gate.py`.

## Kern
Sicherstellen, dass die Arbeit in einem isolierten Arbeitsbereich stattfindet. Native Worktree-Werkzeuge der Plattform bevorzugen. Nur auf manuelle Git-Worktrees zurückfallen, wenn kein natives Werkzeug verfügbar ist.
**Grundsatz:** Zuerst vorhandene Isolation erkennen. Dann native Werkzeuge. Dann Git. Nie gegen die Umgebung arbeiten.
**Zu Beginn ansagen:** "Ich nutze den Skill god-worktree, um einen isolierten Arbeitsbereich einzurichten."

## Schritt 0: Vorhandene Isolation erkennen
Vor dem Anlegen prüfen, ob man schon in einem isolierten Arbeitsbereich ist. Die Befehle (`git rev-parse --git-dir` und `--git-common-dir`, `git branch --show-current`, Submodul-Wächter) stehen in `references/commands.md`.
Aufzeichnen: `gate detect --git-dir <..> --git-common-dir <..> --superproject <..> --branch <..> --path <Pfad>`
- **`GIT_DIR != GIT_COMMON` (und kein Submodul):** Man ist schon in einem verknüpften Worktree. Weiter mit Schritt 2. KEINEN weiteren Worktree anlegen. Melden mit Branchstand: auf einem Branch: "Bereits isoliert unter <Pfad> auf Branch <Name>." Detached HEAD: "Bereits isoliert unter <Pfad> (Detached HEAD, extern verwaltet). Branch-Erstellung beim Abschluss nötig."
- **Submodul-Wächter:** `GIT_DIR != GIT_COMMON` gilt auch innerhalb von Git-Submodulen. Liefert der Superprojekt-Befehl einen Pfad, ist man in einem Submodul, nicht in einem Worktree: wie ein normales Repository behandeln.
- **`GIT_DIR == GIT_COMMON` (oder Submodul):** normaler Checkout. Hat Sir seine Worktree-Präferenz in den Anweisungen schon erklärt, ohne Nachfrage beachten (`gate consent declared`). Sonst um Einwilligung bitten: "Soll ich einen isolierten Worktree einrichten? Er schützt Ihren aktuellen Branch vor Änderungen." (`gate consent granted`). Lehnt Sir ab (`gate consent declined`): am Ort arbeiten, weiter mit Schritt 2.

## Schritt 1: Isolierten Arbeitsbereich anlegen
Zwei Mechanismen, in dieser Reihenfolge.

### 1a. Native Worktree-Werkzeuge (bevorzugt)
Sir wollte einen isolierten Arbeitsbereich (Einwilligung aus Schritt 0). Gibt es schon ein Mittel dafür, etwa ein Werkzeug `EnterWorktree` oder `WorktreeCreate`, einen Befehl `/worktree` oder den Schalter `--worktree`? Dann es nutzen und zu Schritt 2. Native Werkzeuge übernehmen Platzierung, Branch-Anlage und Aufräumen. `git worktree add` trotz vorhandenem nativen Werkzeug erzeugt Phantomzustand, den die Umgebung weder sieht noch verwalten kann. Nur ohne natives Werkzeug weiter zu 1b. `gate create native <Pfad> --tool <Name>`

### 1b. Git-Worktree als Rückfall
Nur wenn 1a nicht zutrifft: man hat kein natives Werkzeug. Den Worktree manuell mit Git anlegen.
**Verzeichniswahl** in dieser Reihenfolge, die ausdrückliche Vorgabe von Sir schlägt immer den beobachteten Dateisystemzustand:
1. Anweisungen auf eine erklärte Worktree-Verzeichnisvorgabe prüfen. Hat Sir eine genannt, sie ohne Nachfrage nutzen.
2. Ein vorhandenes projektlokales Verzeichnis prüfen: `.worktrees` (bevorzugt, versteckt), `worktrees` (Alternative). Gefunden: nutzen. Gibt es beide, gewinnt `.worktrees`.
3. Gibt es sonst keine Vorgabe, `.worktrees/` an der Projektwurzel als Standard.
`gate dir [--declared <Pfad> [--outside-repo]] [--dot yes|no --plain yes|no]`
**Sicherheitsprüfung** (nur projektlokale Verzeichnisse): MUSS prüfen, dass das Verzeichnis ignoriert ist (`git check-ignore -q`). NICHT ignoriert: in `.gitignore` eintragen, die Änderung committen, dann weiter. Kritisch, weil sonst versehentlich Worktree-Inhalte ins Repository gelangen. `gate ignored yes|no`, danach `gate ignore-fixed --committed`
**Anlegen:** `path="$LOCATION/$BRANCH_NAME"`, `git worktree add "$path" -b "$BRANCH_NAME"`, `cd "$path"`. `gate create git <Pfad> --branch <Name> --no-native-tool`
**Sandbox-Rückfall:** Scheitert `git worktree add` mit einem Berechtigungsfehler (Sandbox verweigert), Sir mitteilen, dass die Sandbox das Anlegen verhinderte und im aktuellen Verzeichnis gearbeitet wird. Dann Setup und Baseline-Tests am Ort. `gate sandbox-denied --no-native-tool`

## Schritt 2: Projekt-Setup
Passende Einrichtung automatisch erkennen und ausführen (Node.js, Rust, Python, Go: Befehle in `references/commands.md`). Keine Manifestdatei (`package.json`, `Cargo.toml` usw.): Abhängigkeitsinstallation überspringen. `gate setup --ran <Befehle>` oder `gate setup --none`

## Schritt 3: Saubere Baseline prüfen
Tests ausführen, damit der Arbeitsbereich sauber startet (projektüblicher Befehl, `npm test`, `cargo test`, `pytest`, `go test ./...`).
**Tests scheitern:** Fehlschläge berichten, Sir fragen, ob weitergemacht oder untersucht wird. **Tests bestehen:** bereit melden.
`gate baseline <Exit> --tests N --failures F` (ohne Testsuite: `--none <Grund>`). Bei Rot entscheidet Sir: `gate decision proceed|investigate <Wortlaut>`.
**Bericht:** `gate report --path <Pfad> --feature <Name>` gibt aus: "Worktree bereit unter <Pfad>", "Tests bestehen (<N> Tests, 0 Fehlschläge)", "Bereit, <Funktion> umzusetzen".

## Gate-Skript, Verdrahtung, Fallbacks
- `gate` führt kein Git aus. Es verlangt die Ergebnisse der Befehle als Angaben und erzwingt Reihenfolge und Regeln: Erkennung vor allem, Einwilligung vor dem Anlegen, kein zweiter Worktree, nativ vor Git (`--no-native-tool` bestätigt, dass keins existiert), Verzeichnis und Ignorier-Prüfung vor `create git`, Pfad gleich Verzeichnis/Branch, Setup vor Baseline, Baseline vor Bericht, rote Baseline nur mit Entscheidung von Sir. Jeder Abschlusspfad hat eigene Regeln: vorhandener Worktree, nativ, Git, am Ort (abgelehnt oder Sandbox), ohne Testsuite, rote Baseline mit Entscheidung. Ein erneutes `detect` nach entschiedener Isolation lehnt es ab (`reset` nötig, sonst entstünde ein zweiter Worktree). `--outside-repo` gilt nur mit absolutem Pfad. Branchnamen müssen `git check-ref-format` genügen (kein `..`, kein führendes `-` oder `/`), damit der Worktree im geprüften Verzeichnis bleibt. Ein Testlauf mit Exit ungleich 0 und null Tests (Build-Fehler) ist rot, und `baseline --none` ist nach einer roten Baseline verboten. `check` zeigt offene Punkte, `status` den Stand, `reset` verwirft.
- Zustandsdatei `.worktree-state.json` nicht committen. Tests: `python3 -B -I scripts/test_worktree_gate.py`.
- Grenzen: Das Gate beweist weder, dass ein Befehl lief, noch dass Zählungen stimmen (Selbstauskunft). Exit 126, 127 und negative Codes zählen nie als Testlauf. Pfade und Namen prüft es nur auf Form.
- Danach: Ausführung mit `god-plan`, je Aufgabe `god-tdd`, vor jeder Fertigmeldung `god-verify`, Zweigabschluss mit `finishing-a-development-branch`.
- Kein Git-Repository oder Git fehlt: Sir fragen, nichts erfinden.
