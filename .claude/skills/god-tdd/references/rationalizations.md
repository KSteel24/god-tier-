# Ausreden und Rote Flaggen

## Ausreden und Wirklichkeit
| Ausrede | Wirklichkeit |
|---|---|
| "Zu einfach zum Testen" | Einfacher Code bricht. Der Test kostet 30 Sekunden. |
| "Ich teste danach" | Nachträglich geschriebene Tests bestehen sofort, das beweist nichts. Sie prüfen vielleicht das Falsche, die Implementierung statt das Verhalten, oder übersehen den vergessenen Randfall. Man sah sie nie scheitern, also ist nie bewiesen, dass sie den Fehler fangen. Test zuerst erzwingt dieses Scheitern. |
| "Tests danach erreichen dasselbe Ziel (Geist, nicht Ritual)" | Tests danach beantworten "Was tut das?", Tests zuerst "Was soll das tun?". Nachträgliche Tests sind vom bereits geschriebenen Code gefärbt: man prüft die erinnerten Fälle, nicht die, die man entdeckt hätte. Abdeckung ohne Beweis, dass die Tests funktionieren. |
| "Schon manuell getestet" | Manuelles Testen ist ad hoc: keine Aufzeichnung, was abgedeckt wurde, kein Wiederholen bei Codeänderung, unter Druck leicht vergessen. "Hat funktioniert, als ich es probierte" ist nicht umfassend. Automatische Tests laufen jedes Mal gleich. |
| "X Stunden löschen ist Verschwendung" | Trugschluss versunkener Kosten: die Zeit ist so oder so verbraucht. Die echte Wahl: mit TDD neu schreiben (hohes Vertrauen) oder behalten und Tests anflicken (geringes Vertrauen, wahrscheinlich Fehler). Code zu behalten, dem man nicht traut, ist die Verschwendung. |
| "Als Referenz behalten, Tests zuerst schreiben" | Man wird ihn anpassen. Das ist Testen danach. Löschen heißt löschen. |
| "Muss erst erkunden" | In Ordnung. Erkundung wegwerfen, dann mit TDD beginnen. |
| "Test schwierig = Design unklar" | Auf den Test hören. Schwer zu testen heißt schwer zu benutzen. |
| "TDD bremst mich" | TDD ist der pragmatische Weg: fängt Fehler vor dem Commit, verhindert Rückfälle, erlaubt Refactoring ohne Angst. "Pragmatische" Abkürzungen heißen Debuggen in Produktion, also langsamer. |
| "Manuell schneller" | Manuelles Testen beweist keine Randfälle. Man testet jede Änderung neu. |
| "Bestehender Code hat keine Tests" | Man verbessert ihn gerade. Tests für den bestehenden Code ergänzen. |

## Rote Flaggen: Stopp und von vorn
- Code vor Test
- Test nach Implementierung
- Test besteht sofort
- Scheitern nicht erklärbar
- Tests "später" ergänzt
- "Nur dieses Mal" rationalisiert
- "Ich habe schon manuell getestet"
- "Tests danach erfüllen denselben Zweck"
- "Es geht um den Geist, nicht das Ritual"
- "Als Referenz behalten" oder "bestehenden Code anpassen"
- "Schon X Stunden investiert, Löschen ist Verschwendung"
- "TDD ist dogmatisch, ich bin pragmatisch"
- "Das hier ist anders, weil ..."

**Alle bedeuten: Code löschen. Mit TDD von vorn beginnen.**
