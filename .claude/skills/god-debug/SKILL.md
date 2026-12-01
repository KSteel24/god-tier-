---
name: god-debug
description: Systematische Fehlersuche bei jedem Fehler, Testfehlschlag, unerwartetem Verhalten, Performance- oder Build-Problem, bevor ein Fix vorgeschlagen wird. Ursache zuerst, vier Phasen, Stopp nach drei gescheiterten Fixes. Nutzen bei Bug, Fehlschlag, "geht nicht", flackerndem Test. Kompilierte Fassung von systematic-debugging.
---

# God-Debug

Quelle: obra/superpowers (MIT), kompiliert, siehe NOTICE.md. Vollständigkeitsliste: `references/parity.md`. Phasen im Volltext: `references/phases.md`.

## Kern
IMMER erst die Ursache finden, dann fixen. Symptomkorrekturen sind Scheitern. Den Buchstaben des Prozesses verletzen heißt den Geist der Fehlersuche verletzen.

## Eisernes Gesetz
KEINE FIXES OHNE VORHERIGE URSACHENUNTERSUCHUNG.
Phase 1 nicht abgeschlossen: kein Fix-Vorschlag.

## Einsatz
Bei JEDEM technischen Problem: Testfehlschläge, Fehler in Produktion, unerwartetes Verhalten, Performance, Build-Fehler, Integrationsprobleme.
Besonders: unter Zeitdruck (Notfälle verleiten zum Raten), "nur ein schneller Fix" scheint naheliegend, schon mehrere Fixes versucht, der vorige Fix wirkte nicht, das Problem ist nicht verstanden.
Nie überspringen: Problem wirkt einfach (einfache Fehler haben auch Ursachen), Eile (Hast garantiert Nacharbeit), Vorgesetzte wollen es SOFORT (systematisch ist schneller als Herumstochern).

## Vier Phasen
Jede Phase vollständig abschließen, bevor die nächste beginnt. Protokoll mit `scripts/debug_gate.py` (unten).

### Phase 1: Ursachenuntersuchung, VOR jedem Fix
1. Fehlermeldungen und Warnungen vollständig lesen, ganze Stacktraces, Zeilen, Pfade, Codes. Sie enthalten oft die Lösung.
2. Zuverlässig reproduzieren: genaue Schritte, jedes Mal? Nicht reproduzierbar: mehr Daten sammeln, nicht raten.
3. Letzte Änderungen prüfen: Git-Diff, Commits, neue Abhängigkeiten, Konfiguration, Umgebungsunterschiede.
4. Mehrere Komponenten (CI, Build, Signierung; API, Dienst, Datenbank): VOR Fixes Diagnose-Ausgaben an jeder Komponentengrenze einbauen (was hineingeht, was herauskommt, Umgebung und Konfiguration, Zustand je Schicht). Einmal laufen lassen, dann die scheiternde Komponente untersuchen. Vorlage und Beispiel: `references/phases.md`.
5. Datenfluss zurückverfolgen, wenn der Fehler tief im Aufrufstapel sitzt: `references/root-cause-tracing.md`. Kurz: Woher kommt der schlechte Wert? Wer rief damit auf? Weiter nach oben bis zur Quelle. An der Quelle beheben, nicht am Symptom.
Aufzeichnen: `python3 scripts/debug_gate.py evidence <Beobachtung>`

### Phase 2: Musteranalyse
1. Ähnlichen funktionierenden Code in derselben Codebasis finden.
2. Referenzimplementierung vollständig lesen, nicht überfliegen, jede Zeile, bevor das Muster angewendet wird.
3. Jeden Unterschied zwischen funktionierend und kaputt auflisten, auch kleine. Nie annehmen, "das kann nicht zählen".
4. Abhängigkeiten, Einstellungen, Umgebung und Annahmen verstehen.

### Phase 3: Hypothese und Test (wissenschaftliche Methode)
1. Eine Hypothese klar benennen: "Ich glaube, X ist die Ursache, weil Y." Aufschreiben, konkret.
`debug_gate.py hypothesis <X> --because <Y>`
2. Minimal testen: kleinstmögliche Änderung, eine Variable zugleich, nicht mehrere Dinge auf einmal beheben.
3. Prüfen: Wirkte es, weiter zu Phase 4. Sonst NEUE Hypothese, nie weitere Fixes obendrauf. `debug_gate.py test confirmed|refuted`
4. Wenn man es nicht weiß: "Ich verstehe X nicht" sagen, nicht so tun als ob, Sir fragen, weiter recherchieren.

### Phase 4: Umsetzung, Ursache beheben statt Symptom
1. Scheiternden Testfall erstellen (einfachste Reproduktion, automatisiert wenn möglich, sonst Einmal-Skript). PFLICHT vor dem Fix. Skill `god-tdd`. `debug_gate.py repro <Exit>`
2. EIN Fix für die erkannte Ursache. Eine Änderung zugleich, keine "wenn ich schon hier bin"-Verbesserungen, kein gebündeltes Refactoring. `debug_gate.py fix worked|failed <Text>`
3. Fix prüfen: Test besteht, keine anderen Tests gebrochen, Problem wirklich gelöst. Vor Erfolgsmeldung `verification-before-completion`. `debug_gate.py verify <Exit>`
4. Fix wirkt nicht: STOPP, zählen, wie viele Fixes wurden versucht? Unter 3: zurück zu Phase 1 mit neuen Informationen. Ab 3: STOPP und Architektur hinterfragen (Schritt 5). Kein vierter Fix ohne Architekturgespräch.
5. Nach 3+ gescheiterten Fixes Architektur hinterfragen. Muster dafür: jeder Fix zeigt neuen gemeinsamen Zustand oder neue Kopplung an anderer Stelle, Fixes erfordern "massives Refactoring", jeder Fix erzeugt neue Symptome woanders. Grundsatzfragen: Ist dieses Muster tragfähig? Halten wir aus reiner Trägheit daran fest? Architektur umbauen oder weiter Symptome flicken? Vor weiteren Fixes mit Sir besprechen. Das ist keine gescheiterte Hypothese, das ist falsche Architektur. `debug_gate.py discussed <Ergebnis>`

## Rote Flaggen: STOPP, zurück zu Phase 1
"Erstmal schneller Fix, später untersuchen." "Probier X zu ändern und schau, ob es klappt." "Mehrere Änderungen, dann Tests laufen lassen." "Test überspringen, ich prüfe manuell." "Wahrscheinlich ist es X, ich fixe das." "Ich verstehe es nicht ganz, aber das könnte klappen." "Muster sagt X, ich passe es anders an." "Hier die Hauptprobleme: [Fixes ohne Untersuchung]". Lösungen vorschlagen vor der Datenfluss-Rückverfolgung. **"Noch ein Fix-Versuch" (nach 2+).** **Jeder Fix zeigt ein neues Problem an anderer Stelle.**
ALLE bedeuten: STOPP, zurück zu Phase 1. Bei 3+ gescheiterten Fixes: Architektur hinterfragen (Phase 4, Schritt 5). Signale von Sir, Ausreden, Kurzreferenz: `references/rationalizations.md`.

## Keine Ursache auffindbar
Zeigt die Untersuchung, dass das Problem wirklich umgebungsbedingt, zeitabhängig oder extern ist: Prozess abgeschlossen. Untersuchung dokumentieren, passende Behandlung umsetzen (Wiederholung, Timeout, Fehlermeldung), Überwachung und Logging für spätere Untersuchung ergänzen. ABER: 95 % der "keine Ursache"-Fälle sind unvollständige Untersuchung.
`debug_gate.py no-cause <Zusammenfassung> --handling <..> --monitoring <..>`

## Techniken
`references/root-cause-tracing.md` (rückwärts durch den Aufrufstapel zum Auslöser), `references/defense-in-depth.md` (nach dem Ursachenfund auf mehreren Ebenen validieren), `references/condition-based-waiting.md` (willkürliche Timeouts durch Bedingungsabfrage ersetzen).

## Protokoll, Verdrahtung, Fallbacks
- `debug_gate.py` erzwingt: Beweis vor Hypothese, eine Hypothese zugleich, bestätigte Ursache und scheiternder Test vor dem Fix, nach gescheitertem Fix neue Beweise, Stopp ab 3 gescheiterten Fixes. Abschluss: `debug_gate.py check`. Defekt: `reset` (bei offenem Architekturgespräch verweigert, nur mit Sir und `--force`). Zustandsdatei `.debug-state.json` nicht committen.
- Grenze: protokolliert Angaben des Agenten, beweist weder Beobachtung noch Ausführung. Exit 126, 127 und negative Codes zählen nie als scheiternder Test. Text mit führendem Minus nach `--` übergeben. `no-cause` ist bei offenem Architekturgespräch oder unverifiziertem Fix gesperrt.
- Dateien und Konfiguration suchen: `omniscient-scout`. Architekturfrage: `chief-architect`.
- Kein Testrahmen: Einmal-Skript als Reproduktion. Fehlender Zugriff auf Logs oder Umgebung: Sir fragen, nicht raten.
