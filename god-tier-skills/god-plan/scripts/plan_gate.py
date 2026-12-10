#!/usr/bin/env python3
"""Plan-Gate: prueft einen Umsetzungsplan (Markdown) auf Vollstaendigkeit und Atomaritaet.
Kopf, Aufgabenstruktur, exakte Dateipfade, Schnittstellen, Schrittgranularitaet mit TDD-Reihenfolge,
Platzhalter, Namenskonsistenz, Spec-Abdeckung und Verhaeltnis zur Spec. Nur lesend, kein Netz, fuehrt nichts aus."""
import argparse, difflib, re, sys, unicodedata
from pathlib import Path

MAX_BYTES = 2_000_000
MAX_TASKS_WARN = 25
CODE_SHARE_MAX = 0.5
MAX_REPORT = 200
SUGGEST_LIMIT = 1500
SUGGEST_BUDGET = 100

RE_TITLE = re.compile(r"^#\s+.*(Umsetzungsplan|Implementation Plan)\s*$")
RE_NOTE = re.compile(r"^>\s*\*\*(?:Für ausführende Agenten|For agentic workers):\*\*(.*)$")
FIELDS = {"Ziel": r"(?:Ziel|Goal)", "Architektur": r"(?:Architektur|Architecture)", "Technik": r"(?:Technik|Tech Stack)",
          "Spezifikation": r"(?:Spezifikation|Spec)"}
RE_SEC_CONSTRAINTS = re.compile(r"^##\s+(?:Globale Vorgaben|Global Constraints)\s*$")
RE_SEC_FOCUS = re.compile(r"^##\s+(?:Prüffokus|Review Focus)\s*$")
RE_TASK = re.compile(r"^###\s+(?:Aufgabe|Task)\s+(\d+):\s*(.*)$")
RE_STEP = re.compile(r"^- \[ \] \*\*(?:Schritt|Step) (\d+): (.+?)\*\*\s*$")
RE_FILES = re.compile(r"^\*\*(?:Dateien|Files):\*\*\s*$")
RE_IFACE = re.compile(r"^\*\*(?:Schnittstellen|Interfaces):\*\*\s*$")
RE_FILE_ENTRY = re.compile(r"^- (Neu|Create|Ändern|Modify|Test):\s*(.*)$")
RE_CONSUMES = re.compile(r"^- (?:Nutzt|Consumes):\s*(.*)$")
RE_PRODUCES = re.compile(r"^- (?:Liefert|Produces):\s*(.*)$")
RE_RUN = re.compile(r"^(?:Ausführen|Run):\s*(.*)$")
RE_EXPECT = re.compile(r"^(?:Erwartet|Expected):\s*(.*)$")
RE_FAIL = re.compile(r"FAIL|scheiter|fehlschl|schlägt fehl|\bfails?\b|\bfailed\b|\w*(?:Error|Exception)\b|\bFehler\b|"
                     r"nicht definiert|not defined|undefined|\brot\b|\bred\b", re.I)
RE_NEG_FAIL = re.compile(r"\bkein(?:e|en)?\s+(?:Fehler|Error|Exception)|\bno\s+errors?\b|\bohne\s+Fehler|"
                         r"\b0\s+(?:failed|failures?|errors?|Fehler|Fehlschl\w*)\b", re.I)
RE_PASS = re.compile(r"PASS|best(?:eh|and)|grün|erfolg|\bgreen\b|succe|\bOK\b|laufen durch|durchlauf|alle Tests|"
                     r"\b0\s+(?:failed|failures?|errors?|Fehler|Fehlschl\w*)\b", re.I)
RE_RUN_TITLE = re.compile(r"\bausführ(?:en|e|t)\b|\brun\b|\bexecute\b", re.I)
RE_IMPL_TITLE = re.compile(r"implementier|implement", re.I)
RE_MULTI = re.compile(r"(?<!-)\s+und\b|(?<!-)\s+and\b|,\s*dann\b|\bthen\b", re.I)
RE_LIST_ITEM = re.compile(r"^\s*(?:[-*]|\d+[.)])\s+")
RE_NONE_ONLY = re.compile(r"^\s*(?:[-*]\s+|\d+[.)]\s+)?(?:keine|none)\W*$", re.I)
RE_NONE_START = re.compile(r"^\s*(?:[-*]\s+|\d+[.)]\s+)?(?:keine|none)\b", re.I)
RE_TASK_REF = re.compile(r"(?:Aufgabe|Task)\s+(\d+)")
RE_EXEMPT = re.compile(r"\s*\([^)]*\b(?:bestehend|existing|extern|external|stdlib|Bibliothek|library)\b[^)]*\)", re.I)
RE_PATH_PLACEHOLDER = re.compile(r"(?:^|/)(?:pfad/(?:zur|zum|datei|bestehend)|exakter/pfad|exact/path|path/to)(?:/|$|\.)", re.I)
PLACEHOLDERS = [re.compile(p, re.I) for p in (
    r"(?<![\w-])(?:TBD|T\.B\.D\.?|TODO|FIXME)(?![\w-])", r"implement(?:ed)? later", r"later implementation",
    r"später (?:ergänzen|implementieren|nachziehen)", r"wird später (?:ergänzt|hinzugefügt)",
    r"handle edge[- ]cases", r"Randfälle (?:bitte )?behandeln", r"add appropriate (?:validation|error handling)",
    r"(?:angemessene|geeignete|passende) (?:Validierung|Fehlerbehandlung)", r"write tests for the above",
    r"Tests für das Obige", r"similar to task \d+", r"ähnlich wie Aufgabe \d+", r"analog zu Aufgabe \d+",
    r"noch festzulegen", r"noch offen", r"Details werden (?:noch )?ergänzt", r"will be added later")]
RE_TEMPLATE_PH = re.compile(
    r"\[(?:Funktionsname|Feature Name|Component Name|Komponente|Komponentenname|Technologien|Bibliotheken|"
    r"Ein Satz[^\]]*|One sentence[^\]]*|2-3[^\]]*|Zentrale[^\]]*|Key tech[^\]]*|Pfad zum[^\]]*|path to[^\]]*|"
    r"Projektweite[^\]]*|Eingabe oder[^\]]*)\](?!\()")
RE_ELLIPSIS = re.compile(r"^\s*(?:#|//|--|;|/\*)?\s*(?:\.\.\.|…)\s*(?:\*/)?\s*(?:\(.*\))?\s*$")
RE_FENCE = re.compile(r"^\s*(`{3,})(.*)$")
RE_CALL = re.compile(r"\b([A-Za-z_][A-Za-z0-9_]*)\s*\(")
RE_DEF = re.compile(r"\b(?:def|function|func|fn|class|interface|struct)\s+([A-Za-z_][A-Za-z0-9_]*)")
RE_TYPE = re.compile(r"\b([A-Z][A-Za-z0-9_]+)\b")
RE_SPEC_ID = re.compile(r"\b(?:REQ|ANF|NFR|FR|AC|US|R)-?\d+\b")

TEMPLATE = '''# [Funktionsname] Umsetzungsplan

> **Für ausführende Agenten:** Diesen Plan Aufgabe für Aufgabe umsetzen, jede vor der nächsten verifizieren. Schritte nutzen Checkboxen (`- [ ]`) zur Nachverfolgung.

**Ziel:** [Ein Satz, was gebaut wird]

**Architektur:** [2-3 Sätze zum Ansatz]

**Technik:** [Zentrale Technologien und Bibliotheken]

**Spezifikation:** [Pfad zum Spezifikationsdokument]

## Globale Vorgaben

- [Projektweite Anforderung der Spezifikation mit exaktem Wert, eine Zeile je Vorgabe]

## Prüffokus

- [Eingabe oder Fehlerfall, den kein Test abdeckt, und das erwartete Verhalten] (Aufgabe 1)

---

### Aufgabe 1: [Komponente]

**Dateien:**
- Neu: `pfad/zur/datei.py`
- Ändern: `pfad/zur/bestehend.py:123-145`
- Test: `tests/pfad/zum/test.py`

**Schnittstellen:**
- Nutzt: [was diese Aufgabe aus früheren Aufgaben braucht, exakte Signaturen, oder "keine"]
- Liefert: `funktion(eingabe: Typ) -> Ergebnis`

- [ ] **Schritt 1: Scheiternden Test schreiben**

```python
def test_spezifisches_verhalten():
    assert funktion(eingabe) == erwartet
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `pytest tests/pfad/zum/test.py::test_name -v`
Erwartet: FAIL mit "funktion nicht definiert"

- [ ] **Schritt 3: `funktion(eingabe: Typ) -> Ergebnis` in `pfad/zur/datei.py` implementieren**

Ein Satz zum Ansatz, wenn Signatur und Test eine Wahl offenlassen.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `pytest tests/pfad/zum/test.py::test_name -v`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add tests/pfad/zum/test.py pfad/zur/datei.py
git commit -m "feat: spezifisches Verhalten"
```
'''

MAX_TEXT = 2000

def clean(text):
    """Wie scripts/kit: Steuer-, Format-, Zeilen- und Absatztrenner werden zu Leerzeichen, Laenge begrenzt, ungueltiges UTF-8 ersetzt."""
    safe = str(text).encode("utf-8", "replace").decode("utf-8")
    return "".join(" " if unicodedata.category(c) in ("Cc", "Cf", "Zl", "Zp") else c for c in safe).strip()[:MAX_TEXT]

def norm(name):
    return name.lower().replace("_", "")

def lower_first(name):
    return name[:1].lower() + name[1:]

def words(text):
    return len(re.findall(r"\w", text))

class Report:
    def __init__(self):
        self.items = []
    def add(self, sev, code, msg, line=None):
        self.items.append((sev, code, msg, line))
    def err(self, code, msg, line=None):
        self.add("FEHLER", code, msg, line)
    def warn(self, code, msg, line=None):
        self.add("WARNUNG", code, msg, line)
    @property
    def errors(self):
        return sum(1 for i in self.items if i[0] == "FEHLER")
    @property
    def warnings(self):
        return sum(1 for i in self.items if i[0] == "WARNUNG")

def tokenize(text):
    """Liefert Zeilen (Nr, Text, in_code, ist_Zaun) und die Sprache je Zeile. Zaeune mit 3+ Backticks, kuerzere innere bleiben Inhalt."""
    out, langs, fence, lang = [], [], 0, ""
    for no, line in enumerate(text.splitlines(), 1):
        m = RE_FENCE.match(line)
        if fence == 0 and m:
            fence = len(m.group(1))
            info = m.group(2).strip().split()
            lang = info[0].lower() if info else ""
            out.append((no, line, False, True)); langs.append(lang); continue
        if fence and m and len(m.group(1)) >= fence and not m.group(2).strip():
            fence = 0; out.append((no, line, False, True)); langs.append(""); continue
        out.append((no, line, fence > 0, False)); langs.append(lang if fence else "")
    return out, langs

def strip_comments(lines):
    """Entfernt HTML-Kommentare (auch ueber Zeilen) und liefert nur nichtleere Restzeilen (Nr, Text)."""
    out, inside = [], False
    for no, line in lines:
        text, res = line, ""
        while text:
            if inside:
                k = text.find("-->")
                if k < 0:
                    text = ""
                else:
                    inside, text = False, text[k + 3:]
            else:
                k = text.find("<!--")
                if k < 0:
                    res += text; text = ""
                else:
                    res += text[:k]; inside, text = True, text[k + 4:]
        if res.strip():
            out.append((no, res))
    return out

def section(lines, start_idx):
    body = []
    for no, line, code, fence in lines[start_idx + 1:]:
        if not code and not fence and (line.startswith("## ") or re.match(r"^---\s*$", line) or RE_TASK.match(line)):
            break
        body.append((no, line))
    return body

def backticked(text):
    return re.findall(r"`([^`]+)`", text)

def ids_of(text):
    calls, types = set(), set()
    for seg in backticked(text):
        calls.update(RE_CALL.findall(seg))
        types.update(RE_TYPE.findall(seg))
    return calls, types

def parse_tasks(lines):
    heads = [(i, int(m.group(1)), clean(m.group(2))) for i, (no, line, code, fence) in enumerate(lines)
             if not code and not fence and (m := RE_TASK.match(line))]
    tasks = []
    for k, (i, n, title) in enumerate(heads):
        end = heads[k + 1][0] if k + 1 < len(heads) else len(lines)
        tasks.append({"n": n, "title": title, "line": lines[i][0], "lines": lines[i + 1:end]})
    return tasks, (heads[0][0] if heads else len(lines))

def field_value(prose, idx):
    value = [prose[idx][1].split(":**", 1)[1].strip()]
    for no, l in prose[idx + 1:]:
        if not l.strip():
            break
        value.append(l.strip())
    return " ".join(v for v in value if v)

def check_header(lines, first_task_idx, tasks, rep):
    head = lines[:first_task_idx]
    prose = [(no, line) for no, line, code, fence in head if not code and not fence]
    first = next(((no, l) for no, l in prose if l.strip()), None)
    if not first or not RE_TITLE.match(first[1]):
        rep.err("H01", "Titel '# <Name> Umsetzungsplan' fehlt oder steht nicht an erster Stelle.", first[0] if first else None)
    ni = next((i for i, (no, l) in enumerate(prose) if RE_NOTE.match(l)), None)
    note_text = ""
    if ni is not None:
        note_text = RE_NOTE.match(prose[ni][1]).group(1)
        for no, l in prose[ni + 1:]:
            if not l.startswith(">"):
                break
            note_text += " " + l.lstrip("> ")
    if ni is None or "- [ ]" not in note_text or words(note_text.replace("- [ ]", "")) < 20:
        rep.err("H02", "Hinweis '> **Für ausführende Agenten:**' mit Satz und Checkbox-Syntax (`- [ ]`) fehlt.")
    for key, pat in FIELDS.items():
        i = next((i for i, (no, l) in enumerate(prose) if re.match(rf"^\*\*{pat}:\*\*", l)), None)
        value = field_value(prose, i) if i is not None else ""
        if words(value) < 3:
            rep.err("H03", f"Feld **{key}:** fehlt oder ist leer.")
        elif key == "Ziel" and len(re.findall(r"[.!?](?:\s+|$)", value)) > 1:
            rep.warn("H08", "Das Ziel soll ein Satz sein.")
    sections = {}
    for code_, rx, label in (("H04", RE_SEC_CONSTRAINTS, "Globale Vorgaben"), ("H05", RE_SEC_FOCUS, "Prüffokus")):
        idx = next((i for i, (no, l, c, f) in enumerate(head) if not c and not f and rx.match(l)), None)
        if idx is None:
            rep.err(code_, f"Abschnitt '## {label}' fehlt.")
            continue
        content = strip_comments(section(head, idx))
        sections[code_] = content
        if not content or all(RE_NONE_ONLY.match(l) for no, l in content):
            rep.err(code_, f"Abschnitt '## {label}' ist leer (bei nichts zu nennen: 'keine: <Begründung>').", head[idx][0])
    if not any(re.match(r"^---\s*$", l) for no, l, c, f in head if not c and not f):
        rep.err("H06", "Trennlinie '---' zwischen Kopf und erster Aufgabe fehlt.")
    focus = sections.get("H05", [])
    if len(focus) > 5:
        rep.err("H07", f"Prüffokus nennt {len(focus)} Einträge, höchstens 5 (eine Zeile je Eintrag).", focus[5][0])
    existing = {t["n"] for t in tasks}
    for no, l in focus:
        if RE_NONE_START.match(l):
            continue
        refs = {int(x) for x in RE_TASK_REF.findall(l)}
        if not refs or not refs <= existing:
            rep.err("H09", "Prüffokus-Eintrag braucht den Verweis auf eine vorhandene Aufgabe '(Aufgabe N)'.", no)

def check_tasks(tasks, rep, max_steps):
    nums = [t["n"] for t in tasks]
    if nums != list(range(1, len(nums) + 1)):
        rep.err("T02", f"Aufgaben müssen fortlaufend 1..{len(nums)} nummeriert sein, gefunden: {nums[:20]}.", tasks[0]["line"] if tasks else None)
    if len(tasks) > MAX_TASKS_WARN:
        rep.warn("T03", f"{len(tasks)} Aufgaben: vermutlich mehrere Teilsysteme, in getrennte Pläne aufteilen.")
    steps_total = 0
    for t in tasks:
        prose = [(no, l) for no, l, c, f in t["lines"] if not c and not f]
        step_idx = next((i for i, (no, l) in enumerate(prose) if RE_STEP.match(l)), len(prose))
        pre = prose[:step_idx]
        i = next((i for i, (no, l) in enumerate(pre) if RE_FILES.match(l)), None)
        tag = f"Aufgabe {t['n']}"
        if i is None:
            rep.err("T04", f"{tag}: Block **Dateien:** fehlt.", t["line"])
        else:
            entries = []
            for no, l in pre[i + 1:]:
                if RE_IFACE.match(l):
                    break
                m = RE_FILE_ENTRY.match(l)
                if m:
                    entries.append((no, m.group(1), m.group(2)))
            if not entries:
                rep.err("T05", f"{tag}: keine Dateieinträge (Neu, Ändern, Test).", t["line"])
            if entries and not any(k == "Test" for _, k, _ in entries):
                rep.err("T06", f"{tag}: kein Test-Eintrag, jede Aufgabe braucht einen eigenen Testzyklus.", t["line"])
            for no, kind, rest in entries:
                segs = backticked(rest)
                path = clean(re.sub(r":\d+(?:-\d+)?$", "", segs[0])) if segs else ""
                if (not path or re.search(r"\s", path) or path.endswith("/") or re.search(r"[<>\[\]]", path) or "://" in path
                        or not re.search(r"\w", path) or RE_PATH_PLACEHOLDER.search(path)):
                    rep.err("T07", f"{tag}: kein exakter Dateipfad in Backticks: {clean(rest)[:60]}", no)
        j = next((i for i, (no, l) in enumerate(pre) if RE_IFACE.match(l)), None)
        consumes = produces = None
        if j is None:
            rep.err("T08", f"{tag}: Block **Schnittstellen:** fehlt.", t["line"])
        else:
            cur = None
            for no, l in pre[j + 1:]:
                m1, m2 = RE_CONSUMES.match(l), RE_PRODUCES.match(l)
                if m1:
                    consumes, cur = [no, m1.group(1)], "c"
                elif m2:
                    produces, cur = [no, m2.group(1)], "p"
                elif l.startswith("  ") and l.strip() and cur:
                    (consumes if cur == "c" else produces)[1] += " " + l.strip()
                else:
                    cur = None
            for val, label in ((consumes, "Nutzt"), (produces, "Liefert")):
                if val is None or not val[1].strip():
                    rep.err("T09", f"{tag}: Zeile '- {label}:' fehlt oder ist leer (bei nichts: 'keine').", t["line"])
        t["consumes"], t["produces"] = consumes, produces
        code_text = "\n".join(l for no, l, c, f in t["lines"] if c)
        calls, types = ids_of(produces[1]) if produces else (set(), set())
        t["defined"] = set(RE_DEF.findall(code_text)) | calls | types
        steps_total += check_steps(t, prose[step_idx:], rep, max_steps)
    return steps_total

def expects_fail(text):
    return bool(RE_FAIL.search(text)) and not RE_NEG_FAIL.search(text)

def expects_pass(text):
    return bool(RE_PASS.search(text)) and not expects_fail(text)

def check_steps(t, prose, rep, max_steps):
    tag = f"Aufgabe {t['n']}"
    steps = []
    for no, l in prose:
        m = RE_STEP.match(l)
        if m:
            steps.append({"n": int(m.group(1)), "title": clean(m.group(2)), "line": no, "body": []})
        elif steps:
            steps[-1]["body"].append((no, l))
    if not steps:
        rep.err("S01", f"{tag}: keine Schritte (- [ ] **Schritt N: ...**).", t["line"])
        return 0
    nums = [s["n"] for s in steps]
    if nums != list(range(1, len(nums) + 1)):
        rep.err("S02", f"{tag}: Schritte müssen fortlaufend 1..{len(nums)} nummeriert sein, gefunden: {nums[:20]}.", steps[0]["line"])
    if len(steps) > max_steps:
        rep.err("S03", f"{tag}: {len(steps)} Schritte, höchstens {max_steps}; Aufgabe teilen oder Schritte bündeln.", t["line"])
    runs, impl_idx = [], None
    for k, s in enumerate(steps):
        stop = steps[k + 1]["line"] if k + 1 < len(steps) else float("inf")
        raw = [(no, l) for no, l, c, f in t["lines"] if s["line"] < no < stop]
        plain = re.sub(r"`[^`]*`", "", s["title"])
        if not any(l.strip() for no, l in raw):
            rep.err("S10", f"{tag}, Schritt {s['n']}: leer, ein Schritt braucht Inhalt (Code, Befehl oder ein entscheidender Satz).", s["line"])
        if RE_MULTI.search(plain):
            rep.warn("S04", f"{tag}, Schritt {s['n']}: Titel nennt mehrere Handlungen, ein Schritt ist eine Handlung.", s["line"])
        if impl_idx is None and RE_IMPL_TITLE.search(plain):
            impl_idx = k
        run = next((RE_RUN.match(l) for no, l in s["body"] if RE_RUN.match(l)), None)
        exp = next((RE_EXPECT.match(l) for no, l in s["body"] if RE_EXPECT.match(l)), None)
        if run or RE_RUN_TITLE.search(plain):
            if not run or not backticked(run.group(1)):
                rep.err("S11", f"{tag}, Schritt {s['n']}: Verifikationsschritt ohne Befehl in Backticks ('Ausführen: `...`').", s["line"])
            if not exp or not exp.group(1).strip():
                rep.err("S05", f"{tag}, Schritt {s['n']}: Verifikationsschritt ohne erwartetes Ergebnis ('Erwartet: ...').", s["line"])
            runs.append((k, exp.group(1) if exp else ""))
    if not re.search(r"test", steps[0]["title"], re.I):
        rep.err("S09", f"{tag}: Schritt 1 muss den scheiternden Test schreiben (Titel nennt 'Test').", steps[0]["line"])
    if not runs or not expects_fail(runs[0][1]):
        rep.err("S06", f"{tag}: der erste Verifikationsschritt muss ein Scheitern erwarten (rot), fehlt oder erwartet etwas anderes.", t["line"])
    if not runs or not expects_pass(runs[-1][1]):
        rep.err("S07", f"{tag}: der letzte Verifikationsschritt muss Bestehen erwarten (grün), fehlt oder erwartet etwas anderes.", t["line"])
    if impl_idx is None:
        rep.warn("S13", f"{tag}: kein Implementierungsschritt erkennbar (Titel mit 'implementieren').", t["line"])
    elif runs and impl_idx < runs[0][0]:
        rep.err("S12", f"{tag}: Implementierung (Schritt {steps[impl_idx]['n']}) steht vor dem ersten, roten Lauf: erst scheitern sehen.", steps[impl_idx]["line"])
    last = steps[-1]
    last_code = [l for no, l, c, f in t["lines"] if c and no > last["line"]]
    if not re.search(r"commit", last["title"], re.I) or not any(re.match(r"\s*git commit\b", l) for l in last_code):
        rep.err("S08", f"{tag}: der letzte Schritt muss ein Commit mit dem Befehl 'git commit' im Codeblock sein.", last["line"])
    return len(steps)

def check_placeholders(lines, rep):
    seen = set()
    texts = [unicodedata.normalize("NFKC", line) for no, line, code, fence in lines]
    for i, (no, line, code, fence) in enumerate(lines):
        for k, rx in enumerate(PLACEHOLDERS):
            m = rx.search(texts[i])
            if m and (no, k) not in seen:
                seen.add((no, k))
                rep.err("P01", f'Platzhalter "{clean(m.group(0))}": Zeilen, die nichts entscheiden, gehören nicht in einen Plan.', no)
        if not code and not fence and texts[i].strip() and i + 1 < len(lines) and not lines[i + 1][2] and not lines[i + 1][3]:
            joined = texts[i] + " " + texts[i + 1]
            for k, rx in enumerate(PLACEHOLDERS):
                m = rx.search(joined)
                if m and m.start() < len(texts[i]) < m.end() and (no, k) not in seen:
                    seen.add((no, k))
                    rep.err("P01", f'Platzhalter "{clean(m.group(0))}" über zwei Zeilen: Zeilen, die nichts entscheiden, gehören nicht in einen Plan.', no)
        if code and RE_ELLIPSIS.match(line):
            rep.err("P02", "Codezeile besteht nur aus '...': Platzhalter statt Inhalt.", no)
        if not code:
            m = RE_TEMPLATE_PH.search(line)
            if m:
                rep.err("P03", f'Vorlagen-Platzhalter "{clean(m.group(0))[:50]}" nicht ersetzt.', no)

def consume_items(text):
    out = []
    for m in re.finditer(r"`([^`]+)`", text):
        after = text[m.end():]
        k = after.find("`")
        out.append((m.group(1), bool(RE_EXEMPT.match(after if k < 0 else after[:k]))))
    return out

def check_interfaces(tasks, lines, langs, rep):
    defined_in, by_norm = {}, {}
    for t in tasks:
        for d in t["defined"]:
            defined_in.setdefault(d, []).append(t["n"])
            by_norm.setdefault(norm(d), set()).add(d)
    all_names = sorted(defined_in)
    budget = [SUGGEST_BUDGET]
    def suggest(ident):
        cand = sorted(by_norm.get(norm(ident), set()) - {ident})
        if not cand and len(all_names) <= SUGGEST_LIMIT and budget[0] > 0:
            budget[0] -= 1
            cand = [c for c in difflib.get_close_matches(ident, all_names, n=2, cutoff=0.7) if c != ident]
        return f" (meinten Sie '{clean(cand[0])}'?)" if cand else ""
    for t in tasks:
        cons = t.get("consumes")
        if not cons:
            continue
        for seg, exempt in consume_items(cons[1]):
            if exempt:
                continue
            for kind, idents in (("call", sorted(set(RE_CALL.findall(seg)))), ("type", sorted(set(RE_TYPE.findall(seg))))):
                for ident in idents:
                    where = defined_in.get(ident, [])
                    if any(n < t["n"] for n in where):
                        continue
                    later = [n for n in where if n > t["n"]]
                    if later:
                        hint = f" Erst in Aufgabe {later[0]} definiert, Reihenfolge ändern."
                    elif t["n"] in where:
                        hint = " Die selben Aufgabe liefert den Namen selbst, er gehört nicht unter 'Nutzt'."
                    elif kind == "type":
                        continue
                    else:
                        hint = suggest(ident)
                    rep.err("I01", f"Aufgabe {t['n']}: '{clean(ident)}' wird genutzt, aber in keiner früheren Aufgabe geliefert.{hint}", cons[0])
    spell = {}
    for i, (no, line, code, fence) in enumerate(lines):
        if fence:
            continue
        found = (RE_CALL.findall(line) + RE_DEF.findall(line)) if code else [c for seg in backticked(line) for c in RE_CALL.findall(seg)]
        lang = langs[i] if code else ""
        for name in found:
            if len(name) >= 5 and not name.lower().startswith("test"):
                spell.setdefault(norm(name), {}).setdefault(name, set()).add(lang)
    for key, names in sorted(spell.items()):
        if len(names) < 2:
            continue
        pairs = [(a, b) for ai, a in enumerate(sorted(names)) for b in sorted(names)[ai + 1:]
                 if "" in names[a] or "" in names[b] or (names[a] & names[b])]
        if not pairs:
            continue
        involved = sorted({n for p in pairs for n in p})
        msg = "uneinheitliche Schreibweisen desselben Namens: " + ", ".join(clean(n) for n in involved)
        if all(lower_first(a) == lower_first(b) for a, b in pairs):
            rep.warn("I03", msg + " (nur Anfangsbuchstabe: bei Go-Export-Konvention gewollt?)")
        else:
            rep.err("I03", msg)

def check_proportion(lines, spec_text, rep, max_ratio):
    nonblank = [(l, c) for no, l, c, f in lines if l.strip() and not f]
    if nonblank:
        share = sum(1 for l, c in nonblank if c) / len(nonblank)
        if share > CODE_SHARE_MAX:
            rep.err("R02", f"Codeblöcke machen {share:.0%} des Plans aus (über {CODE_SHARE_MAX:.0%}): Rümpfe durch Signaturen, Testnamen und Assertions ersetzen.")
    if spec_text is not None:
        spec_lines = sum(1 for l in spec_text.splitlines() if l.strip())
        plan_lines = len(nonblank)
        if spec_lines and plan_lines / spec_lines > max_ratio:
            rep.err("R01", f"Plan ({plan_lines} Zeilen) ist {plan_lines / spec_lines:.1f}-mal so lang wie die Spezifikation ({spec_lines} Zeilen), erlaubt {max_ratio:g}: eine Abschrift des Programms, kein Plan.")

def check_spec(spec_text, tasks, rep):
    ids = sorted(set(RE_SPEC_ID.findall(spec_text)))
    if not ids:
        rep.warn("C02", "Spezifikation enthält keine Anforderungs-IDs (R1, REQ-1, ANF1, FR-1): Abdeckung nicht automatisch prüfbar.")
        return
    body = strip_comments([(no, l) for t in tasks for no, l, c, f in t["lines"]])
    covered = set(RE_SPEC_ID.findall("\n".join(l for no, l in body)))
    for i in ids:
        if i not in covered:
            rep.err("C01", f"Anforderung {i} der Spezifikation kommt in keiner Aufgabe vor (Kommentare und Kopf zählen nicht): Aufgabe ergänzen oder zuordnen.")

def read_text(path, label):
    p = Path(path)
    if not p.is_file():
        raise OSError(f"{label} nicht lesbar (keine Datei): {clean(path)}")
    if p.stat().st_size > MAX_BYTES:
        raise OSError(f"{label} zu gross (über {MAX_BYTES} Bytes): {clean(path)}")
    return p.read_bytes().decode("utf-8", "replace").lstrip(chr(0xFEFF))

def run_check(a):
    try:
        plan_text = read_text(a.plan, "Plan")
        spec_text = read_text(a.spec, "Spezifikation") if a.spec else None
    except OSError as e:
        print("FEHLER: " + str(e), file=sys.stderr)
        return 2
    rep = Report()
    lines, langs = tokenize(plan_text)
    tasks, first_idx = parse_tasks(lines)
    check_header(lines, first_idx, tasks, rep)
    if not tasks:
        rep.err("T01", "Keine Aufgaben gefunden ('### Aufgabe N: ...').")
    steps = check_tasks(tasks, rep, a.max_steps)
    check_placeholders(lines, rep)
    check_interfaces(tasks, lines, langs, rep)
    check_proportion(lines, spec_text, rep, a.max_ratio)
    if spec_text is not None:
        check_spec(spec_text, tasks, rep)
    if not re.match(r"^\d{4}-\d{2}-\d{2}-.+\.md$", Path(a.plan).name):
        rep.warn("F01", "Dateiname soll 'JJJJ-MM-TT-<name>.md' lauten (abweichend nur auf Wunsch von Sir).")
    for sev, code, msg, line in rep.items[:MAX_REPORT]:
        print(f"{sev} {code}" + (f" Zeile {line}" if line else "") + f": {clean(msg)}")
    if len(rep.items) > MAX_REPORT:
        print(f"... weitere {len(rep.items) - MAX_REPORT} Befunde nicht angezeigt (in der Zählung enthalten).")
    fail = rep.errors > 0 or (a.strict and rep.warnings > 0)
    facts = f"{len(tasks)} Aufgaben, {steps} Schritte"
    if fail:
        print(f"PLAN FAIL: {rep.errors} Fehler, {rep.warnings} Warnungen ({facts}).")
        return 1
    print(f"PLAN PASS: {facts}, {rep.warnings} Warnungen.")
    return 0

def positive_int(v):
    if not re.fullmatch(r"[0-9]{1,9}", v):
        raise argparse.ArgumentTypeError("ganze Zahl aus ASCII-Ziffern erwartet (hoechstens 9 Stellen)")
    n = int(v)
    if n < 1:
        raise argparse.ArgumentTypeError("muss mindestens 1 sein")
    return n

def positive_float(v):
    if not re.fullmatch(r"[0-9]{1,9}(?:\.[0-9]{1,9})?", v):
        raise argparse.ArgumentTypeError("Dezimalzahl aus ASCII-Ziffern erwartet (kein nan, inf, Exponent, Vorzeichen)")
    x = float(v)
    if x <= 0:
        raise argparse.ArgumentTypeError("muss groesser als 0 sein")
    return x

def build_parser():
    ap = argparse.ArgumentParser(prog="plan_gate.py")
    sub = ap.add_subparsers(dest="command", required=True)
    c = sub.add_parser("check")
    c.add_argument("plan")
    c.add_argument("--spec")
    c.add_argument("--max-steps", type=positive_int, default=8)
    c.add_argument("--max-ratio", type=positive_float, default=4.0)
    c.add_argument("--strict", action="store_true")
    sub.add_parser("template")
    return ap

def main(argv=None):
    try:
        a = build_parser().parse_args(argv)
    except SystemExit as e:
        return e.code if isinstance(e.code, int) else 2
    if a.command == "template":
        print(TEMPLATE, end="")
        return 0
    return run_check(a)

if __name__ == "__main__":
    sys.exit(main())
