# Parity-Liste: verification-before-completion (SKILL.md, 120 Zeilen)

Quelle: obra/superpowers, Commit 22f0b463e7a5e579904dd6211a520321035526f7, MIT. Q: S = SKILL.md, Zahl = Zeilen der Quelle. Token = Textstelle, die im Ort stehen muss (Prüfung per Skript beim Bau).
Ersetzt: Beispielwörter "Great!", "Perfect!", "Done!" durch die deutschen "Super!", "Perfekt!", "Fertig!". Entfallen: nichts. Hinzugekommen: N01 bis N04.

| ID | Q | Funktion | Ort | Token |
|---|---|---|---|---|
| F01 | S3 | Trigger: vor Erfolgsaussage, Commit, PR | SKILL.md | `vor Commit, Push, PR, Aufgabenabschluss und Delegation` |
| F02 | S10 | Kern: Evidenz vor Behauptungen | SKILL.md | `Evidenz vor Behauptungen, immer` |
| F03 | S12 | Buchstabe verletzen = Geist verletzen | SKILL.md | `Geist der Regel` |
| F04 | S14-18 | Eisernes Gesetz | SKILL.md | `KEINE FERTIGMELDUNG OHNE FRISCHE VERIFIKATIONS-EVIDENZ` |
| F05 | S20 | Nicht in dieser Nachricht ausgeführt: nicht behaupten | SKILL.md | `nicht in dieser Nachricht ausgeführt` |
| F06 | S22-36 | Gate-Funktion, 5 Schritte | SKILL.md | `den VOLLSTÄNDIGEN Befehl, frisch und komplett` |
| F07 | S30-32 | Ausgabe bestätigt nicht: tatsächlichen Status nennen | SKILL.md | `tatsächlichen Status mit Evidenz nennen` |
| F08 | S35 | Schritt überspringen = lügen | SKILL.md | `heißt lügen, nicht verifizieren` |
| F09a | S42 | Tests bestehen: 0 Fehlschläge | SKILL.md | `Testbefehl-Ausgabe: 0 Fehlschläge` |
| F09b | S43 | Linter sauber: 0 Fehler | SKILL.md | `Linter-Ausgabe: 0 Fehler` |
| F09c | S44 | Build: Exit 0, nicht Linter | SKILL.md | `Linter besteht, Logs sehen gut aus` |
| F09d | S45 | Fehler behoben: Symptom testen | SKILL.md | `Code geändert, Behebung angenommen` |
| F09e | S46 | Regressionstest: Rot-Grün | SKILL.md | `Test besteht einmal` |
| F09f | S47 | Agent fertig: VCS-Diff | SKILL.md | `Agent meldet "Erfolg"` |
| F09g | S48 | Anforderungen: Checkliste Zeile für Zeile | SKILL.md | `Checkliste Zeile für Zeile` |
| F10a | S52-53 | Rote Flagge: Vermutungswörter, Zufriedenheit | SKILL.md | `Zufriedenheit vor der Verifikation ausdrücken` |
| F10b | S54-58 | Rote Flaggen: Commit ohne Verifikation, Agenten trauen, Teilverifikation, nur dieses Mal, müde | SKILL.md | `Müde sein und die Arbeit hinter sich haben wollen` |
| F10c | S59 | JEDE Formulierung, die Erfolg andeutet | SKILL.md | `JEDE Formulierung, die Erfolg andeutet` |
| F11a | S65 | Ausrede: sollte funktionieren | references/patterns.md | `Die Verifikation AUSFÜHREN` |
| F11b | S66 | Ausrede: ich bin sicher | references/patterns.md | `Sicherheit ≠ Evidenz` |
| F11c | S67 | Ausrede: nur dieses Mal | references/patterns.md | `Keine Ausnahmen` |
| F11d | S68 | Ausrede: Linter bestanden | references/patterns.md | `Linter ≠ Compiler` |
| F11e | S69 | Ausrede: Agent sagte Erfolg | references/patterns.md | `Unabhängig verifizieren` |
| F11f | S70 | Ausrede: müde | references/patterns.md | `Erschöpfung ≠ Entschuldigung` |
| F11g | S71 | Ausrede: Teilprüfung reicht | references/patterns.md | `Teilprüfung beweist nichts` |
| F11h | S72 | Ausrede: andere Worte | references/patterns.md | `Geist vor Buchstabe` |
| F12 | S76-80 | Muster Tests mit ✅ und ❌ | references/patterns.md | `Sollte jetzt bestehen` |
| F13 | S82-86 | Muster Regressionstest Rot-Grün | references/patterns.md | `MUSS SCHEITERN` |
| F14 | S88-92 | Muster Build | references/patterns.md | `der Linter prüft die Kompilierung nicht` |
| F15 | S94-98 | Muster Anforderungen | references/patterns.md | `Tests bestehen, Phase abgeschlossen` |
| F16 | S100-104 | Muster Agent-Delegation | references/patterns.md | `Dem Agentenbericht trauen` |
| F17 | S108-114 | Wann anwenden: IMMER vor sechs Anlässen | SKILL.md | `dem Wechsel zur nächsten Aufgabe` |
| F18 | S116-120 | Regel gilt für Formulierungen, Umschreibungen, Andeutungen | SKILL.md | `Umschreibungen und Synonyme` |
| N01 | neu | Gate-Skript bindet Evidenz an Arbeitsbaum-Hash | scripts/verify_gate.py | `Evidenz gilt nur frisch` |
| N02 | neu | Tests für das Gate-Skript | scripts/test_verify_gate.py | `test_claim_after_edit_is_stale` |
| N03 | neu | Zuordnung Muster zu Gate-Befehlen und Beispielablauf | references/patterns.md | `Zuordnung zum Gate-Skript` |
| N04 | neu | Verdrahtung, Fallbacks, Grenzen | SKILL.md | `Testbefehl unbekannt: Scout fragen, nicht raten` |
