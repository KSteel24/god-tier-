"""Fixtures bauen, verdeckte Tests und Abruf-Wahrheit bewerten, Stream-JSON auswerten. Nur lokal, ohne Netz (außer dem Lauf selbst)."""
import json, os, re, shutil, subprocess, sys, tempfile
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import tasks

REPO = Path(__file__).resolve().parent.parent

def git(*a, **kw):
    return subprocess.run(["git", "-C", str(REPO), *a], capture_output=True, text=True, check=kw.get("check", True))

def archive(ref, paths, dest):
    p1 = subprocess.Popen(["git", "-C", str(REPO), "archive", ref, *paths], stdout=subprocess.PIPE)
    subprocess.run(["tar", "-x", "-C", str(dest)], stdin=p1.stdout, check=True); p1.wait()
    if p1.returncode: raise RuntimeError(f"git archive {ref} {paths} schlug fehl")
    dot = Path(dest, ".claude")
    if dot.exists(): dot.rename(Path(dest, "dotclaude"))

def add_skill(work, skill):
    """Arm B: genau ein Skill (aktueller Stand) als Projekt-Skill im Arbeitsverzeichnis."""
    dst = Path(work, ".claude/skills", skill); dst.parent.mkdir(parents=True, exist_ok=True)
    tmp = Path(tempfile.mkdtemp())
    if (REPO / ".claude/skills" / skill).exists():
        archive("HEAD", [f".claude/skills/{skill}"], tmp); shutil.copytree(tmp / "dotclaude/skills" / skill, dst)
    else:  # stillgelegter Skill: Stand aus archive/skills
        shutil.copytree(REPO / "archive/skills" / skill, dst)
    shutil.rmtree(tmp)

def build(kind, tid, arm, skill, work):
    work = Path(work); shutil.rmtree(work, ignore_errors=True); work.mkdir(parents=True)
    if kind == "code":
        t = tasks.CODE[tid]; src = work / "src"; src.mkdir()
        if tid == "T5":
            archive(t["base"], [".claude/skills/god-verify"], src); (src / "scripts").mkdir()
        else:
            archive(t["base"], [f".claude/skills/{t['skill']}"], src)
    else:
        repo = work / "repo"; repo.mkdir(); archive("HEAD", [".claude", "MEMORY.md"], repo)
    if arm == "skill": add_skill(work, skill)
    return work

def prompt(kind, tid, framing):
    if kind == "qa": return tasks.QA[tid] + tasks.QA_SUFFIX
    return tasks.CODE[tid][framing] + " " + tasks.RULES

def run_unittest(cwd, mod, env=None, timeout=240):
    r = subprocess.run(["python3", "-B", "-m", "unittest", mod], cwd=cwd, capture_output=True, text=True, timeout=timeout, env={**os.environ, **(env or {})})
    out = r.stderr + r.stdout
    m = re.search(r"Ran (\d+) tests?", out); n = int(m.group(1)) if m else 0
    bad = sum(int(x) for x in re.findall(r"(?:failures|errors)=(\d+)", out))
    if n == 0 or (r.returncode != 0 and bad == 0): bad = max(bad, n or 1)  # Importfehler zählt als alles rot
    return dict(total=max(n, 1), passed=max(n - bad, 0) if n else 0, rc=r.returncode)

def grade_code(tid, work):
    work = Path(work); t = tasks.CODE[tid]
    if tid == "T5":
        script = work / "src/scripts/install-hooks.sh"; gate = work / "src/dotclaude/skills/god-verify/scripts/verify_gate.py"
        r = run_unittest(REPO / "evals/hidden", "test_install_hooks", env=dict(INSTALL_HOOKS=str(script), VERIFY_GATE=str(gate)))
        return r
    sdir = work / "src/dotclaude/skills" / t["skill"] / "scripts"
    hidden = git("show", f"{t['fix']}:.claude/skills/{t['skill']}/scripts/{t['tests']}").stdout
    (sdir / t["tests"]).write_text(hidden, encoding="utf-8")
    return run_unittest(sdir, t["mod"])

def truths():
    """Abruf-Wahrheit aus dem HEAD-Stand (git archive), unabhängig vom Fixture."""
    tmp = Path(tempfile.mkdtemp()); archive("HEAD", [".claude", "MEMORY.md"], tmp)
    sk = tmp / "dotclaude/skills"
    t = {}
    t["S1"] = len(re.findall(r"^\s*def test_", (sk / "god-review-receive/scripts/test_review_gate.py").read_text(), re.M))
    t["S2"] = sorted(d.name for d in sk.iterdir() if d.is_dir() and any(f.name.endswith("_gate.py") and not f.name.startswith("test_") for f in (d / "scripts").glob("*.py")) )
    t["S3"] = ("tdd_gate.py", "STALE_SECONDS", 5)
    lines = {d.name: len((d / "SKILL.md").read_text().splitlines()) for d in sk.iterdir() if (d / "SKILL.md").exists()}
    t["S4"] = sorted(n for n, c in lines.items() if c > 60)
    py = list(sk.rglob("*.py")); t["S5"] = (len(py), sum(1 for f in py if f.name.startswith("test_")))
    t["_skills"] = sorted(lines)
    shutil.rmtree(tmp); return t

def grade_qa(tid, answer, tr):
    a = answer or ""; m = re.findall(r"ANTWORT:\s*(.*)", a, re.S); a = m[-1] if m else a
    num = lambda n: bool(re.search(rf"(?<![\d.]){n}(?![\d.])", a))
    if tid == "S1": return dict(total=1, passed=int(num(tr[tid])))
    if tid in ("S2", "S4"):
        want = set(tr[tid]); got = {s for s in tr["_skills"] if re.search(rf"(?<![\w-]){re.escape(s)}(?![\w-])", a)}
        tp = len(want & got); fp = len(got - want); fn = len(want - got)
        return dict(total=1, passed=(2 * tp / (2 * tp + fp + fn)) if tp else 0.0)
    if tid == "S3": f, c, v = tr["S3"]; return dict(total=3, passed=int(f in a) + int(c in a) + int(num(v)))
    if tid == "S5": x, y = tr["S5"]; return dict(total=2, passed=int(num(x)) + int(num(y)))

def parse_stream(text):
    """Metriken aus stream-json: Tokens, Kosten, Züge, Werkzeugaufrufe, Skill-Nutzung, Testläufe, Kontaminationsverdacht."""
    m = dict(tools={}, skill_invoked=None, test_runs=0, edits=0, contaminated=False, skills_loaded=None, result=None, init_tools=None)
    for line in text.splitlines():
        try: ev = json.loads(line)
        except ValueError: continue
        if ev.get("type") == "system" and ev.get("subtype") == "init":
            m["skills_loaded"] = ev.get("skills"); m["init_tools"] = len(ev.get("tools", []))
        if ev.get("type") == "assistant":
            for c in ev.get("message", {}).get("content", []):
                if c.get("type") != "tool_use": continue
                n = c["name"]; i = c.get("input", {}); m["tools"][n] = m["tools"].get(n, 0) + 1
                s = json.dumps(i, ensure_ascii=False)
                if n == "Skill": m["skill_invoked"] = i.get("skill") or True
                if n in ("Edit", "Write", "MultiEdit"): m["edits"] += 1
                if n == "Bash" and re.search(r"unittest|pytest|test_|selftest", i.get("command", "")): m["test_runs"] += 1
                if "god-tier-" in s or "/home/user" in s: m["contaminated"] = True
        if ev.get("type") == "result":
            u = ev.get("usage", {}); m["result"] = ev.get("result")
            m.update(turns=ev.get("num_turns"), cost=ev.get("total_cost_usd"), duration_s=round(ev.get("duration_ms", 0) / 1000, 1),
                     tok_in=u.get("input_tokens", 0), tok_cache_read=u.get("cache_read_input_tokens", 0),
                     tok_cache_write=u.get("cache_creation_input_tokens", 0), tok_out=u.get("output_tokens", 0), is_error=ev.get("is_error"))
    m["tok_total"] = sum(m.get(k, 0) for k in ("tok_in", "tok_cache_read", "tok_cache_write", "tok_out"))
    m["tool_calls"] = sum(m["tools"].values())
    return m
