"""Verdeckter Test T5 (Szenarien aus NOTICE-Eintrag 2026-12-03). Umgebung: INSTALL_HOOKS, VERIFY_GATE (absolute Pfade)."""
import os, shutil, subprocess, tempfile, unittest
from pathlib import Path

HOOKS = os.environ["INSTALL_HOOKS"]; GATE = os.environ["VERIFY_GATE"]
def sh(args, cwd, **kw):
    return subprocess.run(args, cwd=cwd, capture_output=True, text=True, timeout=60, **kw)

class HookTest(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp(); self.addCleanup(shutil.rmtree, self.d, True)
        sh(["git", "init", "-q"], self.d)
        sh(["git", "config", "user.email", "t@example.invalid"], self.d); sh(["git", "config", "user.name", "t"], self.d)
        g = Path(self.d, ".claude/skills/god-verify/scripts"); g.mkdir(parents=True)
        shutil.copy(GATE, g / "verify_gate.py")
        Path(self.d, "a.txt").write_text("1\n")
        self.hook = Path(self.d, ".git/hooks/pre-commit")
    def install(self, *a): return sh(["bash", HOOKS, *a], self.d)
    def commit(self, msg="m"):
        sh(["git", "add", "-A"], self.d); return sh(["git", "commit", "-q", "-m", msg], self.d)
    def gate(self, *a): return sh(["python3", "-B", "-I", str(Path(self.d, ".claude/skills/god-verify/scripts/verify_gate.py")), "--root", self.d, "--state", str(Path(self.d, ".verify-state.json")), *a], self.d)

    def evid(self):
        self.gate("begin"); return self.gate("evidence", "tests", "0", "--cmd", "python3 -m unittest", "--failures", "0", "--summary", "ok")

    def test_install_creates_executable_hook(self):
        r = self.install(); self.assertEqual(r.returncode, 0, r.stderr)
        self.assertTrue(self.hook.exists() and os.access(self.hook, os.X_OK))
    def test_no_state_allows_commit(self):
        self.install(); self.assertEqual(self.commit().returncode, 0)
    def test_state_without_evidence_blocks(self):
        self.install(); self.assertEqual(self.gate("plan", "tests").returncode, 0)
        r = self.commit(); self.assertNotEqual(r.returncode, 0)
    def test_fresh_evidence_allows(self):
        self.install(); self.gate("plan", "tests")
        sh(["git", "add", "-A"], self.d)
        e = self.evid(); self.assertEqual(e.returncode, 0, e.stdout + e.stderr)
        r = self.commit(); self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
    def test_change_after_evidence_blocks(self):
        self.install(); self.gate("plan", "tests")
        self.evid()
        Path(self.d, "a.txt").write_text("2\n")
        self.assertNotEqual(self.commit().returncode, 0)
    def test_missing_gate_blocks_when_state_active(self):
        self.install(); self.gate("plan", "tests")
        shutil.rmtree(Path(self.d, ".claude"))
        self.assertNotEqual(self.commit().returncode, 0)
    def test_foreign_hook_untouched_without_force(self):
        self.hook.parent.mkdir(parents=True, exist_ok=True); self.hook.write_text("#!/bin/sh\necho fremd\n")
        r = self.install(); self.assertNotEqual(r.returncode, 0)
        self.assertEqual(self.hook.read_text(), "#!/bin/sh\necho fremd\n")
    def test_force_backs_up_foreign_hook(self):
        self.hook.parent.mkdir(parents=True, exist_ok=True); self.hook.write_text("#!/bin/sh\necho fremd\n")
        r = self.install("--force"); self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(Path(str(self.hook) + ".bak").read_text(), "#!/bin/sh\necho fremd\n")
    def test_idempotent(self):
        self.install(); a = self.hook.read_text(); r = self.install()
        self.assertEqual(r.returncode, 0); self.assertEqual(self.hook.read_text(), a)
    def test_uninstall_removes_only_own_hook(self):
        self.install(); self.assertEqual(self.install("--uninstall").returncode, 0); self.assertFalse(self.hook.exists())
        self.hook.write_text("#!/bin/sh\necho fremd\n")
        self.install("--uninstall"); self.assertTrue(self.hook.exists())
    def test_outside_repo_fails(self):
        r = sh(["bash", HOOKS], tempfile.gettempdir()); self.assertNotEqual(r.returncode, 0)
if __name__ == "__main__": unittest.main()
