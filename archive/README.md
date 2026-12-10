# Archiv

Stillgelegte Skills. Nicht aktiv: Claude lädt nur `.claude/skills/`. `sync-global.ps1` kopiert dieses Verzeichnis nicht, entfernt aber jeden hier archivierten Skill aus `~/.claude/skills/` (mit Backup).

| Skill | Ersetzt durch | Grund | Stand |
|---|---|---|---|
| `test-driven-development` (obra/superpowers, MIT) | `god-tdd` | Kompilierte Fassung mit gleicher Funktion, 72 % weniger Dauerkontext, doppelte Trigger vermieden | 2026-12-01 |
| `systematic-debugging` (obra/superpowers, MIT, mit 3 Zusatzdateien) | `god-debug` | Kompilierte Fassung mit gleicher Funktion, SKILL.md 283 auf 68 Zeilen, doppelte Trigger vermieden | 2026-12-01 |
| `verification-before-completion` (obra/superpowers, MIT) | `god-verify` | Kompilierte Fassung mit gleicher Funktion, SKILL.md 120 auf 64 Zeilen, Gate bindet Evidenz an den Arbeitsbaum, doppelte Trigger vermieden | 2026-12-01 |
| `writing-plans` (obra/superpowers, MIT) | `god-plan` | Kompilierte Fassung mit gleicher Funktion, SKILL.md 204 auf 64 Zeilen, Gate prüft Vollständigkeit und Atomarität, doppelte Trigger vermieden | 2026-12-02 |
| `using-git-worktrees` (obra/superpowers, MIT) | `god-worktree` | Kompilierte Fassung mit gleicher Funktion, SKILL.md 167 auf 53 Zeilen, Gate erzwingt Reihenfolge und Regeln der Einrichtung, doppelte Trigger vermieden | 2026-12-02 |

Wiederherstellen: Ordner aus `archive/skills/` zurück nach `.claude/skills/` und `god-tier-skills/` kopieren, den Ersatz archivieren.
| `dispatching-parallel-agents` (obra/superpowers, MIT) | `god-dispatch` | Kompilierte Fassung mit gleicher Funktion, SKILL.md 167 auf 47 Zeilen, Gate erzwingt Reihenfolge und Regeln der Beauftragung, doppelte Trigger vermieden | 2026-12-02 |
| `receiving-code-review` (obra/superpowers, MIT) | `god-review-receive` | Kompilierte Fassung mit gleicher Funktion, SKILL.md 205 auf 62 Zeilen, Gate erzwingt Prüfen vor Umsetzen, Reihenfolge, Testbelege und Floskel-Filter, doppelte Trigger vermieden | 2026-12-02 |
| `finishing-a-development-branch` (obra/superpowers, MIT) | `god-branch-finish` | Kompilierte Fassung mit gleicher Funktion, SKILL.md 225 auf 68 Zeilen, Gate erzwingt Tests, Basis, Wahl von Sir und Bereinigung nach Herkunft, doppelte Trigger vermieden | 2026-12-02 |
| `token-surgeon` (eigen) | nichts | Eval 2026-12-10 (n=3, 45 Läufe): löst bei Abruffragen nie aus (0/15), erzwungen +45 % Kosten bei gleicher Qualität | 2026-12-10 |
| `god-engineer-prosa`, `god-debug-prosa` (eigen / kompiliert) | Minimal-Trigger auf `tdd_gate.py` und `debug_gate.py` | Eval 2026-12-10: kein Qualitätsgewinn der Prosa (Δ Ziel ≤ 0,02), +8 bis +10 % Kosten. Volltext zur Wiederherstellung: Inhalt nach `.claude/skills/<skill>/` kopieren | 2026-12-10 |
| `requesting-code-review` (obra/superpowers, MIT) | eingebautes `/code-review`, `god-review-receive` | Überschneidung der Trigger, keine Skript-Gate-Funktion | 2026-12-10 |
| `god-engineer` | `god-tdd` (löst denselben Gate aus) | 7-Zeilen-Trigger ohne eigene Funktion, Prosa schon in `god-engineer-prosa` | 2026-12-10 |
| `god-polymath`, `god-researcher`, `god-strategist`, `god-creator`, `god-automator` (eigen) | nichts | Allgemeinwissen ohne Gate, Eval 2026-12-10 zeigte bei vergleichbaren Prosa-Skills keinen Qualitätsgewinn (Entscheidung Sir) | 2026-12-10 |
| `god-secops`, `app-builder` (eigen) | nichts | Eval run3 2026-12-10: secops 0,857 → 0,831 bei +24 % Kosten, app-builder 1,0 → 1,0 (nie ausgelöst) (Entscheidung Sir) | 2026-12-10 |
| `ui-ux-core` (lange Prosa, jetzt `ui-ux-core-prosa`) | 5-Zeilen-Kriterien in `ui-ux-core` | Eval run3: +0,03 Qualität bei +70 % Kosten, nur die prüfbaren Kriterien behalten (Entscheidung Sir) | 2026-12-10 |
