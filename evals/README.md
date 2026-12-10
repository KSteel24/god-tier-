# evals: A/B-Raster für Skills

Misst, ob ein Skill Ergebnisse verbessert oder nur Token kostet. Lokal, ohne Telemetrie; einziger Netzzugriff ist der Modelllauf (`claude -p`).

## Aufbau
- `tasks.py`: 5 Code-Aufgaben (T1 bis T5) aus echten Fix-Commits (Elternstand als Fixture, Testdatei des Fix-Commits als verdeckter Grader; T5 mit eigenem Szenariotest nach NOTICE-Liste) und 5 Abruf-Aufgaben (S1 bis S5) mit berechneter Wahrheit.
- `evalkit.py`: Fixtures per `git archive` (kein `.git`, `.claude` heißt `dotclaude`), Grader, Stream-JSON-Auswertung.
- `selftest.py`: validiert die Grader (verdeckter Test rot auf Elternstand, grün auf Fix-Stand) und schreibt `baselines.json`. Vor jedem Lauf ausführen.
- `run_ab.py`: Zellen = Skill × Aufgabe × Arm × Wiederholung. Arme: `plain` (kein Skill), `skill` (genau ein Skill installiert, Auto-Auslösung), `forced` (installiert + Aufruf angewiesen).
- `report.py <tag>`: Tabellen Qualität (Ziel = Anteil der vor dem Fix roten Tests, die grün sind), Iterationen (Züge, Tool-Aufrufe, Testläufe), Token und Kosten.

## Grenzen (Selbstauskunft)
- Kleines n (Wiederholungen pro Zelle begrenzt), Modell nicht deterministisch: Unterschiede unter ca. 0.1 Ziel oder 15 % Kosten sind Rauschen.
- Fixtures ohne `.git`; Zugriffe außerhalb werden nur erkannt (Feld `contaminated`), nicht verhindert.
- Eingebaute Skills der CLI (z. B. `debug`, `verify`) sind in allen Armen geladen.
- Abruf-Aufgaben sind aus dem Repo-Stand abgeleitet, keine Mitschnitte realer Sitzungen (Sitzungsprotokolle liegen nicht im Repo).
- `run1` war ein Pilot mit fehlerhaftem Regelsatz (Tests nicht abschwächen) und zu leichten Fragen, nur zur Info.
