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
Gates, die nach 2026-12-02 gebaut werden, tragen die Härtung des Baukastens (Reset nur mit `--force` für fremde Dateien, Steuer- und Bidi-Filter, Längengrenze, `num`-Parser). Frühere Gates (tdd, debug, verify, plan, worktree) übernehmen sie erst beim Neubau; ihre Testdateien passen bis dahin nicht zum aktuellen `kittests.txt`.
