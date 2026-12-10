"""Prüft die Grader, bevor Modelle laufen: verdeckter Test muss auf dem Elternstand scheitern und auf dem Fix-Stand zu 100 % bestehen."""
import shutil, sys, tempfile
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import evalkit as k, tasks

def at_ref(tid, ref, work):
    t = tasks.CODE[tid]; work = Path(work); (work / "src").mkdir(parents=True)
    k.archive(ref, [f".claude/skills/{'god-verify' if tid == 'T5' else t['skill']}"], work / "src")
    if tid == "T5":
        (work / "src/scripts").mkdir()
        if ref != t["base"]: shutil.copy(k.REPO / "scripts/install-hooks.sh", work / "src/scripts/install-hooks.sh")

import json
fails = 0; base = {}
for tid, t in tasks.CODE.items():
    res = {}
    for label, ref in (("eltern", t["base"]), ("fix", t["fix"])):
        w = Path(tempfile.mkdtemp()); at_ref(tid, ref, w); res[label] = k.grade_code(tid, w); shutil.rmtree(w)
    ok = res["eltern"]["passed"] < res["eltern"]["total"] and res["fix"]["passed"] == res["fix"]["total"]
    base[tid] = res['eltern']['passed']; fails += not ok; print(("OK  " if ok else "FAIL"), tid, "eltern", res["eltern"], "fix", res["fix"])
tr = k.truths()
good = {"S1": f"ANTWORT: {tr['S1']}", "S2": "ANTWORT: " + ", ".join(tr["S2"]), "S3": "ANTWORT: tdd_gate.py STALE_SECONDS = 5",
        "S4": "ANTWORT: " + ", ".join(tr["S4"]), "S5": f"ANTWORT: {tr['S5'][0]} Dateien, davon {tr['S5'][1]} Tests"}
bad = {"S1": "ANTWORT: 12", "S2": "ANTWORT: god-engineer", "S3": "ANTWORT: foo.py", "S4": "ANTWORT: app-builder", "S5": "ANTWORT: 1 und 2"}
for s in good:
    g = k.grade_qa(s, good[s], tr); b = k.grade_qa(s, bad[s], tr)
    ok = g["passed"] == g["total"] and b["passed"] < g["total"]; fails += not ok
    print(("OK  " if ok else "FAIL"), s, "richtig", g, "falsch", b)
Path(__file__).parent.joinpath('baselines.json').write_text(json.dumps(base, indent=1))
sys.exit(1 if fails else 0)
