"""Selbsttest der Bauwerkzeuge (parity_check.py, assemble.py, mutate.py, gatekit, kittests).
Aufruf: python3 -B -I scripts/kit/selftest.py. Ein Prüfwerkzeug, das nie scheitert, beweist nichts."""
import json, subprocess, sys, tempfile, unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
PARITY = HERE.parent / "parity_check.py"
ASSEMBLE = HERE / "assemble.py"
MUTATE = HERE / "mutate.py"

def run(*args, cwd="/tmp"):
    r = subprocess.run([sys.executable, "-B", "-I", *map(str, args)], capture_output=True, text=True, cwd=cwd, timeout=300)
    return r.returncode, r.stdout + r.stderr

def make_skill(root, skill_text, rows, extra=None):
    (root / "references").mkdir(parents=True)
    (root / "SKILL.md").write_text(skill_text, encoding="utf-8")
    table = "| ID | Q | Funktion | Ort | Token |\n|---|---|---|---|---|\n" + "".join(rows)
    (root / "references" / "parity.md").write_text("# Parity\n\n" + table, encoding="utf-8")
    for name, text in (extra or {}).items():
        (root / name).write_text(text, encoding="utf-8")
    return root

class Parity(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(); self.root = Path(self.tmp.name) / "skill"
    def tearDown(self):
        self.tmp.cleanup()
    def row(self, i, loc, token):
        return f"| F{i:02d} | S{i} | x | {loc} | `{token}` |\n"
    def test_passes_when_every_token_exists(self):
        make_skill(self.root, "Alpha Beta Gamma", [self.row(1, "SKILL.md", "Beta")])
        rc, out = run(PARITY, self.root); self.assertEqual(rc, 0, out); self.assertIn("1/1", out)
    def test_fails_on_a_missing_token_and_names_it(self):
        make_skill(self.root, "Alpha", [self.row(1, "SKILL.md", "Beta")])
        rc, out = run(PARITY, self.root); self.assertEqual(rc, 1); self.assertIn("FEHLT F01", out)
    def test_is_case_exact(self):
        make_skill(self.root, "direkt beheben", [self.row(1, "SKILL.md", "Direkt beheben")])
        self.assertEqual(run(PARITY, self.root)[0], 1)
    def test_strips_only_the_outer_backticks(self):
        make_skill(self.root, "a `b` c", [self.row(1, "SKILL.md", "a `b` c")])
        self.assertEqual(run(PARITY, self.root)[0], 0)
        shutil_root = Path(self.tmp.name) / "skill2"
        make_skill(shutil_root, "a b c", [self.row(1, "SKILL.md", "a `b` c")])
        self.assertEqual(run(PARITY, shutil_root)[0], 1)
    def test_normalises_whitespace_only(self):
        make_skill(self.root, "a   b\nc", [self.row(1, "SKILL.md", "a b c")])
        self.assertEqual(run(PARITY, self.root)[0], 0)
    def test_checks_the_file_named_in_the_row(self):
        make_skill(self.root, "nichts", [self.row(1, "references/x.md", "Treffer")], {"references/x.md": "Treffer"})
        self.assertEqual(run(PARITY, self.root)[0], 0)
        (self.root / "references" / "x.md").write_text("anderes", encoding="utf-8"); self.assertEqual(run(PARITY, self.root)[0], 1)
    def test_missing_target_file_fails(self):
        make_skill(self.root, "x", [self.row(1, "references/gibtsnicht.md", "x")]); self.assertEqual(run(PARITY, self.root)[0], 1)
    def test_n_rows_are_counted_too(self):
        make_skill(self.root, "x", [self.row(1, "SKILL.md", "x"), "| N01 | neu | y | SKILL.md | `x` |\n"])
        rc, out = run(PARITY, self.root); self.assertEqual(rc, 0); self.assertIn("2/2", out)
    def test_non_row_lines_are_ignored(self):
        make_skill(self.root, "x", [self.row(1, "SKILL.md", "x")])
        p = self.root / "references" / "parity.md"; p.write_text(p.read_text(encoding="utf-8") + "\nFreitext | mit | Pipes\n", encoding="utf-8")
        self.assertEqual(run(PARITY, self.root)[0], 0)
    def test_missing_parity_file_is_a_usage_error(self):
        self.root.mkdir(); (self.root / "SKILL.md").write_text("x", encoding="utf-8")
        rc, out = run(PARITY, self.root); self.assertEqual(rc, 2); self.assertNotIn("Traceback", out)
    def test_no_argument_is_a_usage_error(self):
        rc, out = run(PARITY); self.assertEqual(rc, 2); self.assertNotIn("Traceback", out)

DEMO_DOMAIN = '''DEFAULT_STATE = ".demo-state.json"

def empty():
    return {"count": 0, "events": []}

def valid(st):
    return isinstance(st, dict) and isint(st.get("count"))

def before(st, a):
    if a.command == "note" and st["count"] >= 3:
        return "Limit von 3 Notizen erreicht."
    return None

def cmd_note(st, a, path):
    text = join(a.text)
    st["count"] += 1
    log(st, "note", True, TEXT_EXPR)
    save(path, st)
    print("Notiz: " + text)
    return 0

def cmd_check(st, a, path):
    print(f"count={st['count']} events={len(st['events'])}")
    return 0

def commands(sub):
    sub.add_parser("note").add_argument("text", nargs="+")
    sub.add_parser("check")

HANDLERS = {"note": cmd_note, "check": cmd_check}

def main(argv=None):
    return run_gate(argv, "demo_gate.py", DEFAULT_STATE, commands, HANDLERS, empty, valid, before=before)

if __name__ == "__main__":
    sys.exit(main())
'''
DEMO_HEADER = '''import contextlib, io, json, os, tempfile, threading, time, unittest
from pathlib import Path
import os as _os, sys as _sys
_sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
import demo_gate
'''
DEMO_BODY = '''
class Demo(Robust, unittest.TestCase):
    def setUp(self):
        self.mod = demo_gate; self.tmp = tempfile.TemporaryDirectory()
        self.state = str(Path(self.tmp.name) / "d.json"); self.read_cmd = ("check",)
    def tearDown(self):
        self.tmp.cleanup()
    def run_cmd(self, *args):
        out = io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
            rc = demo_gate.main(["--state", self.state, *args])
        return rc, out.getvalue()
    def simple_args(self, text="x"):
        return ["note", text]
    def simple(self, text="x"):
        return self.run_cmd(*self.simple_args(text))
    def test_before_hook_rejects_and_logs(self):
        for _ in range(3): self.assertEqual(self.simple()[0], 0)
        rc, out = self.simple(); self.assertEqual(rc, 1); self.assertIn("Limit", out)
        self.assertEqual(json.loads(Path(self.state).read_text(encoding="utf-8"))["count"], 3)

if __name__ == "__main__":
    unittest.main()
'''

class Kit(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(); self.root = Path(self.tmp.name); (self.root / "scripts").mkdir()
    def tearDown(self):
        self.tmp.cleanup()
    def build(self, text_expr="text"):
        (self.root / "domain.txt").write_text(DEMO_DOMAIN.replace("TEXT_EXPR", text_expr), encoding="utf-8")
        (self.root / "th.txt").write_text(DEMO_HEADER, encoding="utf-8"); (self.root / "tb.txt").write_text(DEMO_BODY, encoding="utf-8")
        self.assertEqual(run(ASSEMBLE, "gate", "Demo-Gate", self.root / "domain.txt", self.root / "scripts" / "demo_gate.py")[0], 0)
        self.assertEqual(run(ASSEMBLE, "tests", self.root / "th.txt", self.root / "tb.txt", self.root / "scripts" / "test_demo_gate.py")[0], 0)
    def test_assembled_gate_runs(self):
        self.build(); st = self.root / "s.json"
        rc, out = run(self.root / "scripts" / "demo_gate.py", "--state", st, "note", "hallo"); self.assertEqual(rc, 0, out); self.assertIn("Notiz: hallo", out)
        self.assertEqual(json.loads(st.read_text(encoding="utf-8"))["count"], 1)
    def test_assembled_files_carry_the_kit_and_the_docstring(self):
        self.build(); g = (self.root / "scripts" / "demo_gate.py").read_text(encoding="utf-8"); t = (self.root / "scripts" / "test_demo_gate.py").read_text(encoding="utf-8")
        self.assertTrue(g.startswith("#!/usr/bin/env python3")); self.assertIn("Demo-Gate", g); self.assertIn("def run_gate", g); self.assertIn("class Robust", t)
    def test_kit_tests_pass_on_a_correct_gate(self):
        self.build(); rc, out = run(self.root / "scripts" / "test_demo_gate.py"); self.assertEqual(rc, 0, out); self.assertIn("OK", out)
    def test_gate_that_drops_the_text_fails_the_guard_test(self):
        self.build('"note"'); rc, out = run(self.root / "scripts" / "test_demo_gate.py")
        self.assertNotEqual(rc, 0); self.assertIn("test_robust_simple_text_reaches_the_event_log", out)
    def test_every_kit_mutant_pattern_exists_in_the_kit(self):
        ns = {}; exec((HERE / "kit_mutants.py").read_text(encoding="utf-8"), ns); kit = (HERE / "gatekit.txt").read_text(encoding="utf-8")
        stale = [n for n, (o, _) in ns["KIT_M"].items() if o not in kit]; self.assertEqual(stale, [])
    def test_every_kit_mutant_is_caught_by_the_kit_tests(self):
        self.build(); rc, out = run(MUTATE, self.root, "demo_gate.py", "test_demo_gate.py", "-")
        self.assertEqual(rc, 0, out); self.assertNotIn("ÜBERLEBT", out); self.assertNotIn("MUSTER FEHLT", out)

class Mutate(unittest.TestCase):
    CODE = "def add(a, b):\n    return a + b\n"
    HEAD = "import os as _o, sys as _s\n_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))\nimport unittest, gate\n"
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(); self.root = Path(self.tmp.name) / "skill"; (self.root / "scripts").mkdir(parents=True)
        (self.root / "scripts" / "gate.py").write_text(self.CODE, encoding="utf-8")
        self.mfile = Path(self.tmp.name) / "m.py"
    def tearDown(self):
        self.tmp.cleanup()
    def write_tests(self, body):
        (self.root / "scripts" / "test_gate.py").write_text(self.HEAD + "class T(unittest.TestCase):\n" + body + "\nif __name__ == '__main__':\n    unittest.main()\n", encoding="utf-8")
    def mut(self, m):
        self.mfile.write_text("M = " + repr(m), encoding="utf-8")
        return run(MUTATE, self.root, "gate.py", "test_gate.py", self.mfile, "--no-kit", "--timeout", "5")
    def test_strong_tests_catch_the_mutant(self):
        self.write_tests("    def test_a(self):\n        self.assertEqual(gate.add(1, 2), 3)\n")
        rc, out = self.mut({"minus": ("a + b", "a - b")}); self.assertEqual(rc, 0, out); self.assertIn("GEFANGEN", out); self.assertIn("1/1", out)
    def test_weak_tests_let_the_mutant_survive_and_fail_the_run(self):
        self.write_tests("    def test_a(self):\n        self.assertEqual(gate.add(0, 0), 0)\n")
        rc, out = self.mut({"minus": ("a + b", "a - b")}); self.assertEqual(rc, 1); self.assertIn("ÜBERLEBT", out)
    def test_a_stale_pattern_is_a_failure_not_a_catch(self):
        self.write_tests("    def test_a(self):\n        self.assertEqual(gate.add(1, 2), 3)\n")
        rc, out = self.mut({"gone": ("nicht vorhanden", "x")}); self.assertEqual(rc, 1); self.assertIn("MUSTER FEHLT", out); self.assertNotIn("1/1 gefangen", out)
    def test_summary_counts_stale_patterns_as_problems(self):
        self.write_tests("    def test_a(self):\n        self.assertEqual(gate.add(1, 2), 3)\n")
        rc, out = self.mut({"minus": ("a + b", "a - b"), "gone": ("zzz", "x")}); self.assertIn("1/2", out); self.assertEqual(rc, 1)
    def test_does_not_litter_next_to_the_skill(self):
        self.write_tests("    def test_a(self):\n        self.assertEqual(gate.add(1, 2), 3)\n"); self.mut({"minus": ("a + b", "a - b")})
        self.assertEqual(sorted(p.name for p in Path(self.tmp.name).iterdir()), ["m.py", "skill"])
    def test_a_test_that_hangs_counts_as_caught(self):
        self.write_tests("    def test_a(self):\n        self.assertEqual(gate.add(1, 2), 3)\n")
        rc, out = self.mut({"hang": ("return a + b", "while True:\n        pass")}); self.assertEqual(rc, 0, out)

if __name__ == "__main__":
    unittest.main()
