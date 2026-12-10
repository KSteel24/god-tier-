---
name: god-engineer
description: Code schreiben, ändern, refaktorieren oder Fehler im Code beheben. Startet den TDD-Gate.
---
Vor jeder Codeänderung den Gate benutzen: `python3 -B .claude/skills/god-tdd/scripts/tdd_gate.py <red|green|refactor|suite|check|status|reset>`.
Ausgabe `REGELVERSTOSS` ist bindend: Schritt wiederholen. Abschluss nur nach `check`.
Bei Fehlersuche stattdessen `god-debug`.
