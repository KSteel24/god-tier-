---
name: god-plan
description: Umsetzungsplan schreiben, bevor Code angefasst wird, aus einer Spezifikation oder Anforderung für eine mehrschrittige Aufgabe. Atomare Aufgaben und Schritte für jemanden, der Codebasis und Spezifikation nicht kennt. Nutzen bei "Plan schreiben", Spezifikation, mehrstufiger Aufgabe. Kompilierte Fassung von writing-plans.
---

# God-Plan

Quelle: obra/superpowers (MIT), kompiliert, siehe NOTICE.md. Vollständigkeitsliste: `references/parity.md`. Kopf, Aufgabenstruktur und Übergabe im Volltext: `references/plan-format.md`, `references/handoff.md`.

## Kern
Pläne für einen Entwickler schreiben, der diese Codebasis und diese Spezifikation nicht gesehen hat. Er schreibt idiomatischen Code in der Projektsprache, sobald er die exakte Schnittstelle und den exakten Test kennt, und trifft eine vernünftige Wahl, wo der Plan etwas offenlässt. Er kann nicht wissen, was entschieden wurde: welche Dateien, welche Namen und Signaturen, welche Werte aus der Spezifikation, welche Tests jede Aufgabe beweisen. Das dokumentieren. Den ganzen Plan als mundgerechte Aufgaben liefern. DRY. YAGNI. TDD. Häufige Commits.

**Zu Beginn ansagen:** "Ich nutze den Skill god-plan, um den Umsetzungsplan zu erstellen."
Kontext: Arbeitet man in einem isolierten Worktree, sollte er zur Ausführungszeit über `using-git-worktrees` angelegt worden sein.
**Speichern unter:** `docs/plans/JJJJ-MM-TT-<name>.md` (Wunsch von Sir zum Ablageort geht vor).

## Umfangsprüfung
Deckt die Spezifikation mehrere unabhängige Teilsysteme ab (sie sollte beim Brainstorming in Teilspezifikationen zerlegt worden sein), vorschlagen, getrennte Pläne zu schreiben, einen je Teilsystem. Jeder Plan liefert für sich lauffähige, testbare Software.

## Dateistruktur
Vor den Aufgaben festlegen, welche Dateien erstellt oder geändert werden und wofür jede zuständig ist. Hier fallen Zerlegungsentscheidungen.
- Einheiten mit klaren Grenzen und wohldefinierten Schnittstellen entwerfen, jede Datei mit einer Verantwortung.
- Man denkt am besten über Code, den man auf einmal im Kontext halten kann, und Änderungen sind in fokussierten Dateien zuverlässiger. Kleine, fokussierte Dateien statt großer, die zu viel tun.
- Was sich gemeinsam ändert, liegt zusammen. Nach Verantwortung trennen, nicht nach technischer Schicht.
- In bestehenden Codebasen etablierten Mustern folgen. Große Dateien nicht eigenmächtig umbauen; ist eine zu ändernde Datei unhandlich gewachsen, ist eine Aufteilung im Plan vertretbar.
Diese Struktur bestimmt den Aufgabenzuschnitt: Jede Aufgabe liefert in sich geschlossene Änderungen, die auch einzeln Sinn ergeben.

## Aufgabenzuschnitt
Eine Aufgabe ist die kleinste Einheit mit eigenem Testzyklus, die ein frischer Prüfer einzeln abnehmen würde. Setup, Konfiguration, Gerüst und Dokumentation in die Aufgabe falten, deren Ergebnis sie braucht. Nur teilen, wo ein Prüfer eine Aufgabe sinnvoll ablehnen und die Nachbarin annehmen könnte. Jede Aufgabe endet mit einem unabhängig testbaren Ergebnis.

## Schrittgranularität
Jeder Schritt ist eine Handlung mit prüfbarem Ergebnis: scheiternden Test schreiben, ausführen und das Scheitern bestätigen, minimalen Code zum Bestehen schreiben, Tests ausführen und das Bestehen bestätigen, Commit.

## Kopf und Aufgabenstruktur
Vorlage ausgeben: `python3 scripts/plan_gate.py template`. Jeder Plan MUSS mit dem Kopf beginnen: Titel, Hinweis für ausführende Agenten, Ziel (ein Satz), Architektur (2 bis 3 Sätze), Technik, Spezifikation (Pfad), Abschnitte Globale Vorgaben und Prüffokus, dann `---`. Je Aufgabe: Dateien (Neu, Ändern mit Zeilenbereich, Test, exakte Pfade), Schnittstellen (Nutzt, Liefert, exakte Signaturen), dann die Schritte. Begründungen, Texte der Abschnitte und Beispiel: `references/plan-format.md`.

## Was ein Schritt enthält
Ein Schritt ist fertig, wenn der Implementierer daraus genau eine vernünftige Sache schreiben kann. Das ist die ganze Anforderung: eindeutig, nicht vollständig. Jede Schrittart trägt, was sie eindeutig macht, und nichts darüber hinaus:
- **Testschritt:** Name des Tests und seine Assertions als Code, mit den exakten Werten der Spezifikation.
- **Codeschritt:** exakte Signatur (Name, Parameter, Rückgabetyp), Datei und die konkreten Werte, die die Spezifikation festlegt. Den Rumpf schreibt der Implementierer. Ein Rumpf erscheint nur für einen Algorithmus, den Signatur und Tests nicht bestimmen, oder für exakten Text, den die Spezifikation festlegt.
- **Verifikationsschritt:** der Befehl und die Ausgabe, die Bestehen bedeutet.
- **Verweis auf eine andere Aufgabe:** deren Schnittstellen-Block sagt, was zu nutzen ist; der Plan wiederholt deren Code nicht.
Ein Plan ist die Menge der Entscheidungen, die der Implementierer nicht allein treffen kann. Ein Plan, der länger ist als der beschriebene Code, hat den Code geschrieben. Zeilen, die nichts entscheiden ("TBD", "Randfälle behandeln", "angemessene Validierung", "Tests für das Obige schreiben", ein Typ oder eine Funktion, die keine Aufgabe definiert), sind das umgekehrte Versagen. Die Selbstprüfung fängt beides.

## Selbstprüfung
Nach dem vollständigen Plan die Spezifikation mit frischem Blick ansehen und den Plan dagegen prüfen. Eine Checkliste, die man selbst abarbeitet, kein Subagenten-Aufruf.
1. **Spezifikationsabdeckung:** Jeden Abschnitt und jede Anforderung durchgehen. Auf welche Aufgabe zeigt sie? Lücken auflisten.
2. **Schrittscan:** Jeder Schritt lässt den Implementierer genau eine vernünftige Sache schreiben, und kein Schritt trägt mehr: Eine Zeile, die nichts entscheidet, ist eine Lücke, ein Rumpf, den Signatur und Tests schon bestimmen, ist ein Transkript. Beides beheben.
3. **Typkonsistenz:** Stimmen Typen, Methodensignaturen und Eigenschaftsnamen in späteren Aufgaben mit denen aus früheren überein? Eine Funktion `clearLayers()` in Aufgabe 3 und `clearFullLayers()` in Aufgabe 7 ist ein Fehler.
4. **Prüffokus:** Gibt es für jede Eingabeklasse und jeden Fehlerfall, den die Spezifikation nahelegt, eine Aufgabe, deren Tests ihn abdecken? Die fünf unabgedeckten, die einen Nutzer am ehesten treffen, kommen in den Prüffokus, und jede Zeile bekommt ihren Test in der besitzenden Aufgabe. Ein leerer Abschnitt heißt: geprüft und nichts gefunden, nicht: Prüfung übersprungen.
5. **Verhältnis:** Länge des Plans mit der der Spezifikation vergleichen. Ein Plan, der mehrfach länger ist als seine Spezifikation, ist ein Transkript des Programms, kein Plan. Machen Codeblöcke den größten Teil aus, Rümpfe durch Signaturen, Testnamen und Assertions ersetzen und prüfen, dass jeder Schritt eindeutig bleibt.
Gefundene Probleme direkt beheben, keine erneute Prüfung nötig. Fehlt für eine Anforderung der Spezifikation die Aufgabe, die Aufgabe ergänzen.

## Gate-Skript `scripts/plan_gate.py`
`python3 scripts/plan_gate.py check <Plan> [--spec <Spezifikation>] [--max-steps N] [--max-ratio X] [--strict]`. Exit 0 bestanden, 1 Fehler (bei `--strict` auch Warnungen), 2 Aufruffehler.
Prüft: Kopf (H), Aufgaben, Dateien und Schnittstellen (T), Schritte samt TDD-Reihenfolge (rot vor Implementierung, grün danach), Verifikation mit Befehl und erwartetem Ergebnis, Commit-Schritt (S), Platzhalter einschließlich Schreibvarianten (P), genutzte und gelieferte Namen sowie Schreibweisen (I), Spezifikationsabdeckung (C), Verhältnis zur Spezifikation und Codeanteil (R). Vor dem Übergeben immer `check` mit `--spec` ausführen und alle Fehler beheben.
Regeln im Einzelnen: Ein leerer Abschnitt braucht `keine: <Begründung>`, HTML-Kommentare zählen nicht. Prüffokus: eine Zeile je Eintrag, höchstens 5, jede mit `(Aufgabe N)`. Unter Nutzt steht ein Eintrag je Backtick-Name, eine Markierung `(bestehend)`, `(extern)` oder `(stdlib)` direkt dahinter nimmt genau diesen Eintrag aus; unbekannte Typen gelten als extern, ein Typ, der erst später definiert wird, ist ein Fehler. Spezifikations-IDs (R1, REQ-1, ANF1, FR-1, NFR-1, AC1, US1) zählen nur, wenn sie in einer Aufgabe vorkommen, nicht im Kopf und nicht in Kommentaren.
Tests: `python3 -I scripts/test_plan_gate.py`.

## Übergabe, Verdrahtung, Fallbacks
- Nach Speichern und Selbstprüfung den Plan für Sir verlinken, Rückmeldung abwarten, nie ohne sie umsetzen. Texte, Optionen und Empfehlung: `references/handoff.md`.
- Umsetzung: `god-tdd` je Aufgabe, `god-debug` bei Fehlern, `god-verify` vor jeder Fertigmeldung, `dispatching-parallel-agents` bei Subagenten-Ausführung, `chief-architect` bei unklarer Struktur, `omniscient-scout` für Dateien und Muster.
- Keine Spezifikation vorhanden: erst eine Spezifikation von Sir erfragen oder vorschlagen und bestätigen lassen, nie Anforderungen erfinden. Spezifikation ohne IDs: Gate warnt, Abdeckung dann von Hand prüfen.
- Grenzen: Das Gate prüft Form, Namen und Zahlen, nicht ob eine Entscheidung richtig ist. Platzhalter erkennt es als Wörter und Muster (auch einige Schreibvarianten), nicht jede Umschreibung. Namen in Prosa oder ohne Klammern prüft es nicht, Pfade nur auf Form, Ergebniswörter nur als Wörter. Schreibweisenkonflikte gelten je Codesprache, `Parse` und `parse` ergeben nur eine Warnung. Eine Spezifikationsdatei über 2 MB wird abgelehnt, über 200 Befunde werden gezählt, aber nicht alle gedruckt. Ob ein Schritt genau eine vernünftige Sache bestimmt, bleibt Urteil.
