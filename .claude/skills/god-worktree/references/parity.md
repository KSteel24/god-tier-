# Parity-Liste: using-git-worktrees (SKILL.md, 167 Zeilen)

Quelle: obra/superpowers, Commit 22f0b463e7a5e579904dd6211a520321035526f7, MIT. Q: S = SKILL.md, Zahl = Zeilen der Quelle. Token = Textstelle, die im Ort stehen muss (Prüfung per Skript beim Bau, exakte Schreibung).
Ersetzt: "your human partner" durch "Sir"; die Ansage nennt `god-worktree`. Entfallen: nichts. Hinzugekommen: N01 bis N05.

| ID | Q | Funktion | Ort | Token |
|---|---|---|---|---|
| F01 | S3 | Trigger: Feature-Arbeit mit Isolation, vor Plan-Ausführung | SKILL.md | `bevor Feature-Arbeit beginnt` |
| F02 | S10 | Isolation sicherstellen, native Werkzeuge bevorzugen, Git nur als Rückfall | SKILL.md | `Nur auf manuelle Git-Worktrees zurückfallen` |
| F03 | S12 | Grundsatz: erkennen, nativ, Git, nie gegen die Umgebung | SKILL.md | `Nie gegen die Umgebung arbeiten` |
| F04 | S14 | Ansage zu Beginn | SKILL.md | `Ich nutze den Skill god-worktree` |
| F05 | S18 | Vor dem Anlegen vorhandene Isolation prüfen | SKILL.md | `ob man schon in einem isolierten Arbeitsbereich ist` |
| F06 | S20-24 | Erkennungsbefehle GIT_DIR, GIT_COMMON, BRANCH | references/commands.md | `GIT_COMMON=$(cd "$(git rev-parse --git-common-dir)" 2>/dev/null && pwd -P)` |
| F07 | S26-31 | Submodul-Wächter mit Befehl | references/commands.md | `git rev-parse --show-superproject-working-tree 2>/dev/null` |
| F08 | S26 | GIT_DIR != GIT_COMMON gilt auch im Submodul | SKILL.md | `gilt auch innerhalb von Git-Submodulen` |
| F09 | S33 | Verknüpfter Worktree: weiter mit Schritt 2, keinen weiteren anlegen | SKILL.md | `KEINEN weiteren Worktree anlegen` |
| F10 | S35-37 | Meldung mit Branchstand, Detached HEAD | SKILL.md | `extern verwaltet` |
| F11 | S39 | GIT_DIR == GIT_COMMON: normaler Checkout | SKILL.md | `normaler Checkout` |
| F12 | S41-45 | Präferenz beachten, sonst um Einwilligung bitten, Ablehnung | SKILL.md | `Er schützt Ihren aktuellen Branch vor Änderungen.` |
| F13 | S49 | Zwei Mechanismen in Reihenfolge | SKILL.md | `Zwei Mechanismen, in dieser Reihenfolge.` |
| F14 | S53 | Native Werkzeuge: EnterWorktree, WorktreeCreate, /worktree, --worktree | SKILL.md | `den Schalter `--worktree`` |
| F15 | S55 | Native Werkzeuge übernehmen Platzierung; git worktree add erzeugt Phantomzustand | SKILL.md | `erzeugt Phantomzustand` |
| F16 | S57 | Nur ohne natives Werkzeug zu 1b | SKILL.md | `Nur ohne natives Werkzeug weiter zu 1b.` |
| F17 | S61 | 1b nur wenn 1a nicht zutrifft | SKILL.md | `Nur wenn 1a nicht zutrifft` |
| F18 | S65-67 | Verzeichniswahl 1: erklärte Vorgabe, ausdrückliche Vorgabe schlägt Dateisystem | SKILL.md | `schlägt immer den beobachteten Dateisystemzustand` |
| F19 | S69-74 | Verzeichniswahl 2: vorhandenes Verzeichnis, .worktrees gewinnt | SKILL.md | `gewinnt `.worktrees`` |
| F20 | S69-72 | ls-Befehle für .worktrees und worktrees | references/commands.md | `ls -d .worktrees 2>/dev/null     # Preferred (hidden)` |
| F21 | S76 | Verzeichniswahl 3: Standard .worktrees/ | SKILL.md | `als Standard` |
| F22 | S78-80 | MUSS ignoriert sein, nur projektlokal | SKILL.md | `MUSS prüfen, dass das Verzeichnis ignoriert ist` |
| F23 | S82-84 | check-ignore-Befehl | references/commands.md | `git check-ignore -q .worktrees 2>/dev/null || git check-ignore -q worktrees 2>/dev/null` |
| F24 | S86 | Nicht ignoriert: .gitignore, committen, weiter | SKILL.md | `in `.gitignore` eintragen, die Änderung committen` |
| F25 | S88 | Warum kritisch | SKILL.md | `gelangen` |
| F26 | S92-98 | Anlegen mit Pfad LOCATION/BRANCH, worktree add, cd | references/commands.md | `git worktree add "$path" -b "$BRANCH_NAME"` |
| F27 | S100 | Sandbox-Rückfall: Berechtigungsfehler, im Verzeichnis arbeiten | SKILL.md | `Sandbox verweigert` |
| F28 | S104 | Setup automatisch erkennen | SKILL.md | `Passende Einrichtung automatisch erkennen` |
| F29 | S106-119 | Setup-Befehle Node, Rust, Python, Go | references/commands.md | `if [ -f go.mod ]; then go mod download; fi` |
| F30 | S123 | Tests ausführen für sauberen Start | SKILL.md | `damit der Arbeitsbereich sauber startet` |
| F31 | S125-128 | Baseline-Befehle | references/commands.md | `npm test / cargo test / pytest / go test ./...` |
| F32 | S130 | Tests scheitern: berichten, fragen | SKILL.md | `Sir fragen, ob weitergemacht oder untersucht wird` |
| F33 | S132 | Tests bestehen: bereit melden | SKILL.md | `bereit melden` |
| F34 | S134-140 | Berichtsformat | references/commands.md | `Worktree bereit unter <vollständiger-Pfad>` |
| F35a | S146 | Kurzreferenz: schon im Worktree | references/quick-reference.md | `Anlegen überspringen (Schritt 0)` |
| F35b | S147 | Kurzreferenz: Submodul | references/quick-reference.md | `Wie normales Repository behandeln (Wächter in Schritt 0)` |
| F35c | S148-149 | Kurzreferenz: natives Werkzeug, Git-Rückfall | references/quick-reference.md | `Git-Rückfall (Schritt 1b)` |
| F35d | S150-153 | Kurzreferenz: Verzeichnisse | references/quick-reference.md | `Anweisungsdatei prüfen, dann Standard `.worktrees/`` |
| F35e | S154-157 | Kurzreferenz: nicht ignoriert, Berechtigung, Baseline, Manifest | references/quick-reference.md | `Abhängigkeitsinstallation überspringen` |
| F36a | S163 | Ausrede: offensichtlich kein Worktree | references/quick-reference.md | `Von der Umgebung angelegte Isolation und Submodule täuschen den Augenschein` |
| F36b | S164 | Ausrede: git worktree add schneller | references/quick-reference.md | `Fehler Nr. 1` |
| F36c | S165 | Ausrede: sicher ignoriert | references/quick-reference.md | `committet den ganzen Baum ins Repository` |
| F36d | S166 | Ausrede: jeder Name | references/quick-reference.md | `Ausdrückliche Anweisungen schlagen ein vorhandenes projektlokales Verzeichnis` |
| F36e | S167 | Ausrede: Baseline kann warten | references/quick-reference.md | `Weitermachen trotz Fehlschlägen ist die Entscheidung von Sir` |
| N01 | neu | Gate erzwingt Reihenfolge und Regeln der Einrichtung | scripts/worktree_gate.py | `Worktree-Gate` |
| N02 | neu | Tests für das Gate | scripts/test_worktree_gate.py | `test_report_path_existing_worktree` |
| N03 | neu | Abschlusspfade mit eigenen Regeln | SKILL.md | `Jeder Abschlusspfad hat eigene Regeln` |
| N04 | neu | Tests mit -B -I | SKILL.md | `python3 -B -I scripts/test_worktree_gate.py` |
| N05 | neu | Verdrahtung, Fallbacks, Grenzen | SKILL.md | `Kein Git-Repository oder Git fehlt` |
| N06 | neu | Branchnamen-Prüfung hält den Worktree im geprüften Verzeichnis | scripts/worktree_gate.py | `Ungueltiger Branchname` |
| N07 | neu | Kein zweiter Worktree durch erneutes detect | scripts/worktree_gate.py | `Isolation bereits entschieden` |
| N08 | neu | Build-Fehler ohne Tests ist rot, kein --none danach | scripts/worktree_gate.py | `Baseline ist rot aufgezeichnet` |
