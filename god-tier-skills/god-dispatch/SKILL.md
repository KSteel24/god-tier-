---
name: god-dispatch
description: Zwei oder mehr unabhängige Aufgaben ohne geteilten Zustand und ohne Reihenfolgeabhängigkeit parallel an Subagenten verteilen, mit isoliertem Kontext je Agent und Prüfung beim Zusammenführen. Nutzen bei mehreren unabhängigen Testfehlschlägen oder Teilsystemen, "parallel bearbeiten", Subagenten. Kompilierte Fassung von dispatching-parallel-agents.
---

# God-Dispatch

Quelle: obra/superpowers (MIT), kompiliert, siehe NOTICE.md. Vollständigkeitsliste: `references/parity.md`. Prompt-Muster, häufige Fehler und das Beispiel aus der Praxis im Volltext: `references/prompt-muster.md`. `gate` bedeutet `python3 scripts/dispatch_gate.py`.

## Kern
Aufgaben an spezialisierte Agenten mit isoliertem Kontext delegieren. Anweisungen und Kontext genau zuschneiden, damit sie fokussiert bleiben und Erfolg haben. Sie erben nie Sitzungskontext oder Verlauf: man baut genau das, was sie brauchen. Das schont zugleich den eigenen Kontext für die Koordination.
Mehrere unverwandte Fehlschläge (andere Testdateien, andere Teilsysteme, andere Bugs) nacheinander zu untersuchen verschwendet Zeit. Jede Untersuchung ist unabhängig und kann parallel laufen.
**Grundsatz:** Ein Agent je unabhängiger Problemdomäne. Gleichzeitig arbeiten lassen.

## Wann nutzen
Entscheidungsbaum: Mehrere Fehlschläge? Unabhängig? Nein, verwandt: ein einzelner Agent untersucht alles. Ja: können sie parallel arbeiten? Ja: paralleler Dispatch. Nein, geteilter Zustand: sequentielle Agenten.
**Nutzen bei:** 3+ Testdateien scheitern mit verschiedenen Ursachen; mehrere Teilsysteme unabhängig defekt; jedes Problem ist ohne Kontext der anderen verständlich; kein geteilter Zustand zwischen den Untersuchungen.
**Nicht nutzen bei:** verwandten Fehlschlägen (ein Fix könnte andere beheben), Bedarf am Gesamtzustand des Systems, Agents würden sich stören (gleiche Dateien, gleiche Ressourcen), explorativer Fehlersuche (man weiß noch nicht, was defekt ist).
`gate assess --tasks N --independent yes|no --shared-state yes|no --exploratory yes|no --full-context yes|no` liefert den Modus: parallel, sequential oder single.

## Das Vorgehen
### 1. Unabhängige Domänen finden
Fehlschläge nach dem gruppieren, was defekt ist (Beispiel: Datei A prüft Tool-Freigabe, Datei B Batch-Abschluss, Datei C Abbruch). Jede Domäne ist unabhängig: die Tool-Freigabe zu reparieren berührt die Abbruch-Tests nicht.
### 2. Fokussierte Agentenaufgaben bauen
Jeder Agent bekommt: **konkreten Umfang** (eine Testdatei oder ein Teilsystem), **klares Ziel** (diese Tests bestehen), **Grenzen** (anderen Code nicht ändern), **erwartete Ausgabe** (Zusammenfassung von Befund und Fix).
`gate domain <Name> --scope <..> --goal <..> --constraints <..> --output <..>` je Domäne. Gleicher Umfang oder Name zweimal wird abgelehnt.
### 3. Parallel beauftragen
Alle Subagent-Aufrufe in derselben Antwort absetzen, dann laufen sie parallel. Mehrere Aufrufe in einer Antwort = parallele Ausführung. Einer je Antwort = sequentiell.
`gate dispatch --one-response yes` (parallel), `no` (sequentiell, bei geteiltem Zustand).
### 4. Prüfen und zusammenführen
Wenn Agents zurückkommen: jede Zusammenfassung lesen (`gate returned <Name> --summary <..>`), prüfen, dass die Fixes nicht kollidieren, die ganze Suite laufen lassen, alle Änderungen integrieren.
`gate integrate --conflicts yes|no --exit <Code> --tests N --failures F --spot-check yes|no`, danach `gate report --summary <..>`.

## Aufbau guter Agent-Prompts
1. **Fokussiert:** eine klare Problemdomäne. 2. **Selbstständig:** aller Kontext, den man zum Verstehen braucht. 3. **Konkret bei der Ausgabe:** was soll der Agent zurückgeben?
Muster mit vollem Beispielprompt: `references/prompt-muster.md`. Kurz: nicht "Alle Tests reparieren" (Agent verirrt sich), sondern eine Datei; Fehlermeldungen und Testnamen einfügen; Grenzen setzen ("Produktionscode NICHT ändern"); Ausgabe festlegen ("Ursache und Änderungen zurückgeben").

## Verifikation
Nach der Rückkehr der Agents: 1. **Jede Zusammenfassung prüfen**, verstehen, was sich änderte. 2. **Auf Konflikte prüfen**: gleichen Code bearbeitet? 3. **Ganze Suite laufen lassen**: alle Fixes zusammen. 4. **Stichprobe**: Agents machen systematische Fehler.

## Gate-Skript, Verdrahtung, Fallbacks
- `gate` startet keine Agents und führt keine Tests aus. Es verlangt die Angaben und erzwingt Regeln: Bewertung vor Domänen, mindestens 2 vollständig beschriebene Domänen (Überschneidung nur als Textvergleich der Umfänge erkannt, Heuristik), parallel nur in einer Antwort, sequentiell nie gleichzeitig, single genau eine Domäne, Ergebnisse aller Agents vor der Integration, Integration sauber (keine Konflikte, Suite grün, Stichprobe) vor dem Bericht. Jeder Abschlusspfad hat eigene Regeln: parallel, sequentiell, single, rote oder konfliktbehaftete Integration (nur nach Reparatur und erneutem `integrate`), Abbruch (`gate abort --reason <..>`, nie ein Bericht). Nach Abschluss lehnt es alles ab außer `check`, `status`, `reset`.
- Exit 126, 127 und negative Codes zählen nie als Testlauf, null Tests sind kein Beleg. `check` zeigt offene Punkte, `status` den Stand, `reset` verwirft.
- Zustandsdatei `.dispatch-state.json` nicht committen; `reset` löscht fremde Dateien nur mit `--force`. Tests: `python3 -B -I scripts/test_dispatch_gate.py`.
- Grenzen: Das Gate beweist weder, dass Agents liefen, noch dass Zusammenfassungen stimmen oder Zählungen echt sind (Selbstauskunft).
- Danach: Fehlersuche je Agent mit `god-debug`, vor jeder Fertigmeldung `god-verify`.
- Keine Subagenten verfügbar: die Domänen nacheinander selbst abarbeiten, Sir das melden.
