# Phasen im Volltext

## Mehrkomponenten-Systeme: Beweise sammeln (Phase 1, Schritt 4)
**WENN das System mehrere Komponenten hat (CI → Build → Signierung, API → Dienst → Datenbank):**
**VOR Fix-Vorschlägen Diagnose-Instrumentierung einbauen:**
```
Für JEDE Komponentengrenze:
  - Protokollieren, welche Daten in die Komponente eintreten
  - Protokollieren, welche Daten aus der Komponente austreten
  - Weitergabe von Umgebung/Konfiguration prüfen
  - Zustand in jeder Schicht prüfen

Einmal laufen lassen, um Beweise zu sammeln, WO es bricht
DANN die Beweise analysieren, um die scheiternde Komponente zu finden
DANN genau diese Komponente untersuchen
```

**Beispiel (mehrschichtiges System):**
```bash
# Layer 1: Workflow
echo "=== Zugangsdaten im Workflow verfügbar: ==="
echo "IDENTITY: $([ -n "${IDENTITY:-}" ] && echo SET || echo UNSET)"

# Layer 2: Build script
echo "=== Env vars in build script: ==="
printenv IDENTITY >/dev/null 2>&1 && echo "IDENTITY in environment" || echo "IDENTITY not in environment"

# Layer 3: Signing script
echo "=== Keychain state: ==="
security list-keychains
security find-identity -v

# Layer 4: Actual signing
codesign --sign "$IDENTITY" --verbose=4 "$APP"
```
**Das zeigt:** Welche Schicht scheitert (Zugangsdaten → Workflow ✓, Workflow → Build ✗).

## Phase 1 im Detail
1. **Fehlermeldungen sorgfältig lesen:** Fehler und Warnungen nicht überspringen. Sie enthalten oft die genaue Lösung. Stacktraces vollständig lesen. Zeilennummern, Dateipfade, Fehlercodes notieren.
2. **Konsistent reproduzieren:** Lässt es sich zuverlässig auslösen? Welche genauen Schritte? Passiert es jedes Mal? Wenn nicht reproduzierbar: mehr Daten sammeln, nicht raten.
3. **Letzte Änderungen prüfen:** Was hat sich geändert, das dies verursachen könnte? Git-Diff, letzte Commits. Neue Abhängigkeiten, Konfigurationsänderungen. Unterschiede in der Umgebung.
4. **Beweise in Mehrkomponenten-Systemen sammeln:** siehe oben.
5. **Datenfluss zurückverfolgen** (Fehler tief im Aufrufstapel): `root-cause-tracing.md` (vollständige Rückverfolgungstechnik). Kurzfassung: Woher stammt der schlechte Wert? Was hat damit aufgerufen? Weiter nach oben verfolgen, bis die Quelle gefunden ist. An der Quelle beheben, nicht am Symptom.

## Phase 2 im Detail: Muster vor dem Fix finden
1. **Funktionierende Beispiele finden:** Ähnlichen funktionierenden Code in derselben Codebasis suchen. Was funktioniert und ähnelt dem Kaputten?
2. **Gegen Referenzen vergleichen:** Wird ein Muster umgesetzt, die Referenzimplementierung VOLLSTÄNDIG lesen. Nicht überfliegen, jede Zeile lesen. Das Muster ganz verstehen, bevor man es anwendet.
3. **Unterschiede identifizieren:** Was unterscheidet Funktionierendes von Kaputtem? Jeden Unterschied auflisten, egal wie klein. Nicht annehmen, "das kann nicht zählen".
4. **Abhängigkeiten verstehen:** Welche anderen Komponenten braucht das? Welche Einstellungen, Konfiguration, Umgebung? Welche Annahmen trifft es?

## Phase 3 im Detail: Hypothese und Test
1. **Eine Hypothese bilden:** Klar benennen: "Ich glaube, X ist die Ursache, weil Y". Aufschreiben. Konkret sein, nicht vage.
2. **Minimal testen:** Die KLEINSTMÖGLICHE Änderung machen, um die Hypothese zu testen. Eine Variable zugleich. Nicht mehrere Dinge auf einmal beheben.
3. **Vor dem Weitermachen prüfen:** Hat es funktioniert? Ja → Phase 4. Nicht? NEUE Hypothese bilden. NICHT weitere Fixes obendrauf legen.
4. **Wenn man es nicht weiß:** "Ich verstehe X nicht" sagen. Nicht vorgeben zu wissen. Um Hilfe bitten. Weiter recherchieren.

## Phase 4 im Detail: Umsetzung
1. **Scheiternden Testfall erstellen:** Einfachste mögliche Reproduktion. Automatisierter Test, wenn möglich. Einmal-Testskript, wenn kein Framework vorhanden. MUSS vor dem Fix existieren. Den Skill `god-tdd` für saubere scheiternde Tests nutzen.
2. **Einen einzelnen Fix umsetzen:** Die erkannte Ursache beheben. EINE Änderung zugleich. Keine "wenn ich schon hier bin"-Verbesserungen. Kein gebündeltes Refactoring.
3. **Fix prüfen:** Besteht der Test jetzt? Sind keine anderen Tests gebrochen? Ist das Problem tatsächlich gelöst? Den Skill `verification-before-completion` nutzen, bevor Erfolg gemeldet wird.
4. **Wenn der Fix nicht wirkt:** STOPP. Zählen: Wie viele Fixes wurden versucht? Unter 3: zurück zu Phase 1, mit neuen Informationen neu analysieren. **Ab 3: STOPP und die Architektur hinterfragen (Schritt 5).** Fix Nr. 4 NICHT ohne Architekturgespräch versuchen.
5. **Wenn 3+ Fixes scheiterten: Architektur hinterfragen.**
   **Muster, die auf ein Architekturproblem deuten:**
   - Jeder Fix legt neuen gemeinsamen Zustand, neue Kopplung oder ein neues Problem an anderer Stelle offen
   - Fixes erfordern "massives Refactoring" zur Umsetzung
   - Jeder Fix erzeugt neue Symptome anderswo

   **STOPP und Grundlagen hinterfragen:**
   - Ist dieses Muster grundsätzlich tragfähig?
   - Halten wir daran "aus reiner Trägheit" fest?
   - Sollten wir die Architektur umbauen, statt weiter Symptome zu beheben?

   **Mit Sir besprechen, bevor weitere Fixes versucht werden.**
   Das ist KEINE gescheiterte Hypothese, das ist eine falsche Architektur.

## Protokoll-Ablauf mit debug_gate.py (Beispiel)
```bash
python3 scripts/debug_gate.py evidence "Stacktrace endet in WorktreeManager, projectDir ist leer"
python3 scripts/debug_gate.py hypothesis "tempDir wird vor beforeEach gelesen" --because "Getter liefert beim Import leeren String"
python3 scripts/debug_gate.py test confirmed
python3 scripts/debug_gate.py repro 1
python3 scripts/debug_gate.py fix worked "tempDir als Getter, der vor beforeEach wirft"
python3 scripts/debug_gate.py verify 0
python3 scripts/debug_gate.py check
```
