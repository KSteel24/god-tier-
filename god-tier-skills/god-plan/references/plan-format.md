# Planformat im Volltext

Die ausfüllbare Vorlage liefert `python3 scripts/plan_gate.py template`. Hier stehen die Texte, die sie nur als Platzhalter trägt.

## Kopf (Pflicht)
Jeder Plan MUSS mit diesem Kopf beginnen:
```markdown
# [Funktionsname] Umsetzungsplan

> **Für ausführende Agenten:** Diesen Plan Aufgabe für Aufgabe umsetzen, jede vor der nächsten verifizieren. Schritte nutzen Checkboxen (`- [ ]`) zur Nachverfolgung.

**Ziel:** [Ein Satz, was gebaut wird]

**Architektur:** [2 bis 3 Sätze zum Ansatz]

**Technik:** [Zentrale Technologien und Bibliotheken]

**Spezifikation:** [Pfad zum Spezifikations- oder Designdokument, das dieser Plan umsetzt. Der Plan argumentiert aus der Spezifikation, also reist sie mit ihm; Ausführende lesen beides.]

## Globale Vorgaben

[Die projektweiten Anforderungen der Spezifikation: Versionsuntergrenzen, Abhängigkeitsgrenzen, Namens- und Textregeln, Plattformanforderungen. Eine Zeile je Vorgabe, mit exakten Werten, wörtlich aus der Spezifikation kopiert. Die Anforderungen jeder Aufgabe schließen diesen Abschnitt implizit ein.]

## Prüffokus

[Die fünf Eingabeklassen oder Fehlerfälle, die die Spezifikation nahelegt, die aber kein Test einer Aufgabe abdeckt und die einen Menschen, der diese Software benutzt, am ehesten treffen. Eine Zeile je Eintrag, mit der Eingabe oder Bedingung und dem Verhalten, das ein vernünftiger Mensch erwartet, der wahrscheinlichste zuerst. Die Spezifikation ist ein Visionsdokument: Sie sagt, was die Software tun muss, nicht alles, worauf sie trifft, und ihr Schweigen zu einer Eingabe ist keine Erlaubnis, dass diese Eingabe das Programm bricht. Die Liste einmal hier schreiben, mit der Spezifikation vor sich. Dann für jede Zeile den Test, der sie festnagelt, in der Aufgabe ergänzen, die den Code besitzt, im Schrittstil dieser Aufgabe.]

---
```
Das Gate verlangt zusätzlich: höchstens 5 Prüffokus-Einträge, eine Zeile je Eintrag, jeder mit Verweis `(Aufgabe N)` auf eine vorhandene Aufgabe (ausgenommen die Zeile `keine: <Begründung>`). Ein leerer Abschnitt braucht diese Zeile mit Begründung, damit erkennbar bleibt, dass geprüft wurde; HTML-Kommentare zählen nicht als Inhalt.

## Aufgabenstruktur
````markdown
### Aufgabe N: [Komponentenname]

**Dateien:**
- Neu: `exakter/pfad/zur/datei.py`
- Ändern: `exakter/pfad/zur/bestehend.py:123-145`
- Test: `tests/exakter/pfad/zum/test.py`

**Schnittstellen:**
- Nutzt: [was diese Aufgabe aus früheren Aufgaben braucht, exakte Signaturen]
- Liefert: [worauf spätere Aufgaben bauen: exakte Funktionsnamen, Parameter- und Rückgabetypen. Ein Implementierer sieht nur die eigene Aufgabe; dieser Block ist, wie er die Namen und Typen erfährt, die Nachbaraufgaben nutzen.]

- [ ] **Schritt 1: Scheiternden Test schreiben**

```python
def test_spezifisches_verhalten():
    ergebnis = funktion(eingabe)
    assert ergebnis == erwartet
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `pytest tests/pfad/test.py::test_name -v`
Erwartet: FAIL mit "function not defined"

- [ ] **Schritt 3: `funktion(eingabe: EingabeTyp) -> ErgebnisTyp` in `exakter/pfad/zur/datei.py` implementieren**

Ein Satz zum Ansatz, wenn Signatur und Test eine Wahl offenlassen (welcher Bibliotheksaufruf, welche Datenstruktur); ein Codeblock nur für einen Algorithmus, den sie nicht bestimmen.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `pytest tests/pfad/test.py::test_name -v`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add tests/pfad/test.py src/pfad/datei.py
git commit -m "feat: spezifisches Feature"
```
````
Das Gate prüft je Aufgabe: Dateiblock mit exakten Pfaden in Backticks und mindestens einem Test-Eintrag, Schnittstellenblock mit Nutzt und Liefert (bei nichts: "keine"), erster Schritt schreibt einen Test, der erste Verifikationsschritt erwartet Scheitern, der letzte Bestehen, jeder Verifikationsschritt hat Befehl und Erwartung, der letzte Schritt ist ein Commit mit `git commit`.

## Namen und Typen
Was eine Aufgabe unter "Nutzt" in Backticks nennt, muss eine frühere Aufgabe unter "Liefert" oder in ihrem Code definieren: Funktionen (Name mit Klammer) immer, Typen (Großbuchstabe) nur, wenn sie irgendwo im Plan definiert werden, dann aber nicht erst später. Für Bestehendes oder Fremdes direkt hinter den Eintrag `(bestehend)`, `(extern)` oder `(stdlib)` schreiben, das nimmt genau diesen Eintrag aus. Ein Wort "keine" an anderer Stelle der Zeile ändert nichts. Namen in Prosa ohne Backticks prüft das Gate nicht.
