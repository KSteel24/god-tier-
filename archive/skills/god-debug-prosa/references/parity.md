# Parity-Liste: systematic-debugging (SKILL.md 283, root-cause-tracing.md 163, defense-in-depth.md 122, condition-based-waiting.md 115 Zeilen)

Quelle: obra/superpowers, Commit 22f0b463e7a5e579904dd6211a520321035526f7, MIT. Q: S = SKILL.md, R = root-cause-tracing, D = defense-in-depth, C = condition-based-waiting, Zahl = Zeilen der Quelle. Token = Textstelle, die im Ort stehen muss (Prüfung per Skript beim Bau).
Ersetzt: "your human partner" durch "Sir"; die Quell-Verweise auf `test-driven-development` zeigen auf `god-tdd`. Die Ablaufdiagramme (dot) stehen als Textabläufe. Entfallen: nichts. Hinzugekommen: N01 bis N04.

| ID | Q | Funktion | Ort | Token |
|---|---|---|---|---|
| F01 | S3 | Trigger: jeder Fehler, vor Fix-Vorschlag | SKILL.md | `bevor ein Fix vorgeschlagen wird` |
| F02 | S10 | Kernprinzip: Ursache zuerst, Symptomfix = Scheitern | SKILL.md | `Symptomkorrekturen sind Scheitern` |
| F03 | S12 | Buchstabe verletzen = Geist verletzen | SKILL.md | `Geist der Fehlersuche` |
| F04 | S14-18 | Eisernes Gesetz | SKILL.md | `KEINE FIXES OHNE VORHERIGE URSACHENUNTERSUCHUNG` |
| F05 | S20 | Phase 1 offen: kein Fix-Vorschlag | SKILL.md | `kein Fix-Vorschlag` |
| F06 | S24-30 | Einsatz bei jedem technischen Problem, 6 Fälle | SKILL.md | `Integrationsprobleme` |
| F07 | S32-37 | Besonders bei 5 Situationen | SKILL.md | `Notfälle verleiten zum Raten` |
| F08 | S39-42 | Nie überspringen, 3 Gründe | SKILL.md | `systematisch ist schneller als Herumstochern` |
| F09 | S46 | Jede Phase vollständig vor der nächsten | SKILL.md | `Jede Phase vollständig abschließen` |
| F10a | S52-56 | Fehlermeldungen vollständig lesen | SKILL.md | `ganze Stacktraces` |
| F10b | S52-56 | Zeilennummern, Pfade, Codes notieren | references/phases.md | `Zeilennummern, Dateipfade, Fehlercodes notieren` |
| F11 | S58-62 | Reproduzieren, sonst Daten sammeln | SKILL.md | `Nicht reproduzierbar: mehr Daten sammeln` |
| F12 | S64-68 | Letzte Änderungen prüfen | SKILL.md | `Umgebungsunterschiede` |
| F13 | S70-85 | Mehrkomponenten: Instrumentierung an jeder Grenze | references/phases.md | `Für JEDE Komponentengrenze` |
| F14 | S87-104 | Beispielskript mehrschichtig | references/phases.md | `codesign --sign` |
| F15 | S106 | Das zeigt, welche Schicht scheitert | references/phases.md | `Welche Schicht scheitert` |
| F16 | S108-118 | Datenfluss zurückverfolgen, an der Quelle fixen | SKILL.md | `An der Quelle beheben, nicht am Symptom` |
| F17a | S122-141 | Phase 2: Referenz vollständig lesen, Unterschiede | SKILL.md | `Nie annehmen, "das kann nicht zählen"` |
| F17b | S138-141 | Phase 2: Abhängigkeiten verstehen | references/phases.md | `Abhängigkeiten verstehen` |
| F18 | S147-150 | Eine konkrete Hypothese | SKILL.md | `Ich glaube, X ist die Ursache, weil Y` |
| F19 | S152-155 | Minimal testen, eine Variable | SKILL.md | `eine Variable zugleich` |
| F20 | S157-160 | Prüfen, sonst neue Hypothese, nichts obendrauf | SKILL.md | `nie weitere Fixes obendrauf` |
| F21 | S162-166 | Wenn man es nicht weiß | SKILL.md | `Ich verstehe X nicht` |
| F22 | S172-177 | Scheiternder Testfall, PFLICHT, god-tdd | SKILL.md | `PFLICHT vor dem Fix` |
| F23 | S179-183 | Ein Fix, keine Zusatzverbesserungen | SKILL.md | `wenn ich schon hier bin` |
| F24 | S185-189 | Fix prüfen, Verifikations-Skill (in der Quelle verification-before-completion, jetzt god-verify) | SKILL.md | `god-verify` |
| F25 | S191-196 | Fix wirkt nicht: zählen, unter 3 zurück, ab 3 Stopp | SKILL.md | `Kein vierter Fix ohne Architekturgespräch` |
| F26 | S198-212 | Architektur hinterfragen, mit Sir besprechen | SKILL.md | `das ist falsche Architektur` |
| F27a | S200-203 | Drei Muster für Architekturproblem | SKILL.md | `massives Refactoring` |
| F27b | S205-208 | Grundsatzfragen | SKILL.md | `aus reiner Trägheit` |
| F28a | S216-228 | Rote Flaggen (kompakt) | SKILL.md | `Hier die Hauptprobleme` |
| F28b | S226-227 | Fettgedruckte Flaggen: Noch ein Versuch, neues Problem woanders | references/rationalizations.md | `Jeder Fix zeigt ein neues Problem an anderer Stelle` |
| F29 | S229-231 | Alle: STOPP, zurück zu Phase 1; 3+ Architektur | SKILL.md | `ALLE bedeuten: STOPP, zurück zu Phase 1` |
| F30 | S233-242 | Signale von Sir, 5 Umlenkungen | references/rationalizations.md | `Hör auf zu raten` |
| F31a | S248 | Ausrede: einfach | references/rationalizations.md | `Der Prozess ist bei einfachen Fehlern schnell` |
| F31b | S249 | Ausrede: Notfall | references/rationalizations.md | `SCHNELLER als Raten und Herumprobieren` |
| F31c | S250 | Ausrede: erst probieren | references/rationalizations.md | `Der erste Fix setzt das Muster` |
| F31d | S251 | Ausrede: Test danach | references/rationalizations.md | `Ungetestete Fixes halten nicht` |
| F31e | S252 | Ausrede: mehrere Fixes | references/rationalizations.md | `Erzeugt neue Fehler` |
| F31f | S253 | Ausrede: Referenz zu lang | references/rationalizations.md | `Teilverständnis garantiert Fehler` |
| F31g | S254 | Ausrede: ich sehe das Problem | references/rationalizations.md | `Symptome sehen ≠ Ursache verstehen` |
| F31h | S255 | Ausrede: noch ein Versuch | references/rationalizations.md | `3+ Fehlschläge = Architekturproblem` |
| F32 | S257-264 | Kurzreferenz, 4 Phasen | references/rationalizations.md | `Fehler behoben, Tests bestehen` |
| F33 | S266-275 | Keine Ursache: 4 Schritte, 95 % | SKILL.md | `95 % der "keine Ursache"-Fälle` |
| F34 | S277-283 | Drei Techniken | SKILL.md | `willkürliche Timeouts durch Bedingungsabfrage ersetzen` |
| F40 | R5-7 | Überblick und Kernprinzip Rückverfolgung | references/root-cause-tracing.md | `Rückwärts durch die Aufrufkette verfolgen` |
| F41 | R11-30 | Wann einsetzen, Ablauf, 4 Fälle | references/root-cause-tracing.md | `Sackgasse` |
| F42 | R34-37 | Schritt 1 Symptom | references/root-cause-tracing.md | `git init failed in ~/project/packages/core` |
| F43 | R39-43 | Schritt 2 unmittelbare Ursache | references/root-cause-tracing.md | `Welcher Code verursacht das direkt` |
| F44 | R45-51 | Schritt 3 Aufrufkette | references/root-cause-tracing.md | `WorktreeManager.createSessionWorktree` |
| F45 | R53-57 | Schritt 4 leerer String als cwd | references/root-cause-tracing.md | `Das ist das Quellcode-Verzeichnis` |
| F46 | R59-64 | Schritt 5 ursprünglicher Auslöser | references/root-cause-tracing.md | `Woher kam der leere String` |
| F47 | R66-83 | Stacktraces ergänzen, Codebeispiel | references/root-cause-tracing.md | `DEBUG git init` |
| F48 | R85 | In Tests console.error statt Logger | references/root-cause-tracing.md | `nicht den Logger` |
| F49 | R87-95 | Ausführen, abgreifen, analysieren | references/root-cause-tracing.md | `Das Muster erkennen` |
| F50 | R97-101 | Verschmutzenden Test per Halbierung finden | references/root-cause-tracing.md | `Von Hand halbieren` |
| F51 | R103-114 | Reales Beispiel, Verfolgungskette 5 Stufen | references/root-cause-tracing.md | `Verfolgungskette` |
| F52 | R116 | Fix: Getter wirft vor beforeEach | references/root-cause-tracing.md | `als Getter umgesetzt` |
| F53 | R118-122 | Zusätzlich 4 Ebenen | references/root-cause-tracing.md | `NODE_ENV-Wächter` |
| F54 | R124-148 | Leitprinzip, nie nur Symptom | references/root-cause-tracing.md | `NIEMALS nur dort beheben` |
| F55 | R150-155 | Tipps zu Stacktraces | references/root-cause-tracing.md | `Stack erfassen` |
| F56 | R157-163 | Wirkung 2025-10-03 | references/root-cause-tracing.md | `1847 Tests bestanden` |
| F60 | D5-7 | Überblick, strukturell unmöglich | references/defense-in-depth.md | `strukturell unmöglich` |
| F61 | D9-18 | Warum mehrere Ebenen | references/defense-in-depth.md | `Debug-Logging hilft` |
| F62 | D22-38 | Ebene 1 Eingang | references/defense-in-depth.md | `workingDirectory is not a directory` |
| F63 | D40-50 | Ebene 2 Geschäftslogik | references/defense-in-depth.md | `projectDir required for workspace initialization` |
| F64 | D52-70 | Ebene 3 Umgebungswächter | references/defense-in-depth.md | `Refusing git init outside temp dir during tests` |
| F65 | D72-85 | Ebene 4 Debug | references/defense-in-depth.md | `About to git init` |
| F66 | D87-94 | Muster anwenden, 4 Schritte | references/defense-in-depth.md | `Jede Ebene testen` |
| F67 | D96-112 | Beispiel aus Sitzung, 1847 Tests | references/defense-in-depth.md | `Alle 1847 Tests bestanden` |
| F68 | D114-122 | Zentrale Erkenntnis, 4 Ebenen nötig | references/defense-in-depth.md | `Mocks umgingen die Prüfungen` |
| F70 | C5-7 | Überblick, Race Conditions | references/condition-based-waiting.md | `Race Conditions` |
| F71 | C11-32 | Wann einsetzen, wann nicht | references/condition-based-waiting.md | `Debounce, Throttle-Intervalle` |
| F72 | C36-46 | Kernmuster vorher nachher | references/condition-based-waiting.md | `AFTER: Waiting for condition` |
| F73 | C50-56 | Schnellmuster, 5 Szenarien | references/condition-based-waiting.md | `machine.state === 'ready'` |
| F74 | C60-80 | Generische Abfragefunktion | references/condition-based-waiting.md | `Timeout waiting for` |
| F75 | C82 | Kleine Hilfen waitForEvent | references/condition-based-waiting.md | `waitForEventMatch` |
| F76 | C84-93 | Häufige Fehler, 3 | references/condition-based-waiting.md | `Veraltete Daten` |
| F77 | C95-107 | Wann willkürliches Timeout korrekt | references/condition-based-waiting.md | `2 ticks at 100ms intervals` |
| F78 | C109-115 | Wirkung 60 % auf 100 % | references/condition-based-waiting.md | `60 % → 100 %` |
| N01 | neu | Zustandsautomat: Stopp nach 3 gescheiterten Fixes | scripts/debug_gate.py | `Stopp nach 3 gescheiterten Fixes` |
| N02 | neu | Tests für den Zustandsautomaten | scripts/test_debug_gate.py | `test_three_failed_fixes_block_fourth` |
| N03 | neu | Protokoll-Beispielablauf | references/phases.md | `Protokoll-Ablauf mit debug_gate.py` |
| N04 | neu | Verdrahtung und Fallbacks | SKILL.md | `Kein Testrahmen: Einmal-Skript` |
