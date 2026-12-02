# Prompt-Muster, häufige Fehler, Beispiel

## Beispielprompt für einen Agenten
```markdown
Behebe die 3 fehlschlagenden Tests in src/agents/agent-tool-abort.test.ts:

1. "should abort tool with partial output capture" - erwartet 'interrupted at' in der Nachricht
2. "should handle mixed completed and aborted tools" - schnelles Tool wurde abgebrochen statt abgeschlossen
3. "should properly track pendingToolCount" - erwartet 3 Ergebnisse, bekommt 0

Das sind Timing- und Race-Condition-Probleme. Deine Aufgabe:

1. Lies die Testdatei und verstehe, was jeder Test prüft
2. Finde die Ursache - Timing-Probleme oder echte Bugs?
3. Behebe es durch:
   - Beliebige Timeouts durch ereignisbasiertes Warten ersetzen
   - Bugs in der Abbruch-Implementierung beheben, falls vorhanden
   - Testerwartungen anpassen, falls sie geändertes Verhalten testen

Erhöhe NICHT einfach Timeouts - finde das eigentliche Problem.

Zurückgeben: Zusammenfassung dessen, was du gefunden und was du behoben hast.
```

## Parallel beauftragen (Muster)
```text
Subagent (general-purpose): "Fix agent-tool-abort.test.ts failures"
Subagent (general-purpose): "Fix batch-completion-behavior.test.ts failures"
Subagent (general-purpose): "Fix tool-approval-race-conditions.test.ts failures"
# All three run concurrently.
```
Mehrere Aufrufe in einer Antwort = parallele Ausführung. Einer je Antwort = sequentiell.

## Häufige Fehler
**❌ Zu breit:** "Repariere alle Tests" - der Agent verirrt sich
**✅ Konkret:** "Repariere agent-tool-abort.test.ts" - fokussierter Umfang

**❌ Kein Kontext:** "Behebe die Race Condition" - der Agent weiß nicht, wo
**✅ Kontext:** Fehlermeldungen und Testnamen einfügen

**❌ Keine Grenzen:** der Agent könnte alles umbauen
**✅ Grenzen:** "Produktionscode NICHT ändern" oder "Nur Tests reparieren"

**❌ Vage Ausgabe:** "Repariere es" - man weiß nicht, was sich änderte
**✅ Konkret:** "Zusammenfassung von Ursache und Änderungen zurückgeben"

## Wann NICHT nutzen
**Verwandte Fehlschläge:** Ein Fix könnte andere beheben - zuerst gemeinsam untersuchen
**Gesamtkontext nötig:** Das Verstehen erfordert das ganze System
**Explorative Fehlersuche:** Man weiß noch nicht, was defekt ist
**Geteilter Zustand:** Agents würden sich stören (gleiche Dateien, gleiche Ressourcen)

## Beispiel aus der Praxis
**Szenario:** 6 Testfehlschläge in 3 Dateien nach großem Refactoring

**Fehlschläge:**
- agent-tool-abort.test.ts: 3 Fehlschläge (Timing-Probleme)
- batch-completion-behavior.test.ts: 2 Fehlschläge (Tools werden nicht ausgeführt)
- tool-approval-race-conditions.test.ts: 1 Fehlschlag (Ausführungszähler = 0)

**Entscheidung:** Unabhängige Domänen - Abbruchlogik getrennt von Batch-Abschluss, getrennt von Race Conditions

**Beauftragung:**
```
Agent 1 → Fix agent-tool-abort.test.ts
Agent 2 → Fix batch-completion-behavior.test.ts
Agent 3 → Fix tool-approval-race-conditions.test.ts
```

**Ergebnisse:**
- Agent 1: Timeouts durch ereignisbasiertes Warten ersetzt
- Agent 2: Fehler in der Ereignisstruktur behoben (threadId an falscher Stelle)
- Agent 3: Warten auf das Ende der asynchronen Tool-Ausführung ergänzt

**Integration:** Alle Fixes unabhängig, keine Konflikte, gesamte Suite grün
