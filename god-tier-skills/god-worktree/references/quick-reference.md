# Kurzreferenz und Ausreden

## Kurzreferenz
| Situation | Aktion |
|---|---|
| Schon in verknüpftem Worktree | Anlegen überspringen (Schritt 0) |
| In einem Submodul | Wie normales Repository behandeln (Wächter in Schritt 0) |
| Natives Worktree-Werkzeug vorhanden | Nutzen (Schritt 1a) |
| Kein natives Werkzeug | Git-Rückfall (Schritt 1b) |
| `.worktrees/` vorhanden | Nutzen (Ignorierung prüfen) |
| `worktrees/` vorhanden | Nutzen (Ignorierung prüfen) |
| Beide vorhanden | `.worktrees/` nutzen |
| Keines vorhanden | Anweisungsdatei prüfen, dann Standard `.worktrees/` |
| Verzeichnis nicht ignoriert | In `.gitignore` eintragen und committen |
| Berechtigungsfehler beim Anlegen | Sandbox-Rückfall, am Ort arbeiten |
| Tests scheitern in der Baseline | Fehlschläge berichten und fragen |
| Keine `package.json`/`Cargo.toml` | Abhängigkeitsinstallation überspringen |

## Häufige Ausreden
| Ausrede | Wirklichkeit |
|---|---|
| "Ich bin offensichtlich nicht in einem Worktree, prüfen unnötig" | Schritt 0 ausführen. Von der Umgebung angelegte Isolation und Submodule täuschen den Augenschein, die Erkennungsbefehle entscheiden. |
| "`git worktree add` geht schneller, als ein natives Werkzeug zu suchen" | Ein natives Werkzeug (z. B. `EnterWorktree`) besitzt Platzierung, Branch-Anlage und Aufräumen. Es zu umgehen ist der Fehler Nr. 1: Es erzeugt Phantomzustand, den die Umgebung weder sieht noch verwalten kann. |
| "Das Worktree-Verzeichnis ist sicher schon ignoriert" | `git check-ignore` ausführen. Ein nicht ignoriertes Worktree-Verzeichnis committet den ganzen Baum ins Repository. |
| "Jeder Verzeichnisname funktioniert" | Ausdrückliche Anweisungen schlagen ein vorhandenes projektlokales Verzeichnis, das wiederum den Standard `.worktrees/` schlägt. |
| "Der Arbeitsbereich ist frisch, Baseline-Tests können warten" | Eine unsaubere Baseline macht jeden späteren Fehlschlag mehrdeutig. Die Tests jetzt ausführen; Weitermachen trotz Fehlschlägen ist die Entscheidung von Sir. |
