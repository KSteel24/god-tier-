# Parity-Liste: receiving-code-review (SKILL.md, 205 Zeilen)

Quelle: obra/superpowers, Commit 22f0b463e7a5e579904dd6211a520321035526f7, MIT. Q: S = SKILL.md, Zahl = Zeile der Quelle. Token = Textstelle, die im Ort stehen muss (Prüfung per Skript beim Bau, exakte Schreibung).
Übersetzt ins Deutsche; "your human partner" ist durch "Sir" ersetzt, Befehle und Beispiel-Reviewertexte bleiben englisch. Entfallen: nichts (Pseudocode-Blöcke und Beispiele stehen in references/muster.md). Hinzugekommen: N01 bis N10.

| ID | Q | Funktion | Ort | Token |
|---|---|---|---|---|
| F01 | S3 | Trigger: Review-Rückmeldung vor der Umsetzung, unklar oder fragwürdig | SKILL.md | `Code-Review-Rückmeldung bearbeiten, bevor Vorschläge umgesetzt werden` |
| F02 | S3 | Technische Strenge, keine performative Zustimmung oder blinde Umsetzung | SKILL.md | `Keine Zustimmungsfloskeln, keine blinde Umsetzung` |
| F03 | S10 | Review verlangt technische Bewertung, keine emotionale Darbietung | SKILL.md | `verlangt technische Bewertung, keine emotionale Darbietung` |
| F04 | S12 | Grundsatz: erst prüfen, fragen statt annehmen, Richtigkeit vor Bequemlichkeit | SKILL.md | `Technische Richtigkeit vor sozialer Bequemlichkeit` |
| F05 | S19 | Schritt 1 Lesen ohne Reaktion | SKILL.md | `die vollständige Rückmeldung, ohne zu reagieren` |
| F06 | S20 | Schritt 2 in eigenen Worten wiedergeben | SKILL.md | `die Anforderung in eigenen Worten wiedergeben (oder nachfragen)` |
| F07 | S21 | Schritt 3 gegen die Codebasis prüfen | SKILL.md | `gegen die Realität der Codebasis` |
| F08 | S22 | Schritt 4 für diese Codebasis bewerten | SKILL.md | `technisch sinnvoll für DIESE Codebasis?` |
| F09 | S23 | Schritt 5 Bestätigung oder begründeter Widerspruch | SKILL.md | `technische Bestätigung oder begründeter Widerspruch` |
| F10 | S24 | Schritt 6 ein Punkt nach dem anderen, jeden testen | SKILL.md | `ein Punkt nach dem anderen, jeden testen` |
| F11 | S29 | Verbotene Antworten: Zustimmung, Lob, Umsetzung vor Prüfung | SKILL.md | `"Ich setze das gleich um" (vor der Prüfung)` |
| F12 | S30 | Zustimmungsfloskel als Verstoß gegen die Anweisungsdatei | SKILL.md | `Verstoß gegen die Anweisungsdatei` |
| F13 | S34 | Stattdessen: Anforderung nennen, fragen, widersprechen, handeln | SKILL.md | `Taten statt Worte` |
| F14 | S43 | Unklarer Punkt: STOPP, nichts umsetzen, nachfragen | SKILL.md | `STOPP, noch nichts umsetzen` |
| F15 | S47 | Warum: Punkte hängen zusammen, Teilverständnis führt zu falscher Umsetzung | SKILL.md | `Teilverständnis führt zur falschen Umsetzung` |
| F16 | S52 | Beispiel 1-6 mit 4 und 5 unklar | SKILL.md | `Zu 4 und 5 brauche ich Klärung, bevor ich weitermache.` |
| F17 | S61 | Quelle Sir: vertrauenswürdig | SKILL.md | `vertrauenswürdig, nach dem Verstehen umsetzen` |
| F18 | S63 | Trotzdem fragen bei unklarem Umfang | SKILL.md | `trotzdem fragen, wenn der Umfang unklar ist` |
| F19 | S64 | Keine performative Zustimmung | SKILL.md | `keine performative Zustimmung` |
| F20 | S67 | Externe Reviewer, fünf Prüfungen vor dem Umsetzen | SKILL.md | `Versteht der Reviewer den ganzen Kontext?` |
| F21 | S71 | Prüfung 2: bricht es Bestehendes | SKILL.md | `Bricht es bestehende Funktionalität?` |
| F22 | S73 | Prüfung 4: alle Plattformen und Versionen | SKILL.md | `Funktioniert es auf allen Plattformen und Versionen?` |
| F23 | S76 | Falsch wirkender Vorschlag: technisch widersprechen | SKILL.md | `mit technischer Begründung widersprechen` |
| F24 | S79 | Nicht prüfbar: das sagen und fragen | SKILL.md | `Ich kann das ohne [X] nicht prüfen.` |
| F25 | S82 | Konflikt mit früheren Entscheidungen von Sir: anhalten, besprechen | SKILL.md | `anhalten und zuerst mit Sir besprechen` |
| F26 | S86 | Regel von Sir: skeptisch, aber sorgfältig prüfen | SKILL.md | `skeptisch sein, aber sorgfältig prüfen` |
| F27 | S88 | YAGNI-Prüfung bei professionellen Funktionen | SKILL.md | `YAGNI-Prüfung bei "professionellen" Funktionen` |
| F28 | S92 | Verwendung per Suche prüfen | SKILL.md | `die Codebasis nach tatsächlicher Verwendung durchsuchen` |
| F29 | S94 | Ungenutzt: Entfernen (YAGNI)? | SKILL.md | `Dieser Endpunkt wird nicht aufgerufen. Entfernen (YAGNI)?` |
| F30 | S98 | Regel von Sir: nicht brauchen, nicht einbauen | SKILL.md | `Brauchen wir diese Funktion nicht, bauen wir sie nicht ein.` |
| F31 | S104 | Reihenfolge: Unklares zuerst | SKILL.md | `Unklares ZUERST klären` |
| F32 | S106 | Reihenfolge: blockierend, einfach, komplex | SKILL.md | `blockierende Probleme (Brüche, Sicherheit), einfache Fixes (Tippfehler, Importe), komplexe Fixes (Refactoring, Logik)` |
| F33 | S109 | Jeden Fix einzeln testen | SKILL.md | `Jeden Fix einzeln testen.` |
| F34 | S110 | Auf Regressionen prüfen | SKILL.md | `Auf Regressionen prüfen` |
| F35 | S113 | Sechs Widerspruchsgründe | SKILL.md | `Konflikt mit Architekturentscheidungen von Sir` |
| F36 | S124 | Wie widersprechen: technisch, nicht defensiv | SKILL.md | `technisch begründen, nicht defensiv` |
| F37 | S126 | Auf funktionierende Tests oder Code verweisen | SKILL.md | `auf funktionierende Tests oder Code verweisen` |
| F38 | S127 | Sir einbeziehen bei Architektur | SKILL.md | `Sir einbeziehen, wenn architektonisch` |
| F39 | S129 | Unbehagen beim Widersprechen benennen | SKILL.md | `Fällt Widerspruch laut schwer` |
| F40 | S135 | Richtiges Feedback: Behoben mit Kurzbeschreibung | SKILL.md | `"Behoben. [Kurzbeschreibung der Änderung]"` |
| F41 | S136 | Guter Fund mit Ort | SKILL.md | `"Guter Fund - [konkretes Problem]. Behoben in [Ort]."` |
| F42 | S143 | Keine Dankesbekundung | SKILL.md | `Kein Dank, keine Zustimmungsfloskel` |
| F43 | S146 | Warum kein Dank: Taten sprechen | SKILL.md | `Taten sprechen, der Code zeigt, dass man es gehört hat` |
| F44 | S148 | Beim Danke ertappt: löschen, Fix nennen | SKILL.md | `LÖSCHEN, stattdessen den Fix nennen` |
| F45 | S154 | Eigenen Widerspruch korrigieren | SKILL.md | `Sie hatten recht - ich habe [X] geprüft, und es tut [Y]. Setze um.` |
| F46 | S157 | Keine lange Entschuldigung, keine Verteidigung, kein Übererklären | SKILL.md | `Keine lange Entschuldigung, keine Verteidigung, kein Übererklären` |
| F47 | S162 | Korrektur sachlich nennen und weitermachen | SKILL.md | `sachlich korrigieren und weitermachen` |
| F48 | S164 | Fehlertabelle | references/muster.md | `Anforderung nennen oder einfach handeln` |
| F49 | S174 | Nicht prüfbar, trotzdem weiter: Grenze nennen | references/muster.md | `Grenze nennen, um Richtung bitten` |
| F50 | S176 | Beispiel performative Zustimmung (schlecht) | references/muster.md | `❌ "Sie haben völlig recht! Ich entferne das..."` |
| F51 | S187 | Beispiel technische Prüfung (gut) | references/muster.md | `Build-Ziel ist 10.15+, diese API braucht 13+.` |
| F52 | S193 | Beispiel YAGNI (gut) | references/muster.md | `Codebasis durchsucht - nichts ruft diesen Endpunkt auf.` |
| F53 | S200 | Beispiel unklarer Punkt (gut) | references/muster.md | `Verstehe 1,2,3,6. Zu 4 und 5 brauche ich Klärung, bevor ich umsetze.` |
| F54 | S203 | GitHub: im Kommentar-Thread antworten | SKILL.md | `im Kommentar-Thread beantworten, nicht als allgemeinen PR-Kommentar` |
| F55 | S205 | Befehl für Thread-Antwort | references/muster.md | `gh api repos/{owner}/{repo}/pulls/{pr}/comments/{id}/replies` |
| N01 | neu | Gate erzwingt Reihenfolge und Regeln | scripts/review_gate.py | `Gate fuer god-review-receive` |
| N02 | neu | Tests für das Gate | scripts/test_review_gate.py | `test_report_partner_path` |
| N03 | neu | Abschlusspfade mit eigenen Regeln | SKILL.md | `Jeder Abschlusspfad hat eigene Regeln` |
| N04 | neu | Tests mit -B -I | SKILL.md | `python3 -B -I scripts/test_review_gate.py` |
| N05 | neu | Verdrahtung, Fallback, Grenzen | SKILL.md | `Kein Zugriff auf die Codebasis oder die Tests` |
| N06 | neu | Floskel-Filter mit Umgehungsschutz (NFKC, unsichtbare Zeichen) | scripts/review_gate.py | `Verbotene Wendung` |
| N07 | neu | Unklare Punkte sperren jede Umsetzung | scripts/review_gate.py | `Unklare Punkte zuerst klaeren` |
| N08 | neu | Widerspruch nur mit Beleg | scripts/review_gate.py | `Widerspruch braucht technische Begruendung mit Beleg` |
| N09 | neu | Reihenfolge blockierend, einfach, komplex | scripts/review_gate.py | `Reihenfolge: erst` |
| N10 | neu | Ergebnis-zu-Entscheidung-Matrix | scripts/review_gate.py | `erlaubt nur:` |
