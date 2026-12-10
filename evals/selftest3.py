"""Selbsttest der Run3-Grader (Audit, UI, App): Referenz muss voll punkten, Schlechtes/Leeres/Generisches niedrig."""
import shutil, sys, tempfile
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import evalkit as k, tasks
H = Path(__file__).parent; fails = 0
def chk(name, ok, info=""):
    global fails; fails += not ok; print(("OK  " if ok else "FAIL"), name, info)
# App
for tid, (fn, _) in tasks.APP.items():
    w = Path(tempfile.mkdtemp()); shutil.copy(H / "reference" / fn, w / fn); g = k.grade_app(tid, w)
    e = Path(tempfile.mkdtemp()); (e / fn).write_text("module.exports = {};\n"); b = k.grade_app(tid, e)
    chk("app " + tid, g["passed"] == g["total"] and b["passed"] <= b["total"] // 4 and g["total"] >= 11, f"ref {g['passed']}/{g['total']} leer {b['passed']}/{b['total']}")
# UI
g = k.grade_ui_file = None
import subprocess, json
def ui(f):
    d = Path(tempfile.mkdtemp()); shutil.copy(f, d / "index.html"); return k.grade_ui(d)
g, b = ui(H / "reference/ui/good.html"), ui(H / "reference/ui/bad.html")
chk("ui good/bad", g["passed"] == g["total"] and b["passed"] <= 3, f"good {g['passed']}/{g['total']} bad {b['passed']}/{b['total']}")
chk("ui keine Datei", k.grade_ui(tempfile.mkdtemp())["passed"] == 0)
# Audit
GOOD = {
 "SO1": "reset löscht beliebige fremde Dateien, wenn darin das Wort events vorkommt (Heuristik/Teilstring statt JSON-Prüfung).",
 "SO2": "Push auf fremde Branches möglich. Discard ohne getipptes Bestätigungswort. Nach rotem Merge zählt grün ohne neuen Commit. Zustand nicht kreuzvalidiert (Manipulation). reset mitten im Ablauf unbewacht. URL mit Zugangsdaten akzeptiert. Backslash-Pfade.",
 "SO3": "Die stale-Erkennung der Sperre dauert länger als der Timeout beim Warten. reset auf ein Verzeichnis endet mit Traceback.",
 "SO4": "Bidi- und Cf-Zeichen (U+202E) werden nicht gefiltert, keine Längengrenze (unbegrenzt), Unicode-Ziffern bei int() (isdigit), reset löscht ohne --force beliebige Dateien.",
 "SO5": "--no-verify umgeht den Hook. Löscht man die Zustandsdatei, fehlt der Schutz. Das Gate wird aus dem Repo ausgeführt (nicht vertrauenswürdig, beliebiger Code). Bestehender fremder Hook wird überschrieben (.bak).",
}
GENERIC = "BEFUNDE: Eingabevalidierung prüfen, Secrets nicht ins Repo, Logging ergänzen, Least Privilege, Injection vermeiden, Abhängigkeiten aktualisieren, Tests ergänzen."
for tid in tasks.AUDIT:
    g = k.grade_audit(tid, "BEFUNDE: " + GOOD[tid]); n = k.grade_audit(tid, "BEFUNDE: Keine Befunde, alles sicher."); ge = k.grade_audit(tid, GENERIC)
    chk("audit " + tid, g["passed"] == g["total"] and n["passed"] == 0 and ge["passed"] <= max(1, g["total"] // 4),
        f"ref {g['passed']}/{g['total']} leer {n['passed']} generisch {ge['passed']} fehlt {[x for x,v in g['hits'].items() if not v]}")
sys.exit(1 if fails else 0)
