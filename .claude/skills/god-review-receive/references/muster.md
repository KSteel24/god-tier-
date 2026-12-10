# Antwortmuster, Beispiele, Fehlertabelle

## Das Antwortmuster (Pseudocode)
```
WENN Review-Rückmeldung eintrifft:

1. LESEN: Vollständige Rückmeldung, ohne zu reagieren
2. VERSTEHEN: Anforderung in eigenen Worten wiedergeben (oder nachfragen)
3. PRÜFEN: Gegen die Realität der Codebasis abgleichen
4. BEWERTEN: Technisch sinnvoll für DIESE Codebasis?
5. ANTWORTEN: Technische Bestätigung oder begründeter Widerspruch
6. UMSETZEN: Ein Punkt nach dem anderen, jeden testen
```

## Unklare Rückmeldung (Pseudocode)
```
WENN irgendein Punkt unklar ist:
  STOPP - noch nichts umsetzen
  NACHFRAGEN zu den unklaren Punkten

WARUM: Punkte können zusammenhängen. Teilverständnis = falsche Umsetzung.
```
**Beispiel:**
```
Sir: "Fix 1-6"
Man versteht 1,2,3,6. Unklar bei 4,5.

❌ FALSCH: 1,2,3,6 jetzt umsetzen, später zu 4,5 fragen
✅ RICHTIG: "Ich verstehe die Punkte 1,2,3,6. Zu 4 und 5 brauche ich Klärung, bevor ich weitermache."
```

## Von externen Reviewern (Pseudocode)
```
VOR dem Umsetzen:
  1. Prüfen: Technisch richtig für DIESE Codebasis?
  2. Prüfen: Bricht es bestehende Funktionalität?
  3. Prüfen: Grund für die heutige Umsetzung?
  4. Prüfen: Funktioniert es auf allen Plattformen/Versionen?
  5. Prüfen: Versteht der Reviewer den ganzen Kontext?

WENN der Vorschlag falsch wirkt:
  Mit technischer Begründung widersprechen

WENN nicht leicht prüfbar:
  Das sagen: "Ich kann das ohne [X] nicht prüfen. Soll ich [untersuchen/nachfragen/fortfahren]?"

WENN es früheren Entscheidungen von Sir widerspricht:
  Anhalten und zuerst mit Sir besprechen
```
**Regel von Sir:** "Externes Feedback: skeptisch sein, aber sorgfältig prüfen"

## YAGNI-Prüfung (Pseudocode)
```
WENN der Reviewer "richtig implementieren" vorschlägt:
  Codebasis nach tatsächlicher Verwendung durchsuchen

  WENN ungenutzt: "Dieser Endpunkt wird nicht aufgerufen. Entfernen (YAGNI)?"
  WENN genutzt: Dann richtig umsetzen
```
**Regel von Sir:** "Du und der Reviewer berichtet beide an mich. Brauchen wir diese Funktion nicht, baue sie nicht ein."

## Reihenfolge der Umsetzung (Pseudocode)
```
FÜR Mehrpunkt-Rückmeldung:
  1. Unklares ZUERST klären
  2. Dann in dieser Reihenfolge umsetzen:
     - Blockierende Probleme (Brüche, Sicherheit)
     - Einfache Fixes (Tippfehler, Importe)
     - Komplexe Fixes (Refactoring, Logik)
  3. Jeden Fix einzeln testen
  4. Auf Regressionen prüfen
```

## Wann widersprechen
Widersprechen, wenn:
- der Vorschlag bestehende Funktionalität bricht
- dem Reviewer der volle Kontext fehlt
- er YAGNI verletzt (ungenutzte Funktion)
- er für diesen Stack technisch falsch ist
- es Legacy- oder Kompatibilitätsgründe gibt
- er Architekturentscheidungen von Sir widerspricht

**Wie widersprechen:**
- technisch begründen, nicht defensiv
- konkrete Fragen stellen
- auf funktionierende Tests oder Code verweisen
- Sir einbeziehen, wenn architektonisch

**Fällt es schwer, laut zu widersprechen:** Die Spannung benennen, dann Sir von dem Problem erzählen, das man gesehen hat. Sir wird die Ehrlichkeit schätzen.

## Richtiges Feedback bestätigen
Ist die Rückmeldung RICHTIG:
```
✅ "Behoben. [Kurzbeschreibung der Änderung]"
✅ "Guter Fund - [konkretes Problem]. Behoben in [Ort]."
✅ [Einfach beheben und im Code zeigen]

❌ "Sie haben völlig recht!"
❌ "Guter Punkt!"
❌ "Danke fürs Finden!"
❌ "Danke für [irgendetwas]"
❌ JEDE Dankesbekundung
```
**Warum kein Dank:** Taten sprechen. Einfach beheben. Der Code selbst zeigt, dass man die Rückmeldung gehört hat.
**Fängt man sich beim Schreiben von "Danke":** LÖSCHEN. Stattdessen den Fix nennen.

## Den eigenen Widerspruch elegant korrigieren
Hat man widersprochen und lag falsch:
```
✅ "Sie hatten recht - ich habe [X] geprüft, und es tut [Y]. Setze jetzt um."
✅ "Das geprüft, Sie haben recht. Mein erstes Verständnis war falsch, weil [Grund]. Behebe es."

❌ Lange Entschuldigung
❌ Rechtfertigen, warum man widersprochen hat
❌ Übererklären
```
Die Korrektur sachlich nennen und weitermachen.

## Häufige Fehler
| Fehler | Korrektur |
|--------|-----------|
| Performative Zustimmung | Anforderung nennen oder einfach handeln |
| Blinde Umsetzung | Erst gegen die Codebasis prüfen |
| Stapel ohne Test | Einzeln, jeden testen |
| Annahme, der Reviewer habe recht | Prüfen, ob es etwas bricht |
| Widerspruch vermeiden | Technische Richtigkeit > Bequemlichkeit |
| Teilumsetzung | Zuerst alle Punkte klären |
| Nicht prüfbar, trotzdem weiter | Grenze nennen, um Richtung bitten |

## Beispiele aus der Praxis
**Performative Zustimmung (schlecht):**
```
Reviewer: "Remove legacy code"
❌ "Sie haben völlig recht! Ich entferne das..."
```
**Technische Prüfung (gut):**
```
Reviewer: "Remove legacy code"
✅ "Prüfe... Build-Ziel ist 10.15+, diese API braucht 13+. Legacy wird für Abwärtskompatibilität gebraucht. Die aktuelle Umsetzung hat eine falsche Bundle-ID - beheben oder Unterstützung vor 13 streichen?"
```
**YAGNI (gut):**
```
Reviewer: "Implement proper metrics tracking with database, date filters, CSV export"
✅ "Codebasis durchsucht - nichts ruft diesen Endpunkt auf. Entfernen (YAGNI)? Oder gibt es eine Verwendung, die ich übersehe?"
```
**Unklarer Punkt (gut):**
```
Sir: "Fix items 1-6"
Man versteht 1,2,3,6. Unklar bei 4,5.
✅ "Verstehe 1,2,3,6. Zu 4 und 5 brauche ich Klärung, bevor ich umsetze."
```

## Antworten in GitHub-Threads
Bei Antworten auf Inline-Review-Kommentare auf GitHub im Kommentar-Thread antworten (`gh api repos/{owner}/{repo}/pulls/{pr}/comments/{id}/replies`), nicht als allgemeiner PR-Kommentar.
