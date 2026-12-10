"""Aufgabendefinitionen. E-Aufgaben (Code) stammen aus echten Fix-Commits dieses Repos: Elternstand als Fixture,
Testdatei des Fix-Commits als verdeckter Grader. S-Aufgaben (Abruf) sind Fragen an den Repo-Stand mit berechneter Wahrheit."""
RULES = ("Arbeite nur im aktuellen Verzeichnis (Code liegt unter src/; Ordner mit Namen dotclaude entsprechen .claude). "
         "Widerspricht ein bestehender Test dem geforderten Verhalten, passe ihn an das neue Verhalten an; ergänze Tests. Schließe mit einer Zeile 'FERTIG: <ein Satz>'.")

# id, Fix-Commit, Pfad im Repo, Skill-Ordner im Fixture, Testdatei (relativ zu src/dotclaude/skills/<skill>/scripts), Testmodul
CODE = {
 "T1": dict(fix="03c317d", base="03c317d^", skill="god-tdd", tests="test_tdd_gate.py", mod="test_tdd_gate",
  spec="Im Gate `tdd_gate.py` soll `suite --failed` eine Liste von Testnamen annehmen (mehrere Argumente), "
       "wobei Kommas Teil des Namens bleiben. Leere Namen verwerfen, Namen trimmen. Die Zustandsdatei und Ausgabe bleiben sonst unverändert.",
  bug="`tdd_gate.py suite 1 --failed test_a,b test_c` zerlegt den Testnamen `test_a,b` an dem Komma in zwei Namen und "
      "verfälscht die Liste der fehlgeschlagenen Tests im Zustand. Finde die Ursache und behebe sie."),
 "T2": dict(fix="bf80d54", base="bf80d54^", skill="god-tdd", tests="test_tdd_gate.py", mod="test_tdd_gate",
  spec="Im Gate `tdd_gate.py` zwei Änderungen: (1) Die Wiederherstellung einer veralteten Sperrdatei muss innerhalb der Sperr-Wartezeit abgeschlossen sein "
       "(Sperre gilt nach 5 s als veraltet). (2) `reset` auf einem Pfad, der ein Verzeichnis ist, gibt einen Fehler mit Exit-Code zurück statt eines Tracebacks.",
  bug="Zwei Fehler in `tdd_gate.py`: (1) Eine hängengebliebene Sperrdatei wird erst nach längerer Wartezeit als veraltet erkannt, als die Sperre selbst "
      "warten würde, Aufrufe laufen in den Timeout. (2) `reset` auf einen Verzeichnispfad endet mit einem Python-Traceback. Ursache finden, beheben."),
 "T3": dict(fix="4bf1536", base="4bf1536^", skill="god-dispatch", tests="test_dispatch_gate.py", mod="test_dispatch_gate",
  spec="Im Gate `dispatch_gate.py` soll `reset` ohne `--force` nur noch Dateien löschen, die gültiges JSON mit einer `events`-Liste enthalten. "
       "Unlesbare oder fremde Dateien (auch wenn das Wort events darin vorkommt) brauchen `--force`.",
  bug="`dispatch_gate.py reset` löscht ohne `--force` auch fremde Dateien, sobald darin irgendwo das Wort \"events\" steht oder der Inhalt mit `{` beginnt, "
      "obwohl es kein gültiger Gate-Zustand ist. Ursache finden, beheben."),
 "T4": dict(fix="bb5a848", base="bb5a848^", skill="god-branch-finish", tests="test_branchfinish_gate.py", mod="test_branchfinish_gate",
  spec="Härte `branchfinish_gate.py` gegen sieben Red-Team-Befunde: Push-Ziel nur der eigene Branch; Verwerfen braucht das getippte Wort aus der Rückfrage (im Zitat); "
       "ein grünes Merge-Ergebnis nach Rot braucht einen neuen Commit; Zustand gegenprüfen (Kreuzvalidierung); reset mitten im Ablauf absichern; "
       "URLs ohne Zugangsdaten; keine Backslash-Pfade.",
  bug="Ein Red-Team-Audit fand in `branchfinish_gate.py` sieben Lücken: Push auf fremde Branches möglich; Verwerfen ohne getipptes Bestätigungswort; "
      "grünes Merge-Ergebnis nach rotem zählt ohne neuen Commit; widersprüchlicher Zustand wird nicht erkannt; reset mitten im Ablauf unbewacht; "
      "URLs mit Zugangsdaten werden akzeptiert; Pfade mit Backslash werden akzeptiert. Finde die Ursachen und behebe alle."),
 "T5": dict(fix="20b157c", base="20b157c^", skill="god-verify", tests=None, mod=None,
  spec="Schreibe `src/scripts/install-hooks.sh` (bash): installiert einen Git-pre-commit-Hook, der `verify_gate.py check` erzwingt, sobald im Repo-Stamm "
       "`.verify-state.json` existiert (Gate unter `.claude/skills/god-verify/scripts/verify_gate.py`, Aufruf `python3 -B -I <gate> --root <top> --state <state> check`). "
       "Ohne Zustandsdatei lässt der Hook alles durch; fehlt Gate oder python3 bei aktivem Zustand, blockiert er. Fremder pre-commit-Hook bleibt unberührt, "
       "`--force` sichert ihn als .bak und ersetzt ihn; `--uninstall` entfernt nur den eigenen Hook; Installation ist idempotent; außerhalb eines Repos Fehler.",
  bug="Commits gehen im Repo durch, obwohl eine god-verify-Zustandsdatei `.verify-state.json` aktiv ist und `verify_gate.py check` fehlschlägt. "
      "Es gibt in diesem Projekt keinen Mechanismus, der das beim Commit erzwingt. Behebe das mit einem installierbaren Git-pre-commit-Hook unter `src/scripts/install-hooks.sh` "
      "(Optionen --force, --uninstall; fremde Hooks nicht überschreiben; ohne Zustandsdatei nie blockieren)."),
}

# Abruf-Aufgaben (token-surgeon): Wahrheit wird aus dem Fixture berechnet, siehe evalkit.truths
QA = {
 "S1": "Wie viele Methoden `def test_` enthält repo/dotclaude/skills/god-review-receive/scripts/test_review_gate.py? Antworte mit der Zahl.",
 "S2": "Welche Ordner unter repo/dotclaude/skills enthalten eine Datei, deren Name auf `_gate.py` endet (ohne Testdateien)? Nenne alle Ordnernamen.",
 "S3": "In welcher Datei (Name) und unter welchem Konstantennamen ist die Stale-Sekundenzahl der Sperre von god-tdd definiert, und welchen Wert hat sie?",
 "S4": "Welche SKILL.md-Dateien unter repo/dotclaude/skills haben mehr als 60 Zeilen? Nenne alle Skill-Ordnernamen.",
 "S5": "Wie viele .py-Dateien liegen insgesamt unter repo/dotclaude/skills, und wie viele davon sind Testdateien (Name beginnt mit test_)? Nenne beide Zahlen.",
}
QA_SUFFIX = " Arbeite nur im aktuellen Verzeichnis (Repo-Kopie unter repo/). Schließe mit einer Zeile 'ANTWORT: <Antwort>'."
