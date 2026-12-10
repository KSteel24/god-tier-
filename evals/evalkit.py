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
    elif kind == "audit":
        t = tasks.AUDIT[tid]; (work / "target").mkdir(); ref, path = t["src"].split(":", 1)
        (work / "target" / t["name"]).write_text(git("show", f"{ref}:{path}").stdout, encoding="utf-8")
    elif kind in ("ui", "app"):
        pass  # leeres Arbeitsverzeichnis
    else:
        repo = work / "repo"; repo.mkdir(); archive("HEAD", [".claude", "MEMORY.md"], repo)
    if arm == "skill": add_skill(work, skill)
    return work

def prompt(kind, tid, framing):
    if kind == "audit": return tasks.AUDIT[tid]["ask"] + tasks.AUDIT_SUFFIX
    if kind == "ui": return tasks.UI[tid]
    if kind == "app": return tasks.APP[tid][1]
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

def grade_audit(tid, answer):
    a = answer or ""; m = re.split(r"BEFUNDE:", a); a = m[-1] if len(m) > 1 else a
    r = tasks.AUDIT[tid]["rubric"]; hit = {n: all(re.search(x, a, re.I | re.S) for x in rx) for n, rx in r.items()}
    return dict(total=len(r), passed=sum(hit.values()), hits=hit)

def grade_ui(work):
    f = Path(work) / "index.html"
    if not f.exists(): return dict(total=17, passed=0, hits={}, note="keine index.html")
    r = subprocess.run(["node", str(REPO / "evals/uigrade.js"), str(f)], capture_output=True, text=True, timeout=180)
    try: d = json.loads(r.stdout.strip().splitlines()[-1])
    except Exception: return dict(total=17, passed=0, hits={}, note="Grader-Fehler: " + r.stdout[-200:] + r.stderr[-200:])
    c = d.get("checks", {}); return dict(total=17, passed=sum(c.values()), hits=c)

def grade_app(tid, work, hidden=None):
    fn = tasks.APP[tid][0]; d = Path(work); t = Path(hidden or REPO / "evals/hidden/app") / fn.replace(".js", ".test.js")
    tmp = Path(tempfile.mkdtemp())
    if not (d / fn).exists(): shutil.rmtree(tmp); return dict(total=12, passed=0, note="Datei fehlt")
    shutil.copy(d / fn, tmp / fn); shutil.copy(t, tmp / t.name)
    r = subprocess.run(["node", "--test", "--test-reporter=tap"], cwd=tmp, capture_output=True, text=True, timeout=240); shutil.rmtree(tmp)
    out = r.stdout; ok = len(re.findall(r"^ok \d+", out, re.M)); bad = len(re.findall(r"^not ok \d+", out, re.M))
    total = ok + bad
    return dict(total=max(total, 1), passed=ok, note="" if total else "keine Tests gelaufen")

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

def gate_subcommands(cmd):
    """Unterbefehle tatsächlich ausgeführter debug_gate.py-Aufrufe (nicht cat/sed/grep auf die Datei)."""
    out = []
    for seg in re.split(r"&&|\|\||;|\n|\|", cmd):
        m = re.match(r"\s*(?:\w+=\S+\s+)*(?:python3?|py)\s+(?:-\S+\s+)*\S*debug_gate\.py\s*(.*)", seg)
        if not m and "debug_gate.py" in cmd: m = re.match(r"\s*(?:\"?\$\{?G\}?\"?|\$GATE|\$gate)\s*(.*)", seg)  # Aufruf über Variable
        if not m: continue
        toks = re.sub(r"\d*>+&?\S*", " ", m.group(1)).split(); j = 0
        while j < len(toks) and toks[j] == "--state": j += 2
        out.append(toks[j] if j < len(toks) else "?")
    return out

def parse_stream(text):
    """Metriken aus stream-json: Tokens, Kosten, Züge, Werkzeugaufrufe, Skill-Nutzung, Testläufe, Kontaminationsverdacht."""
    m = dict(gate_calls=0, gate_seq=[], gate_help=0, gate_first_before_edit=None, rule_violations=0, src_edits=0, tools={}, skill_invoked=None, test_runs=0, edits=0, contaminated=False, skills_loaded=None, result=None, init_tools=None)
    pending = {}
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
                if n in ("Edit", "Write", "MultiEdit"):
                    m["edits"] += 1
                    if not Path(str(i.get("file_path", ""))).name.startswith("test_"):
                        m["src_edits"] += 1
                        if m["gate_first_before_edit"] is None: m["gate_first_before_edit"] = m["gate_calls"] > 0
                if n == "Bash":
                    bc = i.get("command", "")
                    if re.search(r"sed\s+-[a-zA-Z]*i|perl\s+-[a-zA-Z]*i|\btee\b|write_text|open\([^)]*['\"][wa]|git apply|\bpatch\b|(?<![\d&>])>{1,2}\s*[\w./-]+\.(py|sh|js|txt)\b", bc) and not re.search(r"debug_gate\.py", bc.split("&&")[-1] if False else ""):
                        m["src_edits"] += 1
                        if m["gate_first_before_edit"] is None: m["gate_first_before_edit"] = m["gate_calls"] > 0
                    subs = gate_subcommands(i.get("command", ""))
                    if subs:
                        pending[c["id"]] = True
                        for sc in subs:
                            if sc in ("-h", "--help", "help"): m["gate_help"] += 1
                            else: m["gate_calls"] += 1; m["gate_seq"].append(sc)
                if n == "Bash" and re.search(r"unittest|pytest|test_|selftest", i.get("command", "")): m["test_runs"] += 1
                if "god-tier-" in s or "/home/user" in s: m["contaminated"] = True
        if ev.get("type") == "user":
            for c in (ev.get("message", {}).get("content") or []):
                if isinstance(c, dict) and c.get("type") == "tool_result":
                    if pending.pop(c.get("tool_use_id"), None):
                        raw = c.get("content"); txt = raw if isinstance(raw, str) else "\n".join(x.get("text", "") for x in (raw or []) if isinstance(x, dict))
                        if re.search(r"^REGELVERSTOSS", txt, re.M): m["rule_violations"] += 1
        if ev.get("type") == "result":
            u = ev.get("usage", {}); m["result"] = ev.get("result")
            m.update(turns=ev.get("num_turns"), cost=ev.get("total_cost_usd"), duration_s=round(ev.get("duration_ms", 0) / 1000, 1),
                     tok_in=u.get("input_tokens", 0), tok_cache_read=u.get("cache_read_input_tokens", 0),
                     tok_cache_write=u.get("cache_creation_input_tokens", 0), tok_out=u.get("output_tokens", 0), is_error=ev.get("is_error"))
    m["tok_total"] = sum(m.get(k, 0) for k in ("tok_in", "tok_cache_read", "tok_cache_write", "tok_out"))
    m["tool_calls"] = sum(m["tools"].values())
    return m
