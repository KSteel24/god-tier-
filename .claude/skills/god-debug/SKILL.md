---
name: god-debug
description: Bug, Testfehlschlag, unerwartetes Verhalten oder Build-Fehler untersuchen, bevor ein Fix vorgeschlagen wird. Startet den Debug-Gate.
---
Vor jedem Fix den Gate benutzen: `python3 -B .claude/skills/god-debug/scripts/debug_gate.py <evidence|hypothesis|test|repro|fix|verify|discussed|no-cause|check|status|reset>`.
Ausgabe `REGELVERSTOSS` ist bindend. Fix erst nach bestätigter Hypothese, Abschluss nur nach `check`.
