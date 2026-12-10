---
name: god-debug
description: Bug, Testfehlschlag, unerwartetes Verhalten oder Build-Fehler untersuchen, bevor ein Fix vorgeschlagen wird. Startet den Debug-Gate.
---
`G="python3 -B .claude/skills/god-debug/scripts/debug_gate.py"`. Reihenfolge ist Pflicht, `REGELVERSTOSS` bindet:
1. `$G evidence <Beobachtung>` (Fehlermeldung, Verhalten). Dann `$G repro <Exit-Code>` des fehlschlagenden Repro-Tests (muss ≠ 0 sein).
2. `$G hypothesis --because <Beleg> <Hypothese>`, prüfen, dann `$G test confirmed|refuted`. Kein Fix vor `confirmed`.
3. Fix, dann `$G fix worked|failed [Text]` und `$G verify <Exit-Code>` der Tests (0 = grün). Nach 3 gescheiterten Fixes: mit Sir besprechen, `$G discussed <Ergebnis>`.
4. Keine Ursache auffindbar: `$G no-cause --handling <…> --monitoring <…> <Zusammenfassung>`.
5. Vor "fertig": `$G check`. Zustand: `$G status`.
