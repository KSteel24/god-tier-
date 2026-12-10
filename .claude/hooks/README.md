# PreToolUse-Wächter

`pretool_guard.py` läuft vor jedem `Bash`-, `Edit`-, `Write`-, `MultiEdit`- und `NotebookEdit`-Aufruf (`.claude/settings.json`, Abschnitt `hooks`). Lokal, ohne Netz, schreibt nichts.

| Wirkung | Auslöser |
|---|---|
| Blockiert (Exit 2) | `git commit/merge/push/am/rebase/cherry-pick` mit `--no-verify` (bei commit und merge auch `-n`, auch im Kurzbündel wie `-an`), `git -c core.hooksPath=…`, `git config core.hooksPath` |
| Blockiert | Schreiben, Löschen, Verschieben, Umleiten oder Inline-Code auf `.tdd-/.debug-/.verify-/.worktree-/.dispatch-/.review-/.branchfinish-/.slop-state.json` (und `.lock`); Änderungen unter `.git/hooks` |
| Fragt nach Sir | Änderungen an `.claude/hooks/*` und `.claude/settings(.local).json` |
| Erlaubt | Lesen der Zustandsdateien, jeder Aufruf eines `*_gate.py`, Heredoc-Texte (Commit-Nachrichten, Dokumentation) |

Erkannt werden direkte Befehle, `;`/`&&`/`|`-Ketten, `$(…)`, Backticks, `sh/bash/zsh/dash -c`, `eval` und Heredocs an Interpretern (bis Tiefe 3). Kaputte Eingabe blockiert nicht (Exit 1).

**Grenzen:** verschleierte Dateinamen, eigene Skriptdateien, fremde Programme und der Weg über ein anderes Werkzeug sieht der Wächter nicht. Er schützt gegen Versehen und Gewohnheit, nicht gegen Absicht. Der Git-Hook aus `scripts/install-hooks.sh` bleibt die zweite Schicht.

## Prüfen
```
python3 -B -I .claude/hooks/test_pretool_guard.py
S=$(mktemp -d); mkdir -p $S/g/scripts; cp .claude/hooks/pretool_guard.py .claude/hooks/test_pretool_guard.py $S/g/scripts/
python3 -B scripts/kit/mutate.py $S/g pretool_guard.py test_pretool_guard.py scripts/kit/skills/hooks/mutants.py --no-kit
```
Abschalten: `hooks` aus `.claude/settings.json` entfernen (fragt nach).
