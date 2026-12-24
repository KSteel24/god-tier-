# Baukasten für God-Tier-Gate-Skripte

Lokale Bauwerkzeuge, kein Teil eines Skills, kein Netz, nicht synchronisiert (zweite Skript-Ausnahme neben `vet-scan.sh` und `validate_skill.py` des Assimilators).

| Datei | Zweck |
|---|---|
| `gatekit.txt` | Gemeinsamer Kern: Sperrdatei, atomares Laden/Speichern, Bereinigung, Ereignisprotokoll, `run_gate()` mit `reset [--force]` |
| `kittests.txt` | Gemeinsame Robustheitstests (Mixin `Robust`) |
| `assemble.py` | `assemble.py gate <domain.txt> <ziel>` und `assemble.py tests <header> <body> <ziel>` |
| `mutate.py` | `mutate.py <skilldir> <skript> <tests> <mutants.py|->` Mutationsläufer, Exit 1 bei Überlebenden oder veralteten Mustern |
| `kit_mutants.py` | 12 Kernmutanten |
| `selftest.py` | Beweist, dass die Werkzeuge scheitern können (`python3 -B -I scripts/kit/selftest.py`) |
| `skills/<name>/` | Persistierte Quellen je Skill (`domain.txt`, `test_header.txt`, `test_body.txt`, `mutants.py`) |

## Vertrag der Testklasse
Bereitzustellen: `mod, tmp, state, read_cmd, run_cmd, simple_args(text), simple(text)`.
`simple(text)` MUSS den Text bis in `events[-1]["text"]` tragen, sonst scheitert `test_robust_simple_text_reaches_the_event_log`. Beispiel: ein Befehl, dessen Handler `join(a.text)` ins Ereignisprotokoll schreibt.
`valid()` muss alle Schlüssel von `empty()` verlangen.

## Parity
`python3 -B -I scripts/parity_check.py <skill>/references/parity.md <original>`: exakte Schreibung, Exit 1 bei fehlendem Token, Exit 2 bei falscher Nutzung. Zeilen im Format `| F01 | S3 | Beschreibung | Ort | `token` |`; per Python schreiben, nie per Shell (Backticks).

## Stand der Härtung
Seit 2026-12-10 laufen alle Zustandsautomaten auf dem gehärteten Kern: tdd, debug, verify, worktree, dispatch, review, branchfinish. Bauen mit `python3 scripts/kit/rebuild.py <kit> <skill-ordner> <skript> <test>` (schreibt in `.claude/skills/` und `god-tier-skills/`), danach Tests und `mutate.py` mit der Mutantendatei des Skills. `mutants.py` darf `SKIP` (für das Gate äquivalente Kernmutanten, z. B. ohne before-Hook) und `EQUIV` (begründet äquivalente Domänenmutanten) enthalten. `run_gate` kennt `globals_(ap)` (globale Optionen) und `extra(a, path, lock)` (zusätzliches Argument für Handler, nutzt verify für den Arbeitsbaum).
Seit 2026-12-24 auch `god-design-system` (`design_gate.py`: `concept`/`check`/`scan`; Quellen unter `skills/design/`, Bauen mit `python3 -B scripts/kit/rebuild.py design god-design-system design_gate.py test_design_gate.py`).
Ausnahme `god-plan`: zustandsloser Linter (`check`/`template`), nicht zustandsbasiert; übernimmt nur `clean` und die strenge Zahlenprüfung des Kerns, ohne Kit-Quelle.
Seit 2026-12-10 auch `stop-slop` (`slop_gate.py`: `check`/`release`, 122 Tests, 150 Mutanten; Quellen unter `skills/slop/`). `mutate.py` prüft zuerst den Grundlauf ohne Mutation und bricht bei roten Tests ab (Exit 2), sonst gälte jeder Mutant als gefangen. Mutanten des PreToolUse-Wächters liegen unter `skills/hooks/` (Aufruf siehe `.claude/hooks/README.md`).
