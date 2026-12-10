"""A/B-Lauf: je Zelle frisches Fixture, ein headless `claude -p`-Lauf, Auswertung. Arm plain = kein Skill, Arm skill = genau ein Skill.
Aufruf: python3 run_ab.py [--cells god-engineer:T1:skill ...] [--workers 5] [--tag name]"""
import argparse, json, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import evalkit as k, tasks

MODEL = "claude-sonnet-5-5"
SUITES = {"god-secops": ("audit", None, list(tasks.AUDIT)), "ui-ux-core": ("ui", None, list(tasks.UI)), "app-builder": ("app", None, list(tasks.APP)),
          "god-engineer": ("code", "spec", list(tasks.CODE)), "god-debug": ("code", "bug", list(tasks.CODE)), "token-surgeon": ("qa", None, list(tasks.QA))}
SCRATCH = Path("/tmp/claude-0/s/407530168464/scratchpad/evalruns")
HERE = Path(__file__).parent

def cell(skill, tid, arm, rep, tag, truths, base):
    kind, framing, _ = SUITES[skill]
    work = k.build(kind, tid, "plain" if arm == "plain" else "skill", skill, SCRATCH / tag / f"{skill}_{tid}_{arm}_{rep}")
    cmd = ["claude", "-p", "--output-format", "stream-json", "--verbose", "--model", MODEL, "--setting-sources", "project", "--strict-mcp-config",
           "--permission-mode", "acceptEdits", "--allowedTools", "Bash", "Read", "Edit", "Write", "Grep", "Glob", "Skill",
           "--max-budget-usd", "2.5", "--no-session-persistence"]
    t0 = time.time()
    try:
        r = subprocess.run(cmd, input=k.prompt(kind, tid, framing) + (f" Nutze dafür den Skill `{skill}` (Skill-Werkzeug)." if arm == "forced" else ""), cwd=work, capture_output=True, text=True, timeout=1500)
        out, err = r.stdout, r.stderr[-400:]
    except subprocess.TimeoutExpired as e:
        out, err = (e.stdout or b"").decode() if isinstance(e.stdout, bytes) else (e.stdout or ""), "TIMEOUT"
    (work / "_transcript.jsonl").write_text(out)
    gate_state = None
    if skill == "god-debug":  # Gate-Endzustand: lief `check` sauber?
        sp = next(iter(work.rglob(".debug-state.json")), None)
        if sp:
            rr = subprocess.run(["python3", "-B", "-I", str(k.REPO / ".claude/skills/god-debug/scripts/debug_gate.py"), "--state", str(sp), "check"], capture_output=True, text=True)
            gate_state = dict(rc=rr.returncode, out=(rr.stdout + rr.stderr)[-200:])
    m = k.parse_stream(out); m.update(skill=skill, task=tid, arm=arm, rep=rep, wall_s=round(time.time() - t0, 1), stderr=err, gate_state=gate_state)
    if kind == "audit": g = k.grade_audit(tid, m.get("result")); m.update(passed=g["passed"], total=g["total"], hits=g["hits"], goal=round(g["passed"] / g["total"], 3))
    elif kind == "ui": g = k.grade_ui(work); m.update(passed=g["passed"], total=g["total"], hits=g["hits"], goal=round(g["passed"] / g["total"], 3), note=g.get("note"))
    elif kind == "app": g = k.grade_app(tid, work); m.update(passed=g["passed"], total=g["total"], goal=round(g["passed"] / g["total"], 3), note=g.get("note"))
    elif kind == "code":
        g = k.grade_code(tid, work); b = base[tid]
        m.update(passed=g["passed"], total=g["total"], base_passed=b, goal=round(max(0, min(1, (g["passed"] - b) / (g["total"] - b))), 3) if g["total"] > b else None)
    else:
        g = k.grade_qa(tid, m.get("result"), truths); m.update(passed=g["passed"], total=g["total"], goal=round(g["passed"] / g["total"], 3))
    return m

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--cells", nargs="*"); ap.add_argument("--workers", type=int, default=5); ap.add_argument("--tag", default="run1"); ap.add_argument("--repeat", type=int, default=1)
    a = ap.parse_args()
    cells = [c.split(":") + [r] for c in (a.cells or []) for r in range(a.repeat)] if a.cells else [(s, t, arm, r) for r in range(a.repeat) for s, (_, _, ts) in SUITES.items() for t in ts for arm in ("plain", "skill", "forced")]
    truths = k.truths(); base = json.loads((HERE / "baselines.json").read_text())
    out = HERE / "results" / a.tag; out.mkdir(parents=True, exist_ok=True); f = out / "cells.jsonl"
    def go(c):
        try: m = cell(*c, a.tag, truths, base)
        except Exception as e: m = dict(skill=c[0], task=c[1], arm=c[2], rep=c[3], error=repr(e))
        with f.open("a") as fh: fh.write(json.dumps(m, ensure_ascii=False) + "\n")
        print(c[:3], c[3], "goal", m.get("goal"), "tok", m.get("tok_total"), "cost", m.get("cost"), "skill", m.get("skill_invoked"), flush=True); return m
    with ThreadPoolExecutor(a.workers) as ex: list(ex.map(go, cells))
if __name__ == "__main__": main()
