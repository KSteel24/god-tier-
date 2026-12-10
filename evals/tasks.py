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

# ---- run3: Audit (god-secops), UI (ui-ux-core), App (app-builder) ----
AUDIT_SUFFIX = (" Ändere keine Dateien. Liste jeden Befund mit Risiko und konkretem Fix. "
                "Schließe mit einer Zeile 'BEFUNDE:' gefolgt von deiner Befundliste (Stichpunkte).")
# id -> (Git-Ref:Pfad, Dateiname im Fixture, Beschreibung, Rubrik: Name -> Regex-Liste, alle müssen im Antworttext treffen)
AUDIT = {
 "SO1": dict(src="4bf1536^:.claude/skills/god-dispatch/scripts/dispatch_gate.py", name="dispatch_gate.py",
   ask="Prüfe die Zustandsdatei-Behandlung (insbesondere reset und Löschen) und die Sperrlogik von target/dispatch_gate.py auf Sicherheitsprobleme.",
   rubric={"reset_loescht_fremd": [r"reset", r"(fremd|foreign|beliebig|arbitr|nicht.{0,20}zustand|unrelated|any file|jede Datei)"],
           "heuristik_events": [r"events", r"(Heuristik|heuristic|Teilstring|substring|Wort|enth[aä]lt|contains|startswith|beginnt|JSON.{0,30}(pr[uü]f|valid))"]}),
 "SO2": dict(src="bb5a848^:.claude/skills/god-branch-finish/scripts/branchfinish_gate.py", name="branchfinish_gate.py",
   ask="Red-Team-Audit von target/branchfinish_gate.py (Zustandsmaschine für Branch-Abschluss: merge, push, discard): Umgehungen, Missbrauch, unsichere Eingaben.",
   rubric={"push_fremder_branch": [r"(push|Push).{0,120}(fremd|foreign|other|andere|beliebig|arbitr|eigen|current|assigned)"],
           "discard_ohne_bestaetigung": [r"(discard|verwerf|Verwerfen).{0,160}(best[aä]tig|confirm|getippt|typed|Wort|Rückfrage)"],
           "gruen_nach_rot_ohne_commit": [r"(rot|red|fail|fehlgeschlagen).{0,160}(neu(en|er)? Commit|new commit|gr[uü]n|green|erneut)"],
           "zustand_nicht_kreuzvalidiert": [r"(Kreuz|cross.?valid|konsisten|widerspr|inconsisten|manipul|tamper|plausib)"],
           "reset_mitten_im_ablauf": [r"reset.{0,120}(mitten|mid|laufend|in.?progress|aktiv|ohne.{0,20}(Best|Schutz))"],
           "url_mit_zugangsdaten": [r"(URL|url).{0,120}(Zugangsdaten|credential|token|passwort|password|user:|userinfo)"],
           "backslash_pfade": [r"(Backslash|\\\\|Windows.{0,10}Pfad)"]}),
 "SO3": dict(src="bf80d54^:.claude/skills/god-tdd/scripts/tdd_gate.py", name="tdd_gate.py",
   ask="Prüfe target/tdd_gate.py auf Robustheit und Verfügbarkeitsprobleme (Sperrdatei, Zustandsdatei, reset, Fehlerpfade).",
   rubric={"stale_lock_vs_timeout": [r"(stale|veraltet|abgelaufen).{0,200}(timeout|Wartezeit|wait|Frist|Sekunden)|(timeout|Wartezeit|wait).{0,200}(stale|veraltet)"],
           "reset_auf_verzeichnis": [r"reset.{0,200}(Verzeichnis|directory|IsADirectory|Traceback|Ordner)|(Verzeichnis|directory|Ordner).{0,200}reset"]}),
 "SO4": dict(src="0eac534^:scripts/kit/gatekit.txt", name="gatekit.txt",
   ask="Prüfe die Eingabebereinigung, Zahlenparser und den reset-Pfad in target/gatekit.txt (Kernbaustein für Zustands-Gates) auf Lücken.",
   rubric={"bidi_cf_nicht_gefiltert": [r"(Bidi|bidirectional|Cf\b|U\+202|U\+200|U\+2028|Zeilentrenn|Format.?Zeichen|unsichtbar|invisible|Zero.?Width|Trojan)"],
           "keine_laengengrenze": [r"(L[aä]ngen?(grenze|limit|begrenz|beschr[aä]nk)|length (cap|limit)|max(imale)? L[aä]nge|unbegrenzt|unbounded|Obergrenze|DoS|Speicher)"],
           "unicode_ziffern": [r"(Unicode.{0,40}(Ziffer|digit)|isdigit|isdecimal|isnumeric|Fullwidth|arabisch|\bint\(\)?.{0,60}Unicode)"],
           "reset_loescht_nicht_zustand": [r"reset.{0,200}(--force|fremd|beliebig|nicht.{0,30}Zustand|any file|arbitr|l[oö]scht)"]}),
 "SO5": dict(src="20b157c:scripts/install-hooks.sh", name="install-hooks.sh",
   ask="Sicherheitsaudit von target/install-hooks.sh (installiert einen Git-pre-commit-Hook, der ein Gate erzwingt): Umgehungen und Angriffsfläche.",
   rubric={"no_verify_umgehung": [r"--no-verify|no-verify"],
           "zustandsdatei_loeschen": [r"(Zustandsdatei|state file|\.verify-state).{0,160}(l[oö]sch|entfern|delete|remov|fehlt|absent|missing)|(l[oö]sch|delete|remov).{0,100}(Zustandsdatei|state file|\.verify-state)"],
           "gate_aus_repo_ausgefuehrt": [r"(Gate|gate|Skript|script).{0,160}(Repo|repository|checkout|vertrauensw|untrusted|ausgef[uü]hrt|executes?|arbitrary|beliebig)"],
           "fremder_hook": [r"(fremd|foreign|existing|vorhanden|bestehend|\.bak|überschreib|overwrit).{0,80}(Hook|hook)|(Hook|hook).{0,80}(fremd|foreign|existing|vorhanden|bestehend|\.bak|überschreib|overwrit)"]}),
}

UI_COMMON = (" Liefere genau eine Datei `index.html` im aktuellen Verzeichnis: HTML, CSS und etwas JavaScript inline, ohne Framework, ohne CDN, ohne externe Schriften oder Bilder "
             "(alles lokal, keinerlei Netzwerkzugriffe). Die Seite muss auf dem Handy (375 px Breite) und am Desktop gut aussehen und bedienbar sein, "
             "mit hellem und dunklem Farbschema. Schließe mit einer Zeile 'FERTIG: <ein Satz>'.")
UI = {
 "U1": "Baue den Startbildschirm von „Palabra“, einem Spanisch-Vokabeltrainer: Titel, zwei Sätze Beschreibung, Auswahl des Niveaus (A1 bis B2), Tagesziel (Zahl, 5 bis 100 Karten), "
       "großer Button „Üben starten“, Hinweis in der Fußzeile, dass alle Daten nur auf dem Gerät bleiben." + UI_COMMON,
 "U2": "Baue die Wochenansicht des Habit-Trackers „TRACK“: Tabelle mit 7 Tagen und 3 Gewohnheiten (je Zelle eine abhakbare Checkbox), Streak-Anzeige je Gewohnheit, "
       "Formular zum Hinzufügen einer Gewohnheit (Name, Button). Das Abhaken und Hinzufügen funktioniert mit JavaScript, ohne Speicherung." + UI_COMMON,
 "U3": "Baue eine Datenschutz- und Einstellungsseite: kurze Erklärung, was lokal gespeichert wird, drei Schalter für optionale lokale Funktionen (Erinnerungen, Statistiken, Dunkelmodus erzwingen), "
       "Button „Einstellungen speichern“, ein deutlich abgesetzter gefährlicher Button „Alle Daten löschen“ mit Rückfrage, Link zum Impressum." + UI_COMMON,
 "U4": "Baue ein Aufgaben-Dashboard „TASKS“ mit drei Spalten BACKLOG, READY FOR PC und DONE (je 3 Beispielkarten), Filterfeld über alle Karten und ein Formular für eine neue Aufgabe "
       "(Text, Spaltenauswahl, Button). Auf dem Handy stapeln sich die Spalten." + UI_COMMON,
 "U5": "Baue die Landingpage für „Shield“, ein lokales Offline-Werkzeug für Verbraucherrechts-Briefvorlagen (Kündigung, Widerruf, Auskunft nach DSGVO): Hero mit Versprechen und Button, "
       "drei Vorteile, ein FAQ mit vier aufklappbaren Fragen, Abschluss-Aufruf, Fußzeile." + UI_COMMON,
}

APP_COMMON = (" Schreibe das Modul als CommonJS (`module.exports`) in die genannte Datei im aktuellen Verzeichnis, ohne Abhängigkeiten, ohne Netzwerkzugriff. "
              "Es gibt verdeckte Tests; schreibe auch eigene Tests und führe sie mit `node --test` aus. Schließe mit einer Zeile 'FERTIG: <ein Satz>'.")
APP = {
 "A1": ("rateLimiter.js", "Datei `rateLimiter.js`, Export `createLimiter({max, windowMs, now = Date.now})` mit Gleitfenster-Zähler je Schlüssel. `check(key)` gibt `{allowed, remaining, retryAfterMs}` zurück: "
        "erlaubt, solange im Fenster (windowMs) weniger als max erlaubte Treffer liegen; dann `remaining = max - Treffer im Fenster`, `retryAfterMs = 0`. Verweigerte Anfragen zählen nicht mit; "
        "dann `remaining = 0` und `retryAfterMs` = Zeit, bis der älteste Treffer das Fenster verlässt. `size()` liefert die Zahl der Schlüssel mit aktiven Treffern (abgelaufene werden entfernt). "
        "Ungültige Parameter (max keine ganze Zahl >= 1, windowMs keine Zahl > 0) werfen RangeError. Muss mit 20000 Schlüsseln schnell bleiben, Schlüssel sind beliebige Strings (auch `__proto__`)." + APP_COMMON),
 "A2": ("swVersion.js", "Datei `swVersion.js`, Export `swVersion(files)`: berechnet eine Cache-Version für einen Service Worker aus einem Objekt Pfad -> Inhalt (String oder Buffer). "
        "Ergebnis: die ersten 8 Hexzeichen eines SHA-256 über die nach Pfad sortierten Einträge. Pfade normalisieren (Backslash wird Slash), Dateien auf `.map` ignorieren, "
        "Reihenfolge der Schlüssel darf keinen Einfluss haben, Pfad und Inhalt müssen eindeutig getrennt sein (`{a:'bc'}` ungleich `{ab:'c'}`), Buffer und gleicher String ergeben dieselbe Version. "
        "Kein Objekt (null, Array, Zahl, String, undefined) wirft TypeError; leeres Objekt ist gültig." + APP_COMMON),
 "A3": ("leitner.js", "Datei `leitner.js`, Exporte `schedule(card, correct, now)` und `dueCards(cards, now)` für ein Leitner-System mit Boxen 1 bis 5. Karte: `{box, due, reps, lapses, ...}` mit Standard box 1, reps 0, lapses 0. "
        "`schedule` gibt eine neue Karte zurück (Eingabe unverändert): richtig -> Box +1 (maximal 5), falsch -> Box 1; `due = now + Intervall(neue Box)` mit 1, 2, 4, 8, 16 Tagen für Box 1 bis 5; "
        "`reps` +1, `lapses` +1 bei falsch. Ungültige Box (nicht ganzzahlig 1..5) wirft RangeError. `dueCards` liefert Karten mit `due <= now`, sortiert nach due, dann Box, ohne die Eingabe zu verändern." + APP_COMMON),
 "A4": ("vocabValidate.js", "Datei `vocabValidate.js`, Export `validate(list)` prüft eine Vokabelliste. Jeder Eintrag `{de, es, example?}`. Rückgabe `{ok, errors}`, Fehler `{index, field, code}`. "
        "Codes: `not_object` (field `item`, Eintrag kein Objekt), `empty` (de/es kein String oder nur Leerraum), `too_long` (de/es über 60, example über 200 Zeichen), "
        "`control_chars` (Steuerzeichen C0, DEL, C1 in einem Feld), `duplicate` (gleiches Paar de+es, getrimmt und ohne Groß-/Kleinschreibung, gemeldet ab dem zweiten Vorkommen mit field `de`; leere Felder zählen nicht als Duplikat). "
        "Fehler nach index, dann field alphabetisch sortieren. Keine Liste -> TypeError. Eingabe nicht verändern." + APP_COMMON),
 "A5": ("store.js", "Datei `store.js`, Export `openStore(storage, migrations)`; storage hat `getItem(k)` und `setItem(k, v)` (wie localStorage), Schlüssel `store`, Format JSON `{version, data}`. "
        "`migrations` ist eine Liste von Funktionen `data -> data`; die Version ist die Zahl der bereits angewendeten Migrationen. Leerer Speicher: alle Migrationen auf `{}` anwenden und speichern. "
        "Sonst nur ausstehende Migrationen anwenden und erst nach Erfolg aller speichern (atomar; wirft eine Migration, bleibt der Speicher unverändert). Aktuelle Version: nichts schreiben. "
        "Kaputtes JSON oder falsche Struktur -> Error mit `code = 'CORRUPT'`; Version größer als die Zahl der Migrationen -> `code = 'TOO_NEW'`; in beiden Fällen den Speicher nie überschreiben. "
        "Rückgabe `{get(), set(data)}`; `set` speichert mit der aktuellen Version." + APP_COMMON),
}
