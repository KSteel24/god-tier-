---
name: god-verify
description: Verifikation vor jeder Erfolgsaussage, also vor "fertig", "behoben", "besteht", vor Commit, Push, PR, Aufgabenabschluss und Delegation. Evidenz vor Behauptungen, frisch und vollständig. Nutzen bei Fertigmeldung, Abschluss, Commit, PR. Kompilierte Fassung von verification-before-completion.
---

# God-Verify

Quelle: obra/superpowers (MIT), kompiliert, siehe NOTICE.md. Vollständigkeitsliste: `references/parity.md`. Muster und Ausreden im Volltext: `references/patterns.md`.

## Kern
Evidenz vor Behauptungen, immer. Den Buchstaben dieser Regel verletzen heißt den Geist der Regel verletzen.

## Eisernes Gesetz
KEINE FERTIGMELDUNG OHNE FRISCHE VERIFIKATIONS-EVIDENZ.
Wurde der Prüfbefehl nicht in dieser Nachricht ausgeführt, darf man nicht behaupten, dass er besteht.

## Gate-Funktion
VOR jeder Statusaussage und jedem Ausdruck von Zufriedenheit:
1. IDENTIFIZIEREN: Welcher Befehl beweist die Aussage?
2. AUSFÜHREN: den VOLLSTÄNDIGEN Befehl, frisch und komplett.
3. LESEN: gesamte Ausgabe, Exit-Code prüfen, Fehlschläge zählen.
4. PRÜFEN: Bestätigt die Ausgabe die Aussage? NEIN: tatsächlichen Status mit Evidenz nennen. JA: Aussage MIT Evidenz nennen.
5. ERST DANN: die Aussage treffen.
Einen Schritt überspringen heißt lügen, nicht verifizieren.

## Was jede Aussage braucht
| Aussage | Erfordert | Nicht ausreichend |
|---|---|---|
| Tests bestehen | Testbefehl-Ausgabe: 0 Fehlschläge | Früherer Lauf, "sollte bestehen" |
| Linter sauber | Linter-Ausgabe: 0 Fehler | Teilprüfung, Hochrechnung |
| Build gelingt | Build-Befehl: Exit 0 | Linter besteht, Logs sehen gut aus |
| Fehler behoben | Ursprüngliches Symptom testen: besteht | Code geändert, Behebung angenommen |
| Regressionstest wirkt | Rot-Grün-Zyklus belegt | Test besteht einmal |
| Agent fertig | VCS-Diff zeigt Änderungen | Agent meldet "Erfolg" |
| Anforderungen erfüllt | Checkliste Zeile für Zeile | Tests bestehen |

## Rote Flaggen: STOPP
"Sollte", "wahrscheinlich", "scheint" benutzen. Zufriedenheit vor der Verifikation ausdrücken ("Super!", "Perfekt!", "Fertig!"). Commit, Push oder PR ohne Verifikation. Erfolgsmeldungen von Agenten trauen. Auf Teilverifikation verlassen. "Nur dieses Mal" denken. Müde sein und die Arbeit hinter sich haben wollen. **JEDE Formulierung, die Erfolg andeutet, ohne dass verifiziert wurde.** Ausreden mit Gegenargumenten: `references/patterns.md`.

## Muster
- Tests: Testbefehl ausführen, Ergebnis sehen (34/34), dann "Alle Tests bestehen". Nie "Sollte jetzt bestehen" oder "Sieht korrekt aus".
- Regressionstest (Rot-Grün): schreiben, laufen (besteht), Fix zurücknehmen, laufen (MUSS scheitern), wiederherstellen, laufen (besteht). Nie "Ich habe einen Regressionstest geschrieben" ohne Rot-Grün-Beleg.
- Build: Build ausführen, Exit 0 sehen, dann "Build besteht". Nie "Linter bestanden" (der Linter prüft die Kompilierung nicht).
- Anforderungen: Plan erneut lesen, Checkliste erstellen, jeden Punkt prüfen, Lücken oder Abschluss melden. Nie "Tests bestehen, Phase fertig".
- Agent-Delegation: Agent meldet Erfolg, VCS-Diff prüfen, Änderungen verifizieren, tatsächlichen Stand melden. Nie dem Agentenbericht trauen.

## Wann anwenden
IMMER vor: JEDER Variante von Erfolgs- oder Abschlussaussagen, JEDEM Ausdruck von Zufriedenheit, JEDER positiven Aussage zum Arbeitsstand, Commit, PR-Erstellung, Aufgabenabschluss, dem Wechsel zur nächsten Aufgabe, der Delegation an Agenten.
Die Regel gilt für: exakte Formulierungen, Umschreibungen und Synonyme, Andeutungen von Erfolg, JEDE Mitteilung, die Fertigstellung oder Korrektheit nahelegt.

## Gate-Skript `scripts/verify_gate.py`
Aufruf: `python3 scripts/verify_gate.py [--root DIR] [--ignore MUSTER] <Befehl>`. Evidenz ist an einen Hash des Arbeitsbaums gebunden und verfällt bei jeder Änderung.
- `plan tests build ...`: nötige Prüfarten (tests, lint, build, bugfix, redgreen, requirements, agent). Der Plan wächst nur, `--replace` beginnt neu.
- `begin`: Messpunkt VOR dem Prüfbefehl. Danach Befehl ausführen, dann `evidence tests|lint|build|bugfix <Exit> --cmd <Befehl> [--failures N]`. Wurde zwischen `begin` und `evidence` etwas geändert, lehnt das Gate ab. Tests und Lint brauchen die gezählten Fehlschläge.
- `claim <Art> <Text>`: Arten tests-pass, lint-clean, build-ok, bug-fixed, regression-ok, requirements-met, agent-done, ready. Gibt nur frei mit frischer Evidenz und ohne Vermutungswörter. Jede Freigabe nennt den Umfang (Dateizahl, Wurzel, Ignorier-Muster).
- `redgreen pass|revert-fail|restore-pass <Exit>`: prüft den Rot-Grün-Zyklus. `revert-fail` braucht `--files <Datei> ...`: nur diese Dateien dürfen sich geändert haben. `restore-pass` verlangt den byteidentischen Ausgangsstand.
- `req add <Text>`, `req done <Nr> <Beleg>`: Anforderungen einzeln belegen. `delegate <Text>` (verwirft frühere Agent-Evidenz), `agent-diff <Dateien> --cmd <Diff>`.
- `wording <Text>`, `check` (vor Commit, Push, PR), `status`, `reset`.

## Frontend- und UI-Aufgaben
Vor der Freigabe zusätzlich, beide mit frischer Ausgabe:
1. `design_gate.py check` aus `god-design-system` (`--root` auf den Projektordner). Bestand ohne Konzept: `scan`, und im Bericht sagen, dass das Konzept nicht geprüft wurde.
2. `god-visual-qa` (`visual_check.js`) bei Desktop und Mobil, Screenshots ansehen. Exit 3 ist keine Evidenz: als nicht geprüft berichten.

## Verdrahtung, Fallbacks, Grenzen
- Rot-Grün im Zyklus: `god-tdd`. Fix prüfen: `god-debug`. Mutationsprüfung: `qa-perfectionist`. Prüfbefehl finden: `omniscient-scout`.
- Testbefehl unbekannt: Scout fragen, nicht raten. Befehl nicht ausführbar (Rechte, Netz): das berichten, nie als bestanden werten.
- Python-Aufruf: `--cmd` als EIN String in Anführungszeichen übergeben, z. B. `--cmd "python3 -B -m unittest test_x"`, sonst liest das Gate ein führendes `-m` als eigenes Flag. Tests nie mit `python3 -I` starten (Importpfad).
- Zustandsdatei `.verify-state.json` nicht committen. Defekt: `reset`.
- Grenzen: Das Gate beweist weder, dass ein Befehl lief, noch dass Exit-Code, Zählung oder Dateizahl stimmen (Selbstauskunft). Es bindet Aussagen an einen unveränderten Arbeitsbaum und erzwingt Reihenfolgen. Nicht erfasst: Rechte, Zeitstempel, leere Ordner, die Ordner .git, node_modules, __pycache__, .venv, venv und Cache-Ordner (auf jeder Tiefe), alles außerhalb von `--root` samt Symlink-Zielen dorthin, und alles, was `--ignore` ausblendet. Engeres `--root` oder `--ignore` bei Evidenz und Freigabe gleich wählen. Die Formulierungsprüfung ist eine Wörterliste, keine Paraphrasenerkennung, und prüft nur den Freigabetext. Über 20000 Dateien eingrenzen. Text mit führendem Minus nach `--` übergeben.
