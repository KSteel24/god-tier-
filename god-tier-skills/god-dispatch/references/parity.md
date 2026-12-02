# Parity-Liste: dispatching-parallel-agents (SKILL.md, 167 Zeilen)

Quelle: obra/superpowers, Commit 22f0b463e7a5e579904dd6211a520321035526f7, MIT. Q: S = SKILL.md, Zahl = Zeilen der Quelle. Token = Textstelle, die im Ort stehen muss (Prüfung per Skript beim Bau, exakte Schreibung).
Übersetzt ins Deutsche; Dateinamen, Testnamen und Code bleiben. Entfallen: nichts (Gliederungsüberschriften "Overview", "When NOT to Use" in Wann nutzen und Beispieldatei zusammengelegt). Hinzugekommen: N01 bis N08.

| ID | Q | Funktion | Ort | Token |
|---|---|---|---|---|
| F01 | S3 | Trigger: 2+ unabhängige Aufgaben ohne geteilten Zustand oder Abhängigkeit | SKILL.md | `Zwei oder mehr unabhängige Aufgaben ohne geteilten Zustand` |
| F02 | S10 | Agents mit isoliertem Kontext, Anweisungen genau zuschneiden | SKILL.md | `mit isoliertem Kontext delegieren` |
| F03 | S10 | Agents erben nie Sitzungskontext oder Verlauf | SKILL.md | `Sie erben nie Sitzungskontext oder Verlauf` |
| F04 | S10 | Schont den eigenen Kontext für die Koordination | SKILL.md | `schont zugleich den eigenen Kontext für die Koordination` |
| F05 | S12 | Mehrere unverwandte Fehlschläge nacheinander verschwenden Zeit, parallel möglich | SKILL.md | `nacheinander zu untersuchen verschwendet Zeit` |
| F06 | S14 | Grundsatz: ein Agent je unabhängiger Problemdomäne, gleichzeitig | SKILL.md | `Ein Agent je unabhängiger Problemdomäne.` |
| F07 | S18-34 | Entscheidungsbaum: Fehlschläge, unabhängig, parallel möglich | SKILL.md | `Entscheidungsbaum: Mehrere Fehlschläge? Unabhängig?` |
| F08 | S28-32 | Verwandt: einzelner Agent; geteilter Zustand: sequentielle Agenten | SKILL.md | `ein einzelner Agent untersucht alles` |
| F09 | S37 | 3+ Testdateien mit verschiedenen Ursachen | SKILL.md | `3+ Testdateien scheitern mit verschiedenen Ursachen` |
| F10 | S38 | Mehrere Teilsysteme unabhängig defekt | SKILL.md | `mehrere Teilsysteme unabhängig defekt` |
| F11 | S39 | Jedes Problem ohne Kontext der anderen verständlich | SKILL.md | `ohne Kontext der anderen verständlich` |
| F12 | S40 | Kein geteilter Zustand zwischen Untersuchungen | SKILL.md | `kein geteilter Zustand zwischen den Untersuchungen` |
| F13 | S43 | Nicht nutzen: verwandte Fehlschläge | SKILL.md | `verwandten Fehlschlägen (ein Fix könnte andere beheben)` |
| F14 | S44 | Nicht nutzen: Gesamtzustand nötig | SKILL.md | `Bedarf am Gesamtzustand des Systems` |
| F15 | S45 | Nicht nutzen: Agents würden sich stören | SKILL.md | `Agents würden sich stören (gleiche Dateien, gleiche Ressourcen)` |
| F16 | S133 | Nicht nutzen: explorative Fehlersuche | SKILL.md | `explorativer Fehlersuche (man weiß noch nicht, was defekt ist)` |
| F17 | S49-56 | Schritt 1: Domänen nach Defekt gruppieren, Beispiel A/B/C | SKILL.md | `Fehlschläge nach dem gruppieren, was defekt ist` |
| F18 | S56 | Jede Domäne unabhängig, Tool-Freigabe berührt Abbruch nicht | SKILL.md | `berührt die Abbruch-Tests nicht` |
| F19 | S60-64 | Schritt 2: Umfang, Ziel, Grenzen, erwartete Ausgabe | SKILL.md | `**konkreten Umfang** (eine Testdatei oder ein Teilsystem), **klares Ziel** (diese Tests bestehen), **Grenzen** (anderen Code nicht ändern), **erwartete Ausgabe** (Zusammenfassung von Befund und Fix)` |
| F20 | S68 | Schritt 3: alle Aufrufe in derselben Antwort, laufen parallel | SKILL.md | `Alle Subagent-Aufrufe in derselben Antwort absetzen, dann laufen sie parallel.` |
| F21 | S70-75 | Dispatch-Beispiel mit drei Subagenten | references/prompt-muster.md | `Subagent (general-purpose): "Fix batch-completion-behavior.test.ts failures"` |
| F22 | S77 | Mehrere Aufrufe in einer Antwort = parallel, einer je Antwort = sequentiell | SKILL.md | `Mehrere Aufrufe in einer Antwort = parallele Ausführung. Einer je Antwort = sequentiell.` |
| F23 | S81-85 | Schritt 4: Zusammenfassungen lesen, Konflikte, Suite, integrieren | SKILL.md | `jede Zusammenfassung lesen` |
| F24 | S89-92 | Gute Prompts: fokussiert, selbstständig, konkret bei der Ausgabe | SKILL.md | `**Fokussiert:** eine klare Problemdomäne.` |
| F25 | S94-113 | Voller Beispielprompt | references/prompt-muster.md | `Erhöhe NICHT einfach Timeouts - finde das eigentliche Problem.` |
| F26 | S95-99 | Beispielprompt nennt Tests mit Erwartungen | references/prompt-muster.md | `"should properly track pendingToolCount" - erwartet 3 Ergebnisse, bekommt 0` |
| F27 | S117-118 | Zu breit versus konkret | references/prompt-muster.md | `**❌ Zu breit:** "Repariere alle Tests" - der Agent verirrt sich` |
| F28 | S120-121 | Kein Kontext versus Kontext | references/prompt-muster.md | `**✅ Kontext:** Fehlermeldungen und Testnamen einfügen` |
| F29 | S123-124 | Keine Grenzen versus Grenzen | references/prompt-muster.md | `**✅ Grenzen:** "Produktionscode NICHT ändern" oder "Nur Tests reparieren"` |
| F30 | S126-127 | Vage Ausgabe versus konkrete Ausgabe | references/prompt-muster.md | `**✅ Konkret:** "Zusammenfassung von Ursache und Änderungen zurückgeben"` |
| F31 | S129-134 | Wann NICHT nutzen, vier Fälle | references/prompt-muster.md | `**Geteilter Zustand:** Agents würden sich stören` |
| F32 | S136-159 | Beispiel aus der Praxis: Szenario, Fehlschläge, Entscheidung | references/prompt-muster.md | `**Szenario:** 6 Testfehlschläge in 3 Dateien nach großem Refactoring` |
| F33 | S147-152 | Beauftragung Agent 1 bis 3 | references/prompt-muster.md | `Agent 3 → Fix tool-approval-race-conditions.test.ts` |
| F34 | S154-159 | Ergebnisse der drei Agents und Integration | references/prompt-muster.md | `**Integration:** Alle Fixes unabhängig, keine Konflikte, gesamte Suite grün` |
| F35 | S163-164 | Verifikation: jede Zusammenfassung prüfen | SKILL.md | `**Jede Zusammenfassung prüfen**, verstehen, was sich änderte` |
| F36 | S165 | Verifikation: auf Konflikte prüfen | SKILL.md | `**Auf Konflikte prüfen**: gleichen Code bearbeitet?` |
| F37 | S166 | Verifikation: ganze Suite | SKILL.md | `**Ganze Suite laufen lassen**: alle Fixes zusammen.` |
| F38 | S167 | Verifikation: Stichprobe, Agents machen systematische Fehler | SKILL.md | `**Stichprobe**: Agents machen systematische Fehler.` |
| N01 | neu | Gate erzwingt Reihenfolge und Regeln der Beauftragung | scripts/dispatch_gate.py | `Gate fuer god-dispatch` |
| N02 | neu | Tests für das Gate | scripts/test_dispatch_gate.py | `test_report_parallel_path` |
| N03 | neu | Abschlusspfade mit eigenen Regeln | SKILL.md | `Jeder Abschlusspfad hat eigene Regeln` |
| N04 | neu | Tests mit -B -I | SKILL.md | `python3 -B -I scripts/test_dispatch_gate.py` |
| N05 | neu | Verdrahtung, Fallback ohne Subagenten, Grenzen | SKILL.md | `Keine Subagenten verfügbar` |
| N06 | neu | Parallel nur in einer Antwort, sequentiell nie gleichzeitig | scripts/dispatch_gate.py | `Parallel heisst: alle Beauftragungen in EINER Antwort` |
| N07 | neu | Domänen ohne Überschneidung | scripts/dispatch_gate.py | `Agents wuerden sich ueberschneiden` |
| N08 | neu | Integration nur sauber: Konflikte, Suite, Stichprobe; Abbruch entsperrt keinen Bericht | scripts/dispatch_gate.py | `Integration fehlt oder ist nicht sauber: Bericht gesperrt.` |
