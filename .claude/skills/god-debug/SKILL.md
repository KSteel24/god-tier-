---
name: god-debug
description: Bug, Testfehlschlag, unerwartetes Verhalten oder Build-Fehler untersuchen, bevor ein Fix vorgeschlagen wird. Startet den Debug-Gate.
---
`G="python3 -B .claude/skills/god-debug/scripts/debug_gate.py"`. Reihenfolge ist Pflicht, `REGELVERSTOSS` bindet:
1. `$G evidence <Beobachtung>` (Fehlermeldung, Verhalten).
2. `$G hypothesis --because <Beleg> <Hypothese>`, prüfen, dann `$G test confirmed|refuted`.
3. Erst nach `confirmed`: `$G repro <Exit-Code>` des fehlschlagenden Repro-Tests (muss ≠ 0 sein). Dann Fix.
4. `$G fix worked|failed [Text]`, dann `$G verify <Exit-Code>` der Tests (0 = grün). Nach 3 gescheiterten Fixes mit Sir besprechen, `$G discussed <Ergebnis>`.
5. Keine Ursache auffindbar: `$G no-cause --handling <…> --monitoring <…> <Zusammenfassung>`.
6. Vor "fertig": `$G check`. Weiterer, unabhängiger Fehler: erst `$G reset`. Zustand: `$G status`.
