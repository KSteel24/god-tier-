---
name: god-tdd
description: Test-first-Entwicklung (Rot, Grün, Refactor) für jede neue Funktion, jeden Bugfix, jedes Refactoring und jede Verhaltensänderung, vor dem ersten Produktionscode. Nutzen bei "TDD", "Test zuerst", Bugfix, neuer Funktion. Kompilierte Fassung von test-driven-development.
---

# God-TDD

Quelle: obra/superpowers (MIT), kompiliert, siehe NOTICE.md. Vollständigkeitsliste: `references/parity.md`.

## Kern
Test zuerst schreiben, Scheitern beobachten, minimalen Code schreiben. Ohne beobachtetes Scheitern weiß niemand, ob der Test das Richtige prüft. Den Buchstaben der Regeln verletzen heißt den Geist verletzen.

## Einsatz
Immer: neue Funktion, Bugfix, Refactoring, Verhaltensänderung.
Ausnahmen nur nach Rückfrage bei Sir: Wegwerf-Prototyp, generierter Code, Konfigurationsdateien.
Gedanke "diesmal ohne TDD": Stopp, das ist Rationalisierung (`references/rationalizations.md`).

## Eisernes Gesetz
KEIN PRODUKTIONSCODE OHNE ZUERST SCHEITERNDEN TEST.
Code vor dem Test: löschen, neu beginnen. Nicht als Referenz behalten, nicht anpassen, nicht ansehen. Löschen heißt löschen. Frisch aus den Tests umsetzen.

## Zyklus
ROT, ROT prüfen, GRÜN, GRÜN prüfen, REFACTOR, grün bleiben, nächster Test (wieder ROT).
Falsches Scheitern bei ROT prüfen: zurück zu ROT. GRÜN prüfen scheitert: zurück zu GRÜN.
Reihenfolge erzwingt `scripts/tdd_gate.py` (Aufzeichnung gemeldeter Exit-Codes). Beispiele: `references/examples.md`.

### ROT
Ein minimaler Test für ein Verhalten. Klarer Name. Echter Code, Mocks nur wenn unvermeidbar.

### ROT prüfen (PFLICHT, nie überspringen)
Testbefehl des Projekts nur für diesen Test ausführen. Bestätigen: Test scheitert (wirft keinen Fehler), Meldung wie erwartet, Scheitern weil die Funktion fehlt (kein Tippfehler).
Test besteht: er prüft Bestehendes, Test korrigieren. Test wirft Fehler: beheben, wiederholen, bis er richtig scheitert.
`python3 scripts/tdd_gate.py red <Exit> --kind fail|error --label <Test>`

### GRÜN
Einfachster Code, der den Test besteht. Keine Zusatzfunktionen, kein Umbau fremden Codes, keine Verbesserung über den Test hinaus.

### GRÜN prüfen (PFLICHT)
Bestätigen: Test besteht, andere Tests bestehen, Ausgabe sauber (keine Fehler, keine Warnungen).
Test scheitert: Code korrigieren, nie den Test. Andere Tests scheitern: sofort beheben.
"Andere Tests" heißt die Suite des Projekts, nicht nur die eigene Datei. Vor "fertig" den Projekt-Testbefehl uneingeschränkt ausführen (`pytest`, `npm test`, `cargo test`, was das Repo nutzt), auch wenn der Auftrag nur eine Testdatei nannte. Der Auftragsumfang begrenzt die Lieferung, nicht die Prüfung. Jeder Fehlschlag, auch ein fremd verursachter, steht namentlich im Bericht. Ein roter Test, der vorbeilief und nicht erwähnt wurde, macht den Bericht durch Auslassung falsch.
`tdd_gate.py green <Exit>`, danach `tdd_gate.py suite <Exit> [--failed Name1 Name2 ...]`

### REFACTOR
Nur nach Grün: Duplikate entfernen, Namen verbessern, Hilfen herausziehen. Tests grün halten, kein neues Verhalten. `tdd_gate.py refactor <Exit>`, dann Suite erneut.

### Wiederholen
Nächster scheiternder Test für das nächste Verhalten.

## Gute Tests
- Minimal: eine Sache. "und" im Namen: aufteilen.
- Klar: Name beschreibt Verhalten (nicht `test1`).
- Zeigt Absicht: demonstriert die gewünschte API.
Beim Schreiben oder Ändern jedes Tests `references/writing-good-tests.md` lesen. Kern:
- Vor dem Test den Produktionsfehler benennen, der ihn scheitern ließe.
- Auf echtes Verhalten prüfen, nie auf Mock-Verhalten.
- Test-only-Code in Test-Hilfen, nicht in Produktionsklassen.
- Nebenwirkungen einer Abhängigkeit verstehen, bevor man sie mockt.
Vor Abschluss die Mutationsprüfung aus derselben Datei durchführen.

## Rote Flaggen: Stopp, Code löschen, neu mit TDD
Code vor Test. Test nach Implementierung. Test besteht sofort. Scheitern nicht erklärbar. Tests "später". "Nur dieses Mal". "Schon manuell getestet". "Tests danach erfüllen denselben Zweck". "Geist statt Ritual". "Als Referenz behalten" oder "bestehenden Code anpassen". "Schon X Stunden investiert". "TDD ist dogmatisch, ich bin pragmatisch". "Das hier ist anders, weil ...". Gegenargumente: `references/rationalizations.md`.

## Abnahme vor "fertig"
- [ ] Jede neue Funktion/Methode hat einen Test
- [ ] Jeden Test vor der Implementierung scheitern gesehen
- [ ] Jeder Test scheiterte aus dem erwarteten Grund (Funktion fehlt, kein Tippfehler)
- [ ] Minimaler Code je Test
- [ ] Alle Tests bestehen
- [ ] Ausgabe sauber (keine Fehler, keine Warnungen)
- [ ] Tests nutzen echten Code (Mocks nur wenn unvermeidbar)
- [ ] Randfälle und Fehlerfälle abgedeckt
Nicht alles abgehakt: TDD übersprungen, neu beginnen. Gegenprobe: `tdd_gate.py check`.

## Wenn blockiert
| Problem | Lösung |
|---|---|
| Unklar, wie testen | Gewünschte API aufschreiben, Assertion zuerst, Sir fragen |
| Test zu kompliziert | Design zu kompliziert, Schnittstelle vereinfachen |
| Alles muss gemockt werden | Code zu stark gekoppelt, Abhängigkeiten injizieren |
| Test-Setup riesig | Hilfen herausziehen, bleibt es komplex: Design vereinfachen |

## Fehlersuche
Fehler gefunden: scheiternden Test schreiben, der ihn reproduziert, dann Zyklus. Der Test belegt den Fix und verhindert den Rückfall. Nie Fehler ohne Test beheben. Ursache unklar: `god-debug`.

## Schlussregel
Produktionscode, dann existiert ein Test, der zuerst scheiterte. Sonst: nicht TDD. Keine Ausnahme ohne Erlaubnis von Sir.

## Verdrahtung und Fallbacks
- Fertigmeldung: `god-verify`. Mutations- und Gegenprobe: `qa-perfectionist`. Testbefehl und Suite finden: `omniscient-scout`.
- Kein Testrahmen im Projekt: Sir fragen oder minimalen Rahmen mit Bordmitteln vorschlagen, nie ohne Test weitermachen. Testbefehl unbekannt: Scout fragen, nicht raten.
- Python-Aufruf: Tests mit `python3 -B -m unittest <Modul>` im Projektordner starten, nie mit `-I` (nimmt das Projektverzeichnis aus dem Importpfad und täuscht ein falsches ROT vor).
- Zustandsdatei `.tdd-state.json` defekt: `tdd_gate.py reset`. Datei nicht committen.
- Grenze: `tdd_gate.py` protokolliert gemeldete Exit-Codes, es führt keine Tests aus und beweist nicht, dass sie liefen. Exit 126, 127 und negative Codes gelten nie als ROT. Mehrere Namen in `--failed` mit Leerzeichen trennen (Kommas bleiben im Namen), Namen mit führendem Minus als `--failed=-name`. Gleichzeitige Aufrufe serialisiert eine Sperrdatei.
