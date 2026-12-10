# Parity-Liste: test-driven-development (SKILL.md, 330 Zeilen) und writing-good-tests.md (198 Zeilen)

Quelle: obra/superpowers, Commit 22f0b463e7a5e579904dd6211a520321035526f7, MIT. Q = Zeilen in der Quelle. Token = Textstelle, die im Ort stehen muss (Prüfung per Skript beim Bau).
Ersetzt: "your human partner" durch "Sir". Entfallen: nichts. Hinzugekommen: N01 bis N04.

| ID | Q | Funktion | Ort | Token |
|---|---|---|---|---|
| F01 | S3 | Trigger: jede Funktion oder jeder Bugfix vor Produktionscode | SKILL.md | `vor dem ersten Produktionscode` |
| F02 | S10-12 | Kern: Test zuerst, Scheitern beobachten, minimaler Code | SKILL.md | `Ohne beobachtetes Scheitern` |
| F03 | S14 | Buchstabe verletzen = Geist verletzen | SKILL.md | `Buchstaben der Regeln` |
| F04 | S18-22 | Einsatz immer: Funktion, Bugfix, Refactoring, Verhaltensänderung | SKILL.md | `Verhaltensänderung` |
| F05 | S24-27 | Ausnahmen nach Rückfrage: Prototyp, generiert, Konfiguration | SKILL.md | `Wegwerf-Prototyp, generierter Code, Konfigurationsdateien` |
| F06 | S29 | "Diesmal ohne TDD" ist Rationalisierung | SKILL.md | `das ist Rationalisierung` |
| F07 | S31-35 | Eisernes Gesetz | SKILL.md | `KEIN PRODUKTIONSCODE` |
| F08 | S37-45 | Code vor Test löschen, nicht behalten, nicht ansehen, frisch umsetzen | SKILL.md | `Löschen heißt löschen` |
| F09 | S47-69 | Zyklus mit Rückwegen (falsches Scheitern, nicht grün) | SKILL.md | `zurück zu ROT` |
| F10 | S73,108-111 | ROT: ein Test, klarer Name, echter Code | SKILL.md | `Ein minimaler Test für ein Verhalten` |
| F11 | S75-106 | ROT-Beispiele gut und schlecht | references/examples.md | `retries failed operations 3 times` |
| F12 | S113-124 | ROT prüfen Pflicht, drei Bestätigungen | SKILL.md | `Scheitern weil die Funktion fehlt` |
| F13 | S126-128 | Test besteht: korrigieren. Test wirft Fehler: beheben, wiederholen | SKILL.md | `wirft keinen Fehler` |
| F14 | S130-132,166 | GRÜN: einfachster Code, keine Zusatzfunktionen | SKILL.md | `Einfachster Code` |
| F15 | S134-164 | GRÜN-Beispiele gut und überkonstruiert | references/examples.md | `YAGNI` |
| F16 | S168-183 | GRÜN prüfen Pflicht, Code statt Test korrigieren | SKILL.md | `nie den Test` |
| F17 | S185-193 | Suite des Projekts, Auftragsumfang, Fehlschläge namentlich melden | SKILL.md | `durch Auslassung falsch` |
| F18 | S195-202 | REFACTOR nur nach Grün | SKILL.md | `Duplikate entfernen` |
| F19 | S204-206 | Wiederholen | SKILL.md | `Nächster scheiternder Test` |
| F20 | S208-214 | Gute Tests: minimal, klar, zeigt Absicht | SKILL.md | `"und" im Namen` |
| F21 | S212-214 | Gegenbeispiele der Tabelle | references/examples.md | `validates email and domain and whitespace` |
| F22 | S216-220 | Verweis auf writing-good-tests mit vier Kernpunkten | SKILL.md | `Nebenwirkungen einer Abhängigkeit` |
| F23a | S226 | Ausrede "zu einfach" | references/rationalizations.md | `Der Test kostet 30 Sekunden` |
| F23b | S227 | Ausrede "ich teste danach" | references/rationalizations.md | `Test zuerst erzwingt dieses Scheitern` |
| F23c | S228 | Ausrede "Geist, nicht Ritual" | references/rationalizations.md | `Abdeckung ohne Beweis` |
| F23d | S229 | Ausrede "manuell getestet" | references/rationalizations.md | `Automatische Tests laufen jedes Mal gleich` |
| F23e | S230 | Ausrede "Stunden löschen" | references/rationalizations.md | `Trugschluss versunkener Kosten` |
| F23f | S231 | Ausrede "als Referenz behalten" | references/rationalizations.md | `Das ist Testen danach` |
| F23g | S232 | Ausrede "erst erkunden" | references/rationalizations.md | `Erkundung wegwerfen` |
| F23h | S233 | Ausrede "Test schwierig" | references/rationalizations.md | `Schwer zu testen heißt schwer zu benutzen` |
| F23i | S234 | Ausrede "TDD bremst" | references/rationalizations.md | `Debuggen in Produktion` |
| F23j | S235 | Ausrede "manuell schneller" | references/rationalizations.md | `Manuelles Testen beweist keine Randfälle` |
| F23k | S236 | Ausrede "bestehender Code ohne Tests" | references/rationalizations.md | `Tests für den bestehenden Code ergänzen` |
| F24a | S240-252 | 13 Rote Flaggen (SKILL.md) | SKILL.md | `Das hier ist anders, weil` |
| F24b | S240-252 | 13 Rote Flaggen (volle Liste) | references/rationalizations.md | `Schon X Stunden investiert, Löschen ist Verschwendung` |
| F24c | S254 | Alle bedeuten: Code löschen, neu mit TDD | SKILL.md | `Stopp, Code löschen, neu mit TDD` |
| F25 | S256-291 | Fehlerbehebungs-Beispiel mit allen fünf Schritten | references/examples.md | `rejects empty email` |
| F26a | S295-304 | Prüfliste, 8 Punkte | SKILL.md | `Randfälle und Fehlerfälle abgedeckt` |
| F26b | S306 | Nicht alles abgehakt: neu beginnen | SKILL.md | `TDD übersprungen, neu beginnen` |
| F27 | S308-315 | Wenn blockiert, 4 Zeilen | SKILL.md | `Alles muss gemockt werden` |
| F28 | S317-321 | Fehlersuche: reproduzierender Test, nie ohne Test | SKILL.md | `Nie Fehler ohne Test beheben` |
| F29 | S323-330 | Schlussregel, Ausnahme nur mit Erlaubnis | SKILL.md | `Keine Ausnahme ohne Erlaubnis von Sir` |
| F30 | W3-4 | Laden bei Tests, Mocks, Hilfsmethoden | references/writing-good-tests.md | `Laden, wenn` |
| F31 | W6-18 | Zwei Prinzipien, TDD liefert beides | references/writing-good-tests.md | `Jeder Test benennt den Bruch` |
| F32 | W22-25 | Bruch benennen, Fehler oder Entscheidung | references/writing-good-tests.md | `Fehler oder eine Entscheidung` |
| F33 | W27-39 | Erwartung unabhängig ableiten, Spiegel-Assertion | references/writing-good-tests.md | `Spiegel-Assertion` |
| F34 | W41-45 | Keine Änderungsdetektoren | references/writing-good-tests.md | `MAX_RETRIES` |
| F35 | W47-52 | Verhalten statt Text | references/writing-good-tests.md | `Verhalten, nicht Text` |
| F36 | W54-63 | Eigener Code statt Framework, Charakterisierungstest | references/writing-good-tests.md | `Charakterisierungstest` |
| F37 | W65-79 | Torfunktion 1 | references/writing-good-tests.md | `Die Produktionsänderung benennen` |
| F38 | W83-94 | Mock verdient keine Assertions | references/writing-good-tests.md | `Der Mock verdient keine Assertions` |
| F39 | W96-97 | Korrektur: Testen wir einen Mock? | references/writing-good-tests.md | `Testen wir gerade das Verhalten eines Mocks` |
| F40 | W99-112 | Auf richtiger Ebene mocken | references/writing-good-tests.md | `discoverAndCacheTools` |
| F41 | W114-117 | Doubles spezifisch, je Zweig eigene Fixture | references/writing-good-tests.md | `Doubles spezifisch machen` |
| F42 | W119-122 | Echte Daten vollständig spiegeln | references/writing-good-tests.md | `Echte Daten vollständig spiegeln` |
| F43 | W124-127 | Produktionsklassen nur Produktionsmethoden | references/writing-good-tests.md | `destroy()` |
| F44 | W129-133 | Echte Komponenten statt komplexer Mocks | references/writing-good-tests.md | `Brauchen wir hier überhaupt einen Mock` |
| F45 | W135-148 | Torfunktion 2 | references/writing-good-tests.md | `Kurz davor, auf den Mock selbst zu prüfen` |
| F46 | W150-155 | Tests liefern mit der Implementierung | references/writing-good-tests.md | `Tests liefern mit der Implementierung` |
| F47 | W157-169 | Mutationsprüfung, fünf Mutationen | references/writing-good-tests.md | `tautologisch` |
| F48 | W171-184 | Kurzreferenz, 10 Zeilen | references/writing-good-tests.md | `Die Mutationsprüfung durchführen` |
| F49 | W186-198 | Warnzeichen, 11 Punkte | references/writing-good-tests.md | `Mocken "nur zur Sicherheit"` |
| N01 | neu | Zustandsautomat erzwingt Reihenfolge ROT, GRÜN, Suite | scripts/tdd_gate.py | `Reihenfolge` |
| N02 | neu | Tests für den Zustandsautomaten | scripts/test_tdd_gate.py | `test_full_cycle_passes_check` |
| N03 | neu | Mutationsprüfung in SKILL.md verlinkt | SKILL.md | `Mutationsprüfung` |
| N04 | neu | Verdrahtung und Fallbacks | SKILL.md | `Kein Testrahmen im Projekt` |
