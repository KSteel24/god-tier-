# Rote Flaggen, Signale, Ausreden, Kurzreferenz

## Rote Flaggen: STOPP und dem Prozess folgen
Wer sich bei diesen Gedanken ertappt:
- "Erstmal schneller Fix, später untersuchen"
- "Probier einfach, X zu ändern, und schau, ob es klappt"
- "Mehrere Änderungen machen, Tests laufen lassen"
- "Test überspringen, ich prüfe manuell"
- "Wahrscheinlich ist es X, ich fixe das"
- "Ich verstehe es nicht ganz, aber das könnte klappen"
- "Das Muster sagt X, aber ich passe es anders an"
- "Hier die Hauptprobleme: [listet Fixes ohne Untersuchung]"
- Lösungen vorschlagen, bevor der Datenfluss zurückverfolgt ist
- **"Noch ein Fix-Versuch" (wenn schon 2+ versucht)**
- **Jeder Fix zeigt ein neues Problem an anderer Stelle**

**ALLE bedeuten: STOPP. Zurück zu Phase 1.**
**Wenn 3+ Fixes scheiterten:** Architektur hinterfragen (siehe Phase 4, Schritt 5).

## Signale von Sir: Du machst es falsch
**Auf diese Umlenkungen achten:**
- "Passiert das nicht?" - Du hast angenommen, ohne zu prüfen
- "Zeigt uns das ...?" - Du hättest Beweissammlung einbauen sollen
- "Hör auf zu raten" - Du schlägst Fixes ohne Verständnis vor
- "Denk ultra-gründlich darüber nach" - Grundlagen hinterfragen, nicht nur Symptome
- "Stecken wir fest?" (frustriert) - Dein Ansatz funktioniert nicht

**Bei diesen Signalen: STOPP. Zurück zu Phase 1.**

## Häufige Ausreden
| Ausrede | Wirklichkeit |
|---|---|
| "Problem ist einfach, Prozess unnötig" | Auch einfache Probleme haben Ursachen. Der Prozess ist bei einfachen Fehlern schnell. |
| "Notfall, keine Zeit für Prozess" | Systematische Fehlersuche ist SCHNELLER als Raten und Herumprobieren. |
| "Erst das hier probieren, dann untersuchen" | Der erste Fix setzt das Muster. Von Anfang an richtig machen. |
| "Ich schreibe den Test, nachdem der Fix wirkt" | Ungetestete Fixes halten nicht. Test zuerst beweist es. |
| "Mehrere Fixes zugleich spart Zeit" | Man kann nicht isolieren, was gewirkt hat. Erzeugt neue Fehler. |
| "Referenz zu lang, ich passe das Muster an" | Teilverständnis garantiert Fehler. Vollständig lesen. |
| "Ich sehe das Problem, ich fixe es" | Symptome sehen ≠ Ursache verstehen. |
| "Noch ein Fix-Versuch" (nach 2+ Fehlschlägen) | 3+ Fehlschläge = Architekturproblem. Muster hinterfragen, nicht erneut fixen. |

## Kurzreferenz
| Phase | Kernaktivitäten | Erfolgskriterium |
|---|---|---|
| **1. Ursache** | Fehler lesen, reproduzieren, Änderungen prüfen, Beweise sammeln | WAS und WARUM verstehen |
| **2. Muster** | Funktionierende Beispiele finden, vergleichen | Unterschiede identifizieren |
| **3. Hypothese** | Theorie bilden, minimal testen | Bestätigt oder neue Hypothese |
| **4. Umsetzung** | Test erstellen, fixen, prüfen | Fehler behoben, Tests bestehen |
