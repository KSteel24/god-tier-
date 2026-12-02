---
name: god-review-receive
description: Code-Review-Rückmeldung bearbeiten, bevor Vorschläge umgesetzt werden, besonders wenn sie unklar oder technisch fragwürdig wirkt: verstehen, am Code prüfen, bewerten, sachlich antworten oder widersprechen, einzeln umsetzen und testen. Keine Zustimmungsfloskeln, keine blinde Umsetzung. Nutzen bei Review-Kommentaren, Feedback zum Code, PR-Anmerkungen. Kompilierte Fassung von receiving-code-review.
---

# God-Review-Receive

Quelle: obra/superpowers (MIT), kompiliert, siehe NOTICE.md. Vollständigkeitsliste: `references/parity.md`. Antwortmuster, Beispiele und Fehlertabelle im Volltext: `references/muster.md`. `gate` bedeutet `python3 scripts/review_gate.py`.

## Kern
Code-Review verlangt technische Bewertung, keine emotionale Darbietung.
**Grundsatz:** Erst prüfen, dann umsetzen. Fragen statt annehmen. Technische Richtigkeit vor sozialer Bequemlichkeit.

## Das Antwortmuster
Beim Erhalten von Review-Rückmeldung:
1. **LESEN:** die vollständige Rückmeldung, ohne zu reagieren. `gate intake --items N --source partner|external`
2. **VERSTEHEN:** die Anforderung in eigenen Worten wiedergeben (oder nachfragen). `gate understand <Nr> --restated <..>`, sonst `gate unclear <Nr> --question <..>`
3. **PRÜFEN:** gegen die Realität der Codebasis. `gate verify <Nr> --result correct|wrong|unverifiable|unused|conflict --check <..> [--five yes]`
4. **BEWERTEN:** technisch sinnvoll für DIESE Codebasis? `gate decide <Nr> implement|pushback|ask --text <..> [--kind blocking|simple|complex] [--evidence <..>]`
5. **ANTWORTEN:** technische Bestätigung oder begründeter Widerspruch. `gate reply <Nr> --kind fix|pushback|clarify|correction --target thread|top-level|chat --inline yes|no --text <..>`
6. **UMSETZEN:** ein Punkt nach dem anderen, jeden testen. `gate fixed <Nr> --exit <Code> --tests N --failures F`

Ablauf im Gate: `verify` und `decide` je Punkt (Widerspruch setzt ein `verify --result wrong` voraus, bei Sir als Quelle darf `verify` bei Umsetzung entfallen), erst alle Punkte entscheiden, dann `fixed`; `reply --kind fix` erst nach `fixed`. Frage an Sir: `gate answer <Nr> --then implement|drop --text <Wortlaut> [--kind ..]`. Abschluss: `gate regression ...`, dann `gate report` (ohne Argumente).

## Verbotene Antworten
**NIE:** "Sie haben völlig recht!" (Verstoß gegen die Anweisungsdatei, im Original: "You're absolutely right!"), "Guter Punkt!" oder "Ausgezeichnetes Feedback!" (performativ), "Ich setze das gleich um" (vor der Prüfung).
**STATTDESSEN:** die technische Anforderung wiedergeben, Klärungsfragen stellen, bei Fehler technisch begründet widersprechen, einfach loslegen (Taten statt Worte). `gate reply` lehnt die Floskeln samt Dank ab.

## Unklare Rückmeldung
Ist irgendein Punkt unklar: STOPP, noch nichts umsetzen, zu den unklaren Punkten nachfragen. **Warum:** Punkte können zusammenhängen, Teilverständnis führt zur falschen Umsetzung.
Beispiel: Sir sagt "1-6 beheben", man versteht 1, 2, 3, 6, unklar sind 4 und 5. ❌ FALSCH: 1, 2, 3, 6 jetzt umsetzen, 4 und 5 später fragen. ✅ RICHTIG: "Ich verstehe 1, 2, 3, 6. Zu 4 und 5 brauche ich Klärung, bevor ich weitermache." Das Gate sperrt Umsetzung, solange ein Punkt unklar ist.

## Behandlung nach Quelle
**Von Sir:** vertrauenswürdig, nach dem Verstehen umsetzen; trotzdem fragen, wenn der Umfang unklar ist; keine performative Zustimmung; direkt handeln oder technisch bestätigen.
**Von externen Reviewern, VOR dem Umsetzen:** 1. Technisch richtig für DIESE Codebasis? 2. Bricht es bestehende Funktionalität? 3. Grund für die heutige Umsetzung? 4. Funktioniert es auf allen Plattformen und Versionen? 5. Versteht der Reviewer den ganzen Kontext? (`--five yes` bestätigt alle fünf.)
Wirkt der Vorschlag falsch: mit technischer Begründung widersprechen. Lässt er sich nicht leicht prüfen: das sagen ("Ich kann das ohne [X] nicht prüfen. Soll ich [untersuchen/nachfragen/fortfahren]?"). Kollidiert er mit früheren Entscheidungen von Sir: anhalten und zuerst mit Sir besprechen (`ask`).
**Regel von Sir:** "Externes Feedback: skeptisch sein, aber sorgfältig prüfen."

## YAGNI-Prüfung bei "professionellen" Funktionen
Schlägt ein Reviewer vor, etwas "richtig zu implementieren": die Codebasis nach tatsächlicher Verwendung durchsuchen. Ungenutzt: "Dieser Endpunkt wird nicht aufgerufen. Entfernen (YAGNI)?" (`--result unused`, dann `ask`). Genutzt: dann richtig umsetzen.
**Regel von Sir:** "Du und der Reviewer berichtet beide an mich. Brauchen wir diese Funktion nicht, bauen wir sie nicht ein."

## Reihenfolge der Umsetzung
Bei Mehrpunkt-Rückmeldung: 1. Unklares ZUERST klären. 2. Dann in dieser Reihenfolge: blockierende Probleme (Brüche, Sicherheit), einfache Fixes (Tippfehler, Importe), komplexe Fixes (Refactoring, Logik). 3. Jeden Fix einzeln testen. 4. Auf Regressionen prüfen (`gate regression --exit <Code> --tests N --failures F`).

## Wann widersprechen
Bei: Vorschlag bricht bestehende Funktionalität; Reviewer kennt den Kontext nicht; verletzt YAGNI; technisch falsch für diesen Stack; Legacy- oder Kompatibilitätsgründe; Konflikt mit Architekturentscheidungen von Sir.
**Wie:** technisch begründen, nicht defensiv; konkrete Fragen stellen; auf funktionierende Tests oder Code verweisen; Sir einbeziehen, wenn architektonisch. `gate decide <Nr> pushback --text <..> --evidence <Beleg>`
**Fällt Widerspruch laut schwer:** die Spannung benennen und Sir von dem Problem berichten, das man sieht. Sir wird die Ehrlichkeit schätzen.

## Richtiges Feedback bestätigen, eigenen Irrtum korrigieren
Ist die Rückmeldung richtig: "Behoben. [Kurzbeschreibung der Änderung]" oder "Guter Fund - [konkretes Problem]. Behoben in [Ort]." oder einfach beheben und im Code zeigen. Kein Dank, keine Zustimmungsfloskel: Taten sprechen, der Code zeigt, dass man es gehört hat. Fängt man sich beim "Danke": LÖSCHEN, stattdessen den Fix nennen.
Hat man zu Unrecht widersprochen: "Sie hatten recht - ich habe [X] geprüft, und es tut [Y]. Setze um." Keine lange Entschuldigung, keine Verteidigung, kein Übererklären; sachlich korrigieren und weitermachen (`gate reverse`, höchstens 300 Zeichen).
Beispiele, Fehlertabelle und GitHub-Thread-Antworten: `references/muster.md`. Inline-Review-Kommentare auf GitHub im Kommentar-Thread beantworten, nicht als allgemeinen PR-Kommentar.

## Gate-Skript, Verdrahtung, Fallbacks
- `gate` bewertet keinen Code und führt nichts aus. Es verlangt die Angaben und erzwingt: Aufnahme vor allem, Verstehen vor Prüfen und Entscheiden, externe Quelle nur mit Prüfung und allen fünf Prüfungen, Ergebnis-zu-Entscheidung-Matrix (falsch erlaubt nur Widerspruch oder Frage; nicht prüfbar, ungenutzt, Konflikt nur Frage), Widerspruch nur mit Beleg, keine Umsetzung bei unklaren Punkten, Reihenfolge blockierend, einfach, komplex (auch für Punkte, die erst nach `answer` oder `reverse` zur Umsetzung werden), jede Behebung mit Testbeleg, Regressionslauf nach allen Behebungen, Bericht nur wenn jeder Punkt erledigt, widersprochen (mit Antwort) oder von Sir verworfen ist. Jeder Abschlusspfad hat eigene Regeln: Umsetzung, Widerspruch, Frage mit Antwort von Sir (umsetzen oder verwerfen), Rücknahme eines Widerspruchs, Abbruch (`gate abort --reason <..>`, nie ein Bericht). Nach Abschluss lehnt es alles ab außer `check`, `status`, `reset`.
- Exit 126, 127 und negative Codes zählen nie als Testlauf, null Tests sind kein Beleg. `check` zeigt offene Punkte, `status` den Stand, `reset` verwirft Zustand samt Ereignisprotokoll, auch nach Abschluss (Neuanlauf; für Nachweise vorher `status` sichern), unlesbare oder fremde Dateien nur mit `--force`.
- Zustandsdatei `.review-state.json` nicht committen. Tests: `python3 -B -I scripts/test_review_gate.py`.
- Grenzen: Das Gate beweist weder, dass geprüft oder getestet wurde, noch dass Angaben stimmen (Selbstauskunft). Der Floskel-Filter ist eine Wortliste (Englisch, Deutsch, mit Unicode-Normalisierung) und läuft nur bei `reply` und `reverse`. Er findet weder Umschreibungen noch Homoglyphen (kyrillisches a), Bindestrich- oder Buchstabenabstands-Varianten und schlägt bei Wörtern im Code an (etwa ein Feld `thanks`): dann den Wortlaut umformulieren.
- Danach: Fehlersuche mit `god-debug`, je Fix `god-tdd`, vor jeder Fertigmeldung `god-verify`.
- Kein Zugriff auf die Codebasis oder die Tests: das sagen, nichts erfinden.
