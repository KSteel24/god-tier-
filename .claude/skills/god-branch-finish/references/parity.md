# Parity-Liste: finishing-a-development-branch (SKILL.md, 225 Zeilen)

Quelle: obra/superpowers, Commit 22f0b463e7a5e579904dd6211a520321035526f7, MIT. Q: S = SKILL.md, Zahl = Zeilen der Quelle. Token = Textstelle, die im Ort stehen muss (Prüfung per Skript beim Bau, exakte Schreibung).
Übersetzt ins Deutsche; Dateinamen, Befehle und Code bleiben. Entfallen: nichts (Gliederungsüberschriften "Overview", "Quick Reference" zusammengelegt, Menü- und Bestätigungstexte sowie die Ausreden-Tabelle in references/vorlagen.md). Hinzugekommen: N01 bis N12.

| ID | Q | Funktion | Ort | Token |
|---|---|---|---|---|
| F01 | S6-12 | Trigger: Umsetzung fertig, Tests bestehen, Integration entscheiden | SKILL.md | `Zweig-Abschluss, wenn die Umsetzung fertig ist und alle Tests bestehen` |
| F02 | S10 | Grundsatz: Tests prüfen, Umgebung erkennen, Optionen anbieten, ausführen, bereinigen | SKILL.md | `Grundsatz: Tests prüfen → Umgebung erkennen → Optionen anbieten → Wahl ausführen → bereinigen.` |
| F03 | S12 | Zu Beginn ansagen, dass der Skill genutzt wird | SKILL.md | `Zu Beginn ansagen: "Ich nutze god-branch-finish, um diese Arbeit abzuschließen."` |
| F04 | S16 | Volle Suite des Projekts, vier Testbefehle | SKILL.md | ``npm test`, `cargo test`, `pytest`, `go test ./...`` |
| F05 | S18-24 | Tests rot: melden und anhalten, Menü erst nach grüner Suite | SKILL.md | `Fehlschläge melden und anhalten, das Menü kommt erst nach grüner Suite.` |
| F06 | S18-24 | Meldungsvorlage bei Fehlschlägen | references/vorlagen.md | `Tests schlagen fehl (<N> Fehlschläge). Vor dem Abschluss beheben:` |
| F07 | S26 | Tests grün: weiter zu Schritt 2 | SKILL.md | `Bei grüner Suite weiter mit Schritt 2.` |
| F08 | S30-35 | GIT_DIR und GIT_COMMON per rev-parse bestimmen | SKILL.md | ``GIT_DIR=$(cd "$(git rev-parse --git-dir)" 2>/dev/null && pwd -P)`` |
| F09 | S30-35 | WORKTREE_PATH jetzt festhalten, Verzeichnis wechselt später | SKILL.md | `Jetzt festhalten, solange man im Arbeitsbereich steht: Schritt 5 wechselt das Verzeichnis, Schritt 6 braucht die Werte.` |
| F10 | S42 | Normales Repo: Standardmenü, nichts zu bereinigen | SKILL.md | `| `GIT_DIR == GIT_COMMON` (normales Repo)` |
| F11 | S43 | Benannter Branch im Worktree: Standardmenü, Bereinigung nach Herkunft | SKILL.md | ``GIT_DIR != GIT_COMMON`, benannter Branch` |
| F12 | S44 | Detached HEAD: reduziertes Menü ohne Merge, extern verwaltet | SKILL.md | ``GIT_DIR != GIT_COMMON`, detached HEAD` |
| F13 | S48 | Basis ist der Branch, von dem die Arbeit abging | SKILL.md | `Basis ist der Branch, von dem die Arbeit abging` |
| F14 | S49 | Unbekannt: fragen mit bestem Tipp | SKILL.md | `fragen "Dieser Branch ging von <bester Tipp> aus, stimmt das?"` |
| F15 | S51 | Vor dem Merge bestätigen: falsche Basis teuer | SKILL.md | `falsche Basis ist teuer rückgängig zu machen.` |
| F16 | S55-65 | Menü Standard: drei Optionen genau so | references/vorlagen.md | `1. Lokal in <Basis-Branch> zusammenführen` |
| F17 | S55-65 | Menü Standard: PR und belassen | references/vorlagen.md | `3. Branch unverändert lassen (ich kümmere mich später)` |
| F18 | S67-76 | Menü Detached: zwei Optionen genau so | references/vorlagen.md | `1. Als neuen Branch pushen und Pull Request erstellen` |
| F19 | S78-82 | Menü genau wie geschrieben, kurz, jede Option aus der Liste | SKILL.md | `Es ist genau so zu zeigen, kurz, mit jeder Option aus der Liste und keiner weiteren.` |
| F20 | S80 | Verwerfen nur auf ausdrücklichen Wunsch, nie im Menü | SKILL.md | `Verwerfen steht nie im Menü, es geschieht nur, wenn Sir es ausdrücklich verlangt.` |
| F21 | S82 | Auf die Antwort warten, Entscheidung gehört dem Partner | SKILL.md | `Auf die Antwort warten, die Entscheidung ist Sirs.` |
| F22 | S89-91 | Option 1: Hauptverzeichnis bestimmen, dorthin wechseln | SKILL.md | ``MAIN_ROOT=$(git -C "$(git rev-parse --git-common-dir)/.." rev-parse --show-toplevel)`` |
| F23 | S93-96 | Option 1: zuerst mergen, Erfolg vor Entfernen prüfen; checkout, pull, merge | SKILL.md | `zuerst mergen und Erfolg prüfen, bevor etwas entfernt wird: `git checkout <Basis>`, `git pull`` |
| F24 | S98-100 | Option 1: Tests auf dem Merge-Ergebnis | SKILL.md | `dann die Tests auf dem Ergebnis.` |
| F25 | S102-104 | Option 1: Merge-Ergebnis rot: stoppen, Worktree und Branch bleiben, lokal rückholbar | SKILL.md | `Rot: anhalten, Worktree und Branch stehen lassen und untersuchen, nichts ist gepusht, der lokale Merge ist rückholbar.` |
| F26 | S106-110 | Option 1: grün: Worktree bereinigen, dann git branch -d | SKILL.md | `Grün: Worktree bereinigen (Schritt 6), danach `git branch -d <Branch>`.` |
| F27 | S116 | Option 2: git push -u origin | SKILL.md | ``git push -u origin <Branch>`` |
| F28 | S117-118 | Option 2: aus detached HEAD neuen Remote-Branch benennen | SKILL.md | ``git push origin HEAD:refs/heads/<neuer-Branch>`` |
| F29 | S121-124 | Option 2: PR gegen Basis mit Forge-Werkzeug, Vorlage des Repos, Adresse nennen | SKILL.md | `nach Vorlage und Konventionen des Repos, und Sir die Adresse nennen` |
| F30 | S126 | Option 2: Worktree behalten für Review-Rückmeldung | SKILL.md | `Worktree behalten: dort wird Review-Rückmeldung bearbeitet.` |
| F31 | S130 | Option 3: Meldung Branch bleibt, Worktree erhalten | SKILL.md | `"Branch <Name> bleibt. Worktree erhalten unter <Pfad>."` |
| F32 | S134-136 | Verwerfen nur als Antwort auf ausdrücklichen Wunsch | SKILL.md | `**Verwerfen** (nur auf ausdrücklichen Wunsch von Sir)` |
| F33 | S138-144 | Verwerfen: Bestätigungsvorlage mit Branch, Commits, Worktree | references/vorlagen.md | `- Alle Commits: <Commit-Liste>` |
| F34 | S138-144 | Verwerfen: getipptes Wort | references/vorlagen.md | `Zum Bestätigen 'discard' tippen.` |
| F35 | S146 | Auf genau diese Bestätigung warten | SKILL.md | `Auf genau dieses Wort warten.` |
| F36 | S156 | Verwerfen: git branch -D | SKILL.md | ``git branch -D <Branch>`` |
| F37 | S161-165 | Bereinigung nur für Option 1 und bestätigtes Verwerfen; 2 und 3 behalten Worktree | SKILL.md | `Gilt für Option 1 und bestätigtes Verwerfen. Option 2 und 3 behalten den Worktree immer.` |
| F38 | S163-165 | Entfernen von außerhalb des Worktrees, Werte aus Schritt 2 | SKILL.md | `Entfernen läuft von außerhalb des Worktrees, mit den Werten aus Schritt 2.` |
| F39 | S167 | Normales Repo: nichts zu bereinigen | SKILL.md | ``GIT_DIR == GIT_COMMON`: normales Repo, nichts zu bereinigen.` |
| F40 | S169-174 | Worktree unter .worktrees/ oder worktrees/: wir entfernen und prunen | SKILL.md | ``git worktree remove "$WORKTREE_PATH"`, `git worktree prune` (heilt veraltete Registrierungen)` |
| F41 | S177-181 | Entfernung verweigert: Dateien existieren nirgends sonst, nie --force aus eigenem Antrieb | SKILL.md | `Nie `--force` aus eigenem Antrieb.` |
| F42 | S183 | Status mit porcelain zeigen | SKILL.md | ``git -C "$WORKTREE_PATH" status --porcelain -uall`` |
| F43 | S185-196 | Drei Wahlmöglichkeiten bei verweigerter Entfernung | SKILL.md | `1 in den Branch committen, 2 ins Hauptverzeichnis verschieben, 3 löschen (unwiederbringlich)` |
| F44 | S185-196 | Vorlage Entfernung verweigert | references/vorlagen.md | `Entfernung des Worktrees verweigert, diese Dateien wurden nie committet:` |
| F45 | S198 | Wahl ausführen, dann entfernen | SKILL.md | `Wahl ausführen, dann entfernen.` |
| F46 | S200-202 | Sonst besitzt der Host den Arbeitsbereich: stehen lassen, Verlassen-Werkzeug nutzen | SKILL.md | `Sonst: der Host besitzt den Arbeitsbereich, stehen lassen.` |
| F47 | S205-210 | Kurzreferenz: Option, Merge, Push, Worktree behalten, Branch löschen | SKILL.md | `Verwerfen (nur auf Wunsch)` |
| F48 | S216 | Ausrede: Tests liefen vorhin grün | references/vorlagen.md | `Ein grüner Lauf beweist nur den Baum, auf dem er lief.` |
| F49 | S217 | Ausrede: offensichtlich mergen | references/vorlagen.md | `Die Integration entscheidet Sir. Menü zeigen und warten.` |
| F50 | S218 | Ausrede: Verwerfen anbieten | references/vorlagen.md | `Das Menü ist vollständig wie geschrieben.` |
| F51 | S219 | Ausrede: 'weg damit' als Bestätigung | references/vorlagen.md | `Nur das getippte Wort `discard` erlaubt das Löschen.` |
| F52 | S220 | Ausrede: PR steht, Worktree Ballast | references/vorlagen.md | `Er bleibt, bis die Arbeit gelandet ist.` |
| F53 | S221 | Ausrede: anderen Worktree aufräumen | references/vorlagen.md | `Alles andere gehört dem Host.` |
| F54 | S222 | Ausrede: --force schließt nur ab | references/vorlagen.md | ``--force` zerstört sie endgültig.` |
| F55 | S223 | Ausrede: rotes Merge-Ergebnis flaky | references/vorlagen.md | `Ein rotes Merge-Ergebnis stoppt alles.` |
| F56 | S224 | Ausrede: Basis offensichtlich main | references/vorlagen.md | `Abzweigpunkt bestätigen oder fragen.` |
| F57 | S225 | Ausrede: Push abgelehnt, Force-Push | references/vorlagen.md | `Force-Push nur auf ausdrücklichen Wunsch von Sir.` |
| N01 | neu | Gate: grüne Suite an Commit-ID gebunden, Baum sauber | SKILL.md | `grüne Suite auf dem aktuellen Commit vor dem Menü` |
| N02 | neu | Gate: Menü gesperrt ohne Tests, Basis, Erkennung | SKILL.md | `bestätigte Basis, Menü vor Wahl` |
| N03 | neu | Gate: Wahl nur mit Wortlaut von Sir, discard nur mit getipptem Wort | SKILL.md | `discard nur mit getipptem `discard`` |
| N04 | neu | Gate: Merge-Ergebnis auf der Basis, Spitze enthalten, vor Bereinigung | SKILL.md | `Merge-Ergebnis grün (auf der Basis, Spitze enthalten) vor Bereinigung` |
| N05 | neu | Gate: Bereinigung nach Herkunft, fremde Worktrees nie, direkte Kinder von .worktrees/ und worktrees/ | references/vorlagen.md | `Anderer Worktree (Host, auch `.claude/worktrees/`)` |
| N06 | neu | Gate: --force nur nach Entscheidung delete | SKILL.md | ``--force` nur nach Entscheidung `delete`` |
| N07 | neu | Gate: Detached HEAD im normalen Repo erst Branch anlegen; Detached ohne Verwerfen und Merge | SKILL.md | `Jeder Abschlusspfad (merge, pr, keep, discard, rotes Merge-Ergebnis, verweigerte Entfernung, Abbruch) hat eigene Regeln.` |
| N08 | neu | Gate: Namen und Adressen validiert, kein Einsetzen von Optionen in git-Befehle | references/vorlagen.md | `Bei `refused` ist `--branch-delete none`, bis die Entfernung gelungen ist.` |
| N09 | neu | git pull ist Netzzugriff: nur mit Freigabe von Sir | SKILL.md | `Netzzugriff: nur mit Freigabe von Sir` |
| N10 | neu | Push nur auf den zugewiesenen Branch | SKILL.md | `Push nur auf den zugewiesenen Branch (` |
| N11 | neu | Grenzen des Gates ehrlich benannt | SKILL.md | `Das Gate beweist weder, dass Git lief` |
| N12 | neu | Verdrahtung: god-verify, god-debug, god-worktree | SKILL.md | `Isolierter Arbeitsbereich zuvor: `god-worktree`.` |
