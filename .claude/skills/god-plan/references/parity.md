# Parity-Liste: writing-plans (SKILL.md, 204 Zeilen)

Quelle: obra/superpowers, Commit 22f0b463e7a5e579904dd6211a520321035526f7, MIT. Q: S = SKILL.md, Zahl = Zeilen der Quelle. Token = Textstelle, die im Ort stehen muss (Prüfung per Skript beim Bau).
Ersetzt: Speicherort `docs/superpowers/plans/` durch `docs/plans/`; "your human partner" durch "Sir"; die Ansage nennt `god-plan`; Verweise auf `executing-plans` und Superpowers-Pfade entfallen, weil sie dort nicht vorhanden sind. Entfallen: nichts. Hinzugekommen: N01 bis N05.

| ID | Q | Funktion | Ort | Token |
|---|---|---|---|---|
| F01 | S3 | Trigger: Spezifikation für mehrstufige Aufgabe, vor Code | SKILL.md | `bevor Code angefasst wird` |
| F02 | S10 | Leser kennt Codebasis und Spezifikation nicht | SKILL.md | `der diese Codebasis und diese Spezifikation nicht gesehen hat` |
| F03 | S10 | Was dokumentiert werden muss | SKILL.md | `welche Tests jede Aufgabe beweisen` |
| F04 | S10 | Mundgerechte Aufgaben, DRY, YAGNI, TDD, Commits | SKILL.md | `DRY. YAGNI. TDD. Häufige Commits.` |
| F05 | S12 | Ansage zu Beginn | SKILL.md | `Ich nutze den Skill god-plan` |
| F06 | S14 | Kontext Worktree (in der Quelle using-git-worktrees, jetzt god-worktree) | SKILL.md | `god-worktree` |
| F07 | S16-17 | Speicherort, Nutzerwunsch geht vor | SKILL.md | `docs/plans/JJJJ-MM-TT-<name>.md` |
| F08 | S19-21 | Umfangsprüfung: getrennte Pläne je Teilsystem | SKILL.md | `getrennte Pläne zu schreiben, einen je Teilsystem` |
| F09 | S21 | Jeder Plan liefert lauffähige testbare Software | SKILL.md | `für sich lauffähige, testbare Software` |
| F10 | S23-25 | Dateistruktur vor den Aufgaben | SKILL.md | `Hier fallen Zerlegungsentscheidungen` |
| F11 | S27 | Klare Grenzen, eine Verantwortung je Datei | SKILL.md | `jede Datei mit einer Verantwortung` |
| F12 | S28 | Fokussierte Dateien | SKILL.md | `in fokussierten Dateien zuverlässiger` |
| F13 | S29 | Gemeinsam Änderndes zusammen, nach Verantwortung | SKILL.md | `nicht nach technischer Schicht` |
| F14 | S30 | Bestehende Muster, Aufteilung vertretbar | SKILL.md | `etablierten Mustern folgen` |
| F15 | S32 | Struktur bestimmt Aufgabenzuschnitt | SKILL.md | `in sich geschlossene Änderungen` |
| F16 | S36-38 | Aufgabe = kleinste Einheit mit Testzyklus | SKILL.md | `kleinste Einheit mit eigenem Testzyklus` |
| F17 | S38-41 | Falten, nur teilen wo ablehnbar, testbares Ergebnis | SKILL.md | `ablehnen und die Nachbarin annehmen` |
| F18 | S45-50 | Schritt = Handlung mit prüfbarem Ergebnis, 5 Beispiele | SKILL.md | `Handlung mit prüfbarem Ergebnis` |
| F19 | S54-57 | Plan beginnt mit Kopf: Titel und Hinweis | scripts/plan_gate.py | `Für ausführende Agenten` |
| F20 | S61-68 | Kopffelder Ziel, Architektur, Technik, Spezifikation | scripts/plan_gate.py | `**Architektur:**` |
| F21 | S72-75 | Globale Vorgaben wörtlich | references/plan-format.md | `exakten Werten, wörtlich` |
| F22 | S79-87 | Prüffokus, Schweigen der Spezifikation | references/plan-format.md | `Schweigen zu einer Eingabe` |
| F23 | S86-87 | Prüffokus: Test je Zeile in besitzender Aufgabe | references/plan-format.md | `in der Aufgabe ergänzen, die den Code besitzt` |
| F24 | S94-100 | Aufgabenstruktur mit Dateien, exakten Pfaden, Zeilenbereich | scripts/plan_gate.py | `pfad/zur/bestehend.py:123-145` |
| F25 | S102-106 | Schnittstellen Nutzt und Liefert | scripts/plan_gate.py | `**Schnittstellen:**` |
| F26 | S104-106 | Warum der Schnittstellen-Block existiert | references/plan-format.md | `sieht nur die eigene Aufgabe` |
| F27 | S108-119 | Schritte 1 und 2: Test schreiben, Scheitern | scripts/plan_gate.py | `Erwartet: FAIL` |
| F28 | S121-125 | Schritt 3: Signatur, ein Satz zum Ansatz | scripts/plan_gate.py | `Ein Satz zum Ansatz` |
| F29 | S127-137 | Schritte 4 und 5: Bestehen, Commit | scripts/plan_gate.py | `git commit -m` |
| F30 | S142-144 | Schritt fertig bei genau einer vernünftigen Sache | SKILL.md | `genau eine vernünftige Sache schreiben kann` |
| F31 | S146-147 | Testschritt: Name und Assertions mit exakten Werten | SKILL.md | `Name des Tests und seine Assertions` |
| F32 | S148-151 | Codeschritt: Signatur, Rumpf nur bei Algorithmus | SKILL.md | `Den Rumpf schreibt der Implementierer` |
| F33 | S152-153 | Verifikationsschritt: Befehl und Ausgabe | SKILL.md | `die Ausgabe, die Bestehen bedeutet` |
| F34 | S154-155 | Verweis auf andere Aufgabe | SKILL.md | `Verweis auf eine andere Aufgabe` |
| F35 | S157-159 | Plan = Menge der Entscheidungen, nicht Code | SKILL.md | `hat den Code geschrieben` |
| F36 | S159-161 | Platzhalter, die nichts entscheiden | SKILL.md | `Tests für das Obige schreiben` |
| F37 | S165 | Selbstprüfung ist Checkliste, kein Subagent | SKILL.md | `kein Subagenten-Aufruf` |
| F38 | S167 | Prüfung 1 Spezifikationsabdeckung | SKILL.md | `Spezifikationsabdeckung` |
| F39 | S169 | Prüfung 2 Schrittscan, Transkript | SKILL.md | `ein Transkript` |
| F40 | S171 | Prüfung 3 Typkonsistenz mit Beispiel | SKILL.md | `clearFullLayers()` |
| F41 | S173 | Prüfung 4 Prüffokus, leerer Abschnitt | SKILL.md | `geprüft und nichts gefunden` |
| F42 | S175 | Prüfung 5 Verhältnis zur Spezifikation | SKILL.md | `Transkript des Programms, kein Plan` |
| F43 | S177 | Direkt beheben, fehlende Aufgabe ergänzen | SKILL.md | `direkt beheben` |
| F44 | S181-185 | Übergabe: verlinken, Ausführungsmethode, Prüfung abwarten | references/handoff.md | `Ausführungsmethode` |
| F45 | S187-194 | Zwei Optionen und Empfehlung mit Begründung | references/handoff.md | `Subagenten-getrieben:` |
| F46 | S192 | Option Nativ | references/handoff.md | `Läuft gut mit einem Sitzungsmodell der mittleren Klasse` |
| F47 | S196-198 | Methode bereits vorgegeben: Text | references/handoff.md | `Wenn eine Ausführungsmethode bereits vorgegeben wurde` |
| F48 | S200-204 | Subagenten: je Aufgabe einer, Nativ: der Reihe nach | references/handoff.md | `dispatching-parallel-agents` |
| N01 | neu | Gate prüft Plan-Vollständigkeit und Atomarität | scripts/plan_gate.py | `Plan-Gate` |
| N02 | neu | Tests für das Gate | scripts/test_plan_gate.py | `test_good_plan_passes` |
| N03 | neu | Vorlage per template-Befehl | scripts/plan_gate.py | `TEMPLATE` |
| N04 | neu | Aufruf der Tests mit -I | SKILL.md | `python3 -I scripts/test_plan_gate.py` |
| N05 | neu | Verdrahtung, Fallbacks, Grenzen | SKILL.md | `Keine Spezifikation vorhanden` |
