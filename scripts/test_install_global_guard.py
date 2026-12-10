import contextlib, importlib.util, io, json, os, subprocess, sys, tempfile, unittest
from pathlib import Path
HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("ig", HERE / "install-global-guard.py"); ig = importlib.util.module_from_spec(spec); spec.loader.exec_module(ig)

class T(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(); self.home = Path(self.tmp.name)
        self.sp = self.home / ".claude" / "settings.json"
    def tearDown(self): self.tmp.cleanup()
    def run_ig(self, *args):
        out, err = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            rc = ig.main(["--home", str(self.home), *args])
        return rc, out.getvalue(), err.getvalue()
    def settings(self): return json.loads(self.sp.read_text(encoding="utf-8"))
    def guard_entries(self): return [e for e in self.settings()["hooks"]["PreToolUse"] if ig.ours(e)]

    def test_fresh_install(self):
        rc, out, err = self.run_ig(); self.assertEqual(rc, 0)
        g = self.home / ".claude/hooks/pretool_guard.py"
        self.assertEqual(g.read_bytes(), (ig.REPO / ".claude/hooks/pretool_guard.py").read_bytes())
        self.assertEqual([e["matcher"] for e in self.guard_entries()], ["Bash", "Edit|Write|MultiEdit|NotebookEdit"])
        self.assertIn("installiert", out)
    def test_idempotent(self):
        self.run_ig(); first = self.sp.read_text(); self.run_ig(); self.assertEqual(self.sp.read_text(), first); self.assertEqual(len(self.guard_entries()), 2)
    def test_foreign_settings_and_hooks_survive(self):
        self.sp.parent.mkdir(parents=True)
        self.sp.write_text(json.dumps({"model": "x", "env": {"A": "1"}, "hooks": {"PreToolUse": [{"matcher": "Bash", "hooks": [{"type": "command", "command": "echo fremd"}]}], "Stop": [{"hooks": []}]}}))
        self.assertEqual(self.run_ig()[0], 0); s = self.settings()
        self.assertEqual(s["model"], "x"); self.assertEqual(s["env"], {"A": "1"}); self.assertIn("Stop", s["hooks"])
        cmds = [h["command"] for e in s["hooks"]["PreToolUse"] for h in e["hooks"]]
        self.assertIn("echo fremd", cmds); self.assertEqual(len(self.guard_entries()), 2)
    def test_old_guard_entries_are_replaced(self):
        self.sp.parent.mkdir(parents=True)
        self.sp.write_text(json.dumps({"hooks": {"PreToolUse": [{"matcher": "Bash", "hooks": [{"type": "command", "command": "python3 /alt/pretool_guard.py"}]}]}}))
        self.run_ig(); cmds = [h["command"] for e in self.guard_entries() for h in e["hooks"]]
        self.assertTrue(all(c == ig.CMD for c in cmds)); self.assertEqual(len(cmds), 2)
    def test_corrupt_settings_untouched(self):
        self.sp.parent.mkdir(parents=True); self.sp.write_text("{kaputt")
        rc, out, err = self.run_ig(); self.assertEqual(rc, 2); self.assertEqual(self.sp.read_text(), "{kaputt"); self.assertFalse((self.home / ".claude/hooks/pretool_guard.py").exists())
    def test_wrong_shapes_untouched(self):
        for raw in ("[]", '{"hooks": []}', '{"hooks": {"PreToolUse": {}}}', "null"):
            self.sp.parent.mkdir(parents=True, exist_ok=True); self.sp.write_text(raw)
            self.assertEqual(self.run_ig()[0], 2, raw); self.assertEqual(self.sp.read_text(), raw)
    def test_entries_without_hooks_list_are_kept(self):
        self.sp.parent.mkdir(parents=True); self.sp.write_text(json.dumps({"hooks": {"PreToolUse": [{"matcher": "X"}, "text", 5]}}))
        self.assertEqual(self.run_ig()[0], 0); pre = self.settings()["hooks"]["PreToolUse"]; self.assertEqual(pre[:3], [{"matcher": "X"}, "text", 5])
    def test_uninstall_removes_only_ours(self):
        self.sp.parent.mkdir(parents=True); self.sp.write_text(json.dumps({"hooks": {"PreToolUse": [{"matcher": "Bash", "hooks": [{"type": "command", "command": "echo fremd"}]}]}}))
        self.run_ig(); self.assertEqual(self.run_ig("--uninstall")[0], 0)
        s = self.settings(); self.assertEqual(len(s["hooks"]["PreToolUse"]), 1); self.assertFalse((self.home / ".claude/hooks/pretool_guard.py").exists())
    def test_uninstall_cleans_empty_hooks(self):
        self.run_ig(); self.run_ig("--uninstall"); self.assertNotIn("hooks", self.settings())
    def test_uninstall_without_settings(self):
        self.assertEqual(self.run_ig("--uninstall")[0], 0)
    def test_check(self):
        self.assertEqual(self.run_ig("--check")[0], 1); self.run_ig(); self.assertEqual(self.run_ig("--check")[0], 0)
        (self.home / ".claude/hooks/pretool_guard.py").write_text("alt"); self.assertEqual(self.run_ig("--check")[0], 1)
    def test_check_with_corrupt_settings(self):
        self.sp.parent.mkdir(parents=True); self.sp.write_text("{x"); self.assertEqual(self.run_ig("--check")[0], 1)
    def test_quiet(self):
        self.assertEqual(self.run_ig("--quiet")[1], "")
    def test_install_refreshes_changed_guard(self):
        self.run_ig(); g = self.home / ".claude/hooks/pretool_guard.py"; g.write_text("alt"); self.run_ig(); self.assertEqual(g.read_bytes(), (ig.REPO / ".claude/hooks/pretool_guard.py").read_bytes())
    def test_no_tmp_files_left(self):
        self.run_ig(); self.assertEqual([p for p in self.home.rglob("*") if p.name.endswith(".tmp")], [])
    def test_unwritable_home(self):
        (self.home / ".claude").write_text("datei statt ordner")
        self.assertEqual(self.run_ig()[0], 2)
    def test_command_is_safe_without_guard_file(self):
        env = {**os.environ, "HOME": str(self.home)}
        r = subprocess.run(["sh", "-c", ig.CMD], input='{"tool_name":"Bash","tool_input":{"command":"git commit -n"}}', capture_output=True, text=True, env=env)
        self.assertEqual(r.returncode, 0)
    def test_command_blocks_with_guard_installed(self):
        self.run_ig(); env = {**os.environ, "HOME": str(self.home)}
        r = subprocess.run(["sh", "-c", ig.CMD], input='{"tool_name":"Bash","tool_input":{"command":"git commit --no-verify -m t"}}', capture_output=True, text=True, env=env)
        self.assertEqual(r.returncode, 2); self.assertIn("BLOCKIERT", r.stderr)
        r = subprocess.run(["sh", "-c", ig.CMD], input='{"tool_name":"Bash","tool_input":{"command":"git status"}}', capture_output=True, text=True, env=env)
        self.assertEqual(r.returncode, 0)

if __name__ == "__main__":
    unittest.main()
