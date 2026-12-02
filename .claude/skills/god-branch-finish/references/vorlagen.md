# Vorlagen: Dialogtexte, Bereinigung, Ausreden

Quelle: finishing-a-development-branch (obra/superpowers, MIT), ins Deutsche übertragen. Die Texte stehen so im Gate (`menu`, `cleanup`), das sie ausgibt.

## Tests fehlgeschlagen (Schritt 1)
```
Tests schlagen fehl (<N> Fehlschläge). Vor dem Abschluss beheben:

[Fehlschläge zeigen]
```

## Menü (Schritt 4)
Normales Repo und benannter Branch im Worktree, genau diese 3 Optionen:
```
Umsetzung abgeschlossen. Was soll geschehen?

1. Lokal in <Basis-Branch> zusammenführen
2. Pushen und Pull Request erstellen
3. Branch unverändert lassen (ich kümmere mich später)

Welche Option?
```
Detached HEAD, genau diese 2 Optionen:
```
Umsetzung abgeschlossen. Detached HEAD (extern verwalteter Arbeitsbereich).

1. Als neuen Branch pushen und Pull Request erstellen
2. Unverändert lassen (ich kümmere mich später)

Welche Option?
```

## Verwerfen bestätigen
```
Dies löscht unwiderruflich:
- Branch <Name>
- Alle Commits: <Commit-Liste>
- Worktree unter <Pfad>

Zum Bestätigen 'discard' tippen.
```

## Entfernung verweigert
```
Entfernung des Worktrees verweigert, diese Dateien wurden nie committet:

<Dateiliste>

1. In <Branch> committen, dann bereinigen
2. In <Hauptverzeichnis> verschieben
3. Löschen (unwiederbringlich)

Welche?
```

## Bereinigungsmatrix (Gate-Regeln)
| Umgebung | `--worktree` | `--branch-delete` Merge | `--branch-delete` Verwerfen |
|---|---|---|---|
| Normales Repo | `none` | `d` | `D` |
| Worktree unter `<Hauptverzeichnis>/.worktrees/<Name>` oder `worktrees/<Name>` | `removed` (oder `refused`) | `d` | `D` |
| Anderer Worktree (Host, auch `.claude/worktrees/`) | `left` | `none` | `none` |
| Detached HEAD | nur Option 2 oder 3: kein Merge, kein Verwerfen, nie Bereinigung | | |
Bei `refused` ist `--branch-delete none`, bis die Entfernung gelungen ist.

## Häufige Ausreden
| Ausrede | Wirklichkeit |
|---|---|
| "Die Tests liefen vorhin schon grün" | Suite auf dem Baum laufen lassen, der integriert wird. Ein grüner Lauf beweist nur den Baum, auf dem er lief. |
| "Sir will das offensichtlich mergen" | Die Integration entscheidet Sir. Menü zeigen und warten. |
| "Sir wirkt fertig mit dem Feature, ich biete Verwerfen an" | Das Menü ist vollständig wie geschrieben. Verwerfen nur, wenn Sir es ausdrücklich verlangt. |
| "'Ja, weg damit' gilt als Bestätigung" | Nur das getippte Wort `discard` erlaubt das Löschen. |
| "Der PR steht, der Worktree ist jetzt Ballast" | Review-Rückmeldung wird in diesem Worktree bearbeitet. Er bleibt, bis die Arbeit gelandet ist. |
| "Dieser andere Worktree wirkt veraltet, den räume ich auch auf" | Nur Worktrees unter `.worktrees/` oder `worktrees/` bereinigen. Alles andere gehört dem Host. |
| "Entfernung verweigert, `--force` schließt nur die Bereinigung ab" | Die Verweigerung heißt: Dateien existieren nur in diesem Worktree. `--force` zerstört sie endgültig. Sir zeigen und fragen. |
| "Das rote Merge-Ergebnis ist wohl flaky" | Ein rotes Merge-Ergebnis stoppt alles. Branch und Worktree bleiben, während untersucht wird. |
| "Die Basis ist offensichtlich main" | Abzweigpunkt bestätigen oder fragen. Falsche Basis ist teuer rückgängig zu machen. |
| "Der Push wurde abgelehnt, ein Force-Push richtet das" | Abgelehnt heißt: der Remote hat sich bewegt. Untersuchen, Force-Push nur auf ausdrücklichen Wunsch von Sir. |
