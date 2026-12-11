---
name: stop-slop
description: Entfernt typische KI-Schreibmuster aus Texten (Gedankenstriche, Floskeln, Kontrastschablonen, Füllwörter). Startet den Slop-Gate. Nutzen beim Schreiben, Überarbeiten oder Prüfen von Texten auf Deutsch oder Englisch.
---
Text in eine Datei schreiben, dann `G="python3 -B .claude/skills/stop-slop/scripts/slop_gate.py"`:
1. `$G check <Datei>` listet Befunde mit Zeile. Befunde umschreiben, `check` wiederholen, bis `SAUBER`.
2. `$G release <Datei>` vor der Ausgabe. Nur der unveränderte, saubere Text wird freigegeben; jede Änderung danach braucht ein neues `check`.
3. Ausgeben: nur der freigegebene Text. Zitate (`>`-Zeilen) und Codeblöcke sind ausgenommen, höchstens 30 % des Textes.
Nicht prüfbar, selbst beachten: keine Dreierlisten aus Reflex, keine Doppelungen, erster Satz trägt die Kernaussage, Fachbegriffe und echte Zitate bleiben.
Doku und Kommentare zusätzlich: Löst ein Leser ohne Chatverlauf, PR und Entwurf jeden Verweis auf und kann jede Aussage prüfen? Sonst die tragenden Fakten im Ist-Zustand neu formulieren; Entstehungsgeschichte ("früher", "nicht mehr", "im Review verworfen") und tote Verweise streichen.
