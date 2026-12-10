# Muster, Ausreden, Tabellen

## Rote Flaggen: STOPP
- "Sollte", "wahrscheinlich", "scheint" benutzen
- Zufriedenheit vor der Verifikation ausdrücken ("Super!", "Perfekt!", "Fertig!" usw.)
- Kurz davor, ohne Verifikation zu committen, zu pushen oder einen PR zu erstellen
- Erfolgsmeldungen von Agenten trauen
- Sich auf Teilverifikation verlassen
- "Nur dieses Mal" denken
- Müde sein und die Arbeit hinter sich haben wollen
- **JEDE Formulierung, die Erfolg andeutet, ohne dass die Verifikation lief**

## Vorbeugung gegen Rationalisierung
| Ausrede | Wirklichkeit |
|---|---|
| "Sollte jetzt funktionieren" | Die Verifikation AUSFÜHREN |
| "Ich bin sicher" | Sicherheit ≠ Evidenz |
| "Nur dieses Mal" | Keine Ausnahmen |
| "Der Linter hat bestanden" | Linter ≠ Compiler |
| "Der Agent sagte Erfolg" | Unabhängig verifizieren |
| "Ich bin müde" | Erschöpfung ≠ Entschuldigung |
| "Teilprüfung reicht" | Teilprüfung beweist nichts |
| "Andere Worte, also gilt die Regel nicht" | Geist vor Buchstabe |

## Schlüsselmuster
**Tests:**
```
✅ [Testbefehl ausführen] [Sehen: 34/34 bestanden] "Alle Tests bestehen"
❌ "Sollte jetzt bestehen" / "Sieht korrekt aus"
```

**Regressionstests (TDD Rot-Grün):**
```
✅ Schreiben → Ausführen (besteht) → Fix zurücknehmen → Ausführen (MUSS SCHEITERN) → Wiederherstellen → Ausführen (besteht)
❌ "Ich habe einen Regressionstest geschrieben" (ohne Rot-Grün-Verifikation)
```

**Build:**
```
✅ [Build ausführen] [Sehen: Exit 0] "Build besteht"
❌ "Linter bestanden" (der Linter prüft die Kompilierung nicht)
```

**Anforderungen:**
```
✅ Plan erneut lesen → Checkliste erstellen → Jeden Punkt prüfen → Lücken oder Abschluss melden
❌ "Tests bestehen, Phase abgeschlossen"
```

**Agent-Delegation:**
```
✅ Agent meldet Erfolg → VCS-Diff prüfen → Änderungen verifizieren → Tatsächlichen Stand melden
❌ Dem Agentenbericht trauen
```

## Zuordnung zum Gate-Skript
| Muster | Befehle in `scripts/verify_gate.py` |
|---|---|
| Tests, Build, Linter, Fehler behoben | `begin`, Befehl ausführen, `evidence <Art> <Exit> --cmd ... [--failures N]`, dann `claim <Art> <Text>` |
| Rot-Grün-Zyklus | `redgreen pass`, `redgreen revert-fail <Exit> --files <Fix-Dateien>`, `redgreen restore-pass`, dann `claim regression-ok` |
| Anforderungen | `req add`, `req done <Nr> <Beleg>`, dann `claim requirements-met` |
| Agent-Delegation | `delegate`, danach `agent-diff <Dateien> --cmd <Diff>`, dann `claim agent-done` |
| Vor Commit, Push, PR | `plan ...`, Evidenzen, `claim ready` oder `check` |
| Vermutungs- und Jubelwörter | `wording <Text>` |

## Beispielablauf
```bash
python3 scripts/verify_gate.py plan tests build
python3 scripts/verify_gate.py begin
# jetzt pytest und make ausführen, Ausgabe lesen, Fehlschläge zählen
python3 scripts/verify_gate.py evidence tests 0 --cmd "pytest" --failures 0
python3 scripts/verify_gate.py evidence build 0 --cmd "make"
python3 scripts/verify_gate.py claim ready "Tests 34/34 bestanden, Build Exit 0, bereit zum Commit"
python3 scripts/verify_gate.py check
```
