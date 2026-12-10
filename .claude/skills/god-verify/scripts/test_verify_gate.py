import contextlib, io, json, os, tempfile, threading, time, unittest
from pathlib import Path
import os as _os, sys as _sys
_sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
import verify_gate

class Robust:
    """Gemeinsame Robustheitstests. Erwartet: self.mod, self.state, self.run_cmd(*args), self.simple(text='x'),
    self.read_cmd (Argumente eines lesenden Befehls, der den Zustand validiert), self.tmp."""
    def test_robust_corrupt_state_not_overwritten(self):
        Path(self.state).parent.mkdir(parents=True, exist_ok=True); Path(self.state).write_text("{kaputt", encoding="utf-8")
        self.assertEqual(self.simple()[0], 2); self.assertEqual(Path(self.state).read_text(encoding="utf-8"), "{kaputt")
    def test_robust_deeply_nested_state(self):
        Path(self.state).parent.mkdir(parents=True, exist_ok=True); Path(self.state).write_text("[" * 100000, encoding="utf-8")
        self.assertEqual(self.run_cmd(*self.read_cmd)[0], 2)
    def test_robust_incomplete_state(self):
        Path(self.state).parent.mkdir(parents=True, exist_ok=True); Path(self.state).write_text('{"events":[]}', encoding="utf-8")
        self.assertEqual(self.run_cmd(*self.read_cmd)[0], 2)
    def test_robust_state_without_events_is_invalid(self):
        self.simple(); s = json.loads(Path(self.state).read_text(encoding="utf-8")); s.pop("events")
        Path(self.state).write_text(json.dumps(s), encoding="utf-8"); self.assertEqual(self.run_cmd(*self.read_cmd)[0], 2)
    def test_robust_state_directory_created(self):
        self.state = str(Path(self.tmp.name) / "a" / "b" / "s.json"); self.assertEqual(self.simple()[0], 0); self.assertTrue(Path(self.state).exists())
    def test_robust_stale_lock_removed(self):
        Path(self.state).parent.mkdir(parents=True, exist_ok=True); lock = self.state + ".lock"; Path(lock).write_text("")
        old = time.time() - 8; os.utime(lock, (old, old)); self.assertEqual(self.simple()[0], 0); self.assertFalse(Path(lock).exists())
    def test_robust_fresh_lock_times_out(self):
        Path(self.state).parent.mkdir(parents=True, exist_ok=True); Path(self.state + ".lock").write_text("")
        old = self.mod.LOCK_TRIES; self.mod.LOCK_TRIES = 3
        try: rc, out = self.simple()
        finally: self.mod.LOCK_TRIES = old
        self.assertEqual(rc, 2); self.assertIn("Sperrdatei", out)
    def test_robust_reset_and_directory_path(self):
        self.simple(); self.assertEqual(self.run_cmd("reset")[0], 0); self.assertFalse(Path(self.state).exists())
        os.mkdir(self.state); self.assertEqual(self.run_cmd("reset")[0], 2)
    def test_robust_reset_of_corrupt_state_needs_force(self):
        Path(self.state).parent.mkdir(parents=True, exist_ok=True); Path(self.state).write_text("{kaputt", encoding="utf-8")
        rc, out = self.run_cmd("reset"); self.assertEqual(rc, 1); self.assertIn("--force", out); self.assertTrue(Path(self.state).exists())
        self.assertEqual(self.run_cmd("reset", "--force")[0], 0); self.assertFalse(Path(self.state).exists())
    def test_robust_reset_of_valid_json_with_events_list_works(self):
        Path(self.state).parent.mkdir(parents=True, exist_ok=True); Path(self.state).write_text('{"events": [], "kaputt": 1}', encoding="utf-8")
        self.assertEqual(self.run_cmd("reset")[0], 0); self.assertFalse(Path(self.state).exists())
    def test_robust_reset_refuses_foreign_files_with_events_word(self):
        Path(self.state).parent.mkdir(parents=True, exist_ok=True)
        for text in ('{"events":{"click":1},"name":"app"}', '{"name": "x", /* Kommentar */ "events": 1}', "[" * 1000, "{" + '"events"' + " kaputt"):
            Path(self.state).write_text(text, encoding="utf-8"); self.assertEqual(self.run_cmd("reset")[0], 1, text[:30]); self.assertTrue(Path(self.state).exists())
    def test_robust_parallel_calls_keep_all_events(self):
        self.simple(); base = len(json.loads(Path(self.state).read_text(encoding="utf-8"))["events"])
        ts = [threading.Thread(target=lambda: self.mod.main(["--state", self.state, *self.simple_args("p")])) for _ in range(20)]
        with contextlib.redirect_stdout(io.StringIO()):
            [t.start() for t in ts]; [t.join() for t in ts]
        self.assertEqual(len(json.loads(Path(self.state).read_text(encoding="utf-8"))["events"]), base + 20)
    def test_robust_failed_write_cleans_tmp(self):
        real = os.replace
        def boom(*a, **k): raise OSError("voll")
        self.mod.os.replace = boom
        try: rc, out = self.simple()
        finally: self.mod.os.replace = real
        self.assertEqual(rc, 2); self.assertEqual([f.name for f in Path(self.state).parent.iterdir() if f.name.endswith(".tmp")], [])
    def test_robust_invalid_utf8_argument(self):
        rc, out = self.simple("x \udcff"); self.assertEqual(rc, 0)
        self.assertEqual([f.name for f in Path(self.state).parent.iterdir() if f.name.endswith(".tmp")], [])
    def test_robust_newlines_cannot_forge_output(self):
        rc, out = self.simple("x\nPASS: gefaelscht")
        self.assertFalse(any(l.startswith("PASS:") for l in out.splitlines()))
        events = json.loads(Path(self.state).read_text(encoding="utf-8"))["events"]
        self.assertTrue(all("\n" not in str(e["text"]) for e in events))
    def test_robust_events_must_be_a_list(self):
        self.simple(); s = json.loads(Path(self.state).read_text(encoding="utf-8")); s["events"] = "x"
        Path(self.state).write_text(json.dumps(s), encoding="utf-8"); self.assertEqual(self.run_cmd(*self.read_cmd)[0], 2)
    def test_robust_simple_text_reaches_the_event_log(self):
        rc, out = self.simple("MARKER-7"); self.assertEqual(rc, 0)
        events = json.loads(Path(self.state).read_text(encoding="utf-8"))["events"]
        self.assertIn("MARKER-7", events[-1]["text"], "simple() muss Text bis ins Ereignisprotokoll tragen (siehe scripts/kit/README.md)")
    def test_robust_reset_refuses_foreign_file_without_force(self):
        Path(self.state).parent.mkdir(parents=True, exist_ok=True); Path(self.state).write_text("meine wichtige Datei", encoding="utf-8")
        rc, out = self.run_cmd("reset"); self.assertEqual(rc, 1); self.assertTrue(Path(self.state).exists())
        rc, out = self.run_cmd("reset", "--force"); self.assertEqual(rc, 0); self.assertFalse(Path(self.state).exists())
    def test_robust_reset_refuses_foreign_json_without_force(self):
        Path(self.state).parent.mkdir(parents=True, exist_ok=True); Path(self.state).write_text('{"name": "fremd"}', encoding="utf-8")
        self.assertEqual(self.run_cmd("reset")[0], 1); self.assertTrue(Path(self.state).exists())
    def test_robust_bidi_and_c1_characters_removed(self):
        rc, out = self.simple("a\u202eb\u2028c\u0085d\u200be"); self.assertEqual(rc, 0)
        text = json.loads(Path(self.state).read_text(encoding="utf-8"))["events"][-1]["text"]
        for ch in ("\u202e", "\u2028", "\u0085", "\u200b"):
            self.assertNotIn(ch, text); self.assertNotIn(ch, out)
    def test_robust_long_text_is_truncated(self):
        rc, out = self.simple("x" * 10000); self.assertEqual(rc, 0)
        self.assertLess(len(json.loads(Path(self.state).read_text(encoding="utf-8"))["events"][-1]["text"]), 3000)
    def test_robust_num_accepts_only_short_ascii_integers(self):
        import argparse
        self.assertEqual(self.mod.num("-12"), -12); self.assertEqual(self.mod.num("007"), 7)
        for bad in ("\u0663", "1_0", "+3", "3.0", "", "1" * 10, " 3"):
            with self.assertRaises(argparse.ArgumentTypeError): self.mod.num(bad)



class Verify(Robust, unittest.TestCase):
    def setUp(self):
        self.mod = verify_gate
        self.read_cmd = ("status",)
        self.tmp = tempfile.TemporaryDirectory()
        base = Path(self.tmp.name)
        self.root = base / "proj"; self.root.mkdir()
        (self.root / "a.txt").write_text("v1", encoding="utf-8")
        self.state = str(base / "state" / "v.json")
    def tearDown(self):
        self.tmp.cleanup()
    def run_cmd(self, *args, ignore=()):
        argv = ["--state", self.state, "--root", str(self.root)]
        for i in ignore:
            argv += ["--ignore", i]
        out = io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
            rc = verify_gate.main(argv + list(args))
        return rc, out.getvalue()
    def simple_args(self, text="x"):
        return ["req", "add", text]
    def simple(self, text="x"):
        return self.run_cmd(*self.simple_args(text))
    def st(self):
        return json.loads(Path(self.state).read_text(encoding="utf-8"))
    def edit(self, txt="v2"):
        (self.root / "a.txt").write_text(txt, encoding="utf-8")
    def evi(self, *args, **kw):
        rc, out = self.run_cmd("begin", **kw)
        if rc != 0:
            return rc, out
        return self.run_cmd("evidence", *args, **kw)
    def ok_tests(self, **kw):
        return self.evi("tests", "0", "--cmd", "pytest", "--failures", "0", **kw)
    def build_ok(self):
        return self.evi("build", "0", "--cmd", "make")

    # Evidenz
    def test_tests_evidence_ok(self):
        self.assertEqual(self.ok_tests()[0], 0)
    def test_tests_need_failure_count(self):
        rc, out = self.evi("tests", "0", "--cmd", "pytest"); self.assertEqual(rc, 1); self.assertIn("--failures", out)
    def test_lint_needs_failure_count(self):
        self.assertEqual(self.evi("lint", "0", "--cmd", "ruff")[0], 1)
    def test_exit_zero_with_failures_is_failure(self):
        rc, out = self.evi("tests", "0", "--cmd", "pytest", "--failures", "2")
        self.assertEqual(rc, 1); self.assertIn("FEHLSCHLAG", out); self.assertFalse(self.st()["evidence"][-1]["ok"])
    def test_nonzero_exit_with_zero_failures_is_failure(self):
        self.assertEqual(self.evi("tests", "1", "--cmd", "pytest", "--failures", "0")[0], 1)
    def test_build_exit_nonzero_is_failure(self):
        self.assertEqual(self.evi("build", "1", "--cmd", "make")[0], 1)
    def test_negative_failures_rejected(self):
        self.assertEqual(self.evi("tests", "0", "--cmd", "p", "--failures", "-1")[0], 1)
    def test_command_not_found_is_not_evidence(self):
        for code in ("127", "126", "-1"):
            rc, out = self.evi("build", code, "--cmd", "make"); self.assertEqual(rc, 1, code); self.assertIn("nicht ausgefuehrt", out)
        self.assertEqual(self.st()["evidence"], [])
    def test_blank_command_rejected(self):
        self.assertEqual(self.evi("build", "0", "--cmd", "  ")[0], 1)
    def test_command_required(self):
        self.assertEqual(self.evi("build", "0")[0], 2)
    def test_unknown_kind_is_usage_error(self):
        self.assertEqual(self.evi("magic", "0", "--cmd", "x")[0], 2)
    # Aussagen (Gate Function)
    def test_claim_without_evidence_rejected(self):
        rc, out = self.run_cmd("claim", "tests-pass", "Alle Tests bestanden"); self.assertEqual(rc, 1); self.assertIn("Evidenz", out)
    def test_claim_with_fresh_evidence_allowed_and_cites_it(self):
        self.ok_tests(); rc, out = self.run_cmd("claim", "tests-pass", "Alle 34 Tests bestanden")
        self.assertEqual(rc, 0); self.assertIn("Beleg", out); self.assertIn("pytest", out)
    def test_claim_after_edit_is_stale(self):
        self.ok_tests(); self.edit()
        rc, out = self.run_cmd("claim", "tests-pass", "Alle Tests bestanden"); self.assertEqual(rc, 1); self.assertIn("veraltet", out)
    def test_claim_after_failed_latest_evidence_rejected(self):
        self.ok_tests(); self.evi("tests", "1", "--cmd", "pytest", "--failures", "3")
        self.assertEqual(self.run_cmd("claim", "tests-pass", "Tests bestanden")[0], 1)
    def test_claim_needs_matching_kind(self):
        self.build_ok(); self.assertEqual(self.run_cmd("claim", "tests-pass", "Tests bestanden")[0], 1)
    def test_each_simple_claim_maps_to_its_kind(self):
        pairs = {"lint-clean": ("lint", ["--failures", "0"]), "build-ok": ("build", []), "bug-fixed": ("bugfix", [])}
        for claim, (kind, extra) in pairs.items():
            self.assertEqual(self.evi(kind, "0", "--cmd", "x", *extra)[0], 0, kind)
            self.assertEqual(self.run_cmd("claim", claim, "belegt")[0], 0, claim)
    def test_claim_with_hedge_wording_rejected(self):
        self.ok_tests(); rc, out = self.run_cmd("claim", "tests-pass", "Tests sollten jetzt bestehen")
        self.assertEqual(rc, 1); self.assertIn("Formulierung", out)
    def test_unknown_claim_is_usage_error(self):
        self.assertEqual(self.run_cmd("claim", "alles-gut", "x")[0], 2)
    # Formulierungen
    def test_wording_flags_hedges_and_satisfaction(self):
        for t in ("It should work", "probably fine", "seems to pass", "looks correct", "Great! done", "Perfect!", "Done!",
                  "sollte passen", "wahrscheinlich ok", "vermutlich gefixt", "sieht gut aus", "Super!", "Fertig!", "Perfekt!"):
            rc, out = self.run_cmd("wording", t); self.assertEqual(rc, 1, t)
    def test_wording_accepts_evidence_statements(self):
        self.assertEqual(self.run_cmd("wording", "34/34 Tests bestanden, Build Exit 0")[0], 0)
    def test_wording_respects_word_boundaries(self):
        self.assertEqual(self.run_cmd("wording", "shoulder undone superb")[0], 0)
    # Plan, ready, check
    def test_ready_without_plan_rejected(self):
        rc, out = self.run_cmd("claim", "ready", "commit"); self.assertEqual(rc, 1); self.assertIn("Plan fehlt", out)
    def test_plan_rejects_unknown_kind_and_empty(self):
        self.assertEqual(self.run_cmd("plan", "magic")[0], 2); self.assertEqual(self.run_cmd("plan")[0], 2)
    def test_ready_needs_every_planned_kind(self):
        self.run_cmd("plan", "tests", "build"); self.ok_tests()
        rc, out = self.run_cmd("claim", "ready", "commit"); self.assertEqual(rc, 1); self.assertIn("build", out)
        self.build_ok(); self.assertEqual(self.run_cmd("claim", "ready", "Commit bereit, Tests und Build belegt")[0], 0)
    def test_ready_fails_when_one_kind_goes_stale(self):
        self.run_cmd("plan", "tests", "build"); self.ok_tests(); self.build_ok(); self.edit()
        rc, out = self.run_cmd("claim", "ready", "commit"); self.assertEqual(rc, 1); self.assertIn("veraltet", out)
    def test_plan_only_grows_unless_replaced(self):
        self.run_cmd("plan", "tests", "lint", "build"); self.run_cmd("plan", "build")
        self.assertEqual(self.st()["plan"], ["tests", "lint", "build"])
        self.assertEqual(self.run_cmd("plan", "--replace", "build")[0], 0); self.assertEqual(self.st()["plan"], ["build"])
    def test_check_pass_and_fail(self):
        self.assertEqual(self.run_cmd("check")[0], 1)
        self.run_cmd("plan", "build"); self.assertEqual(self.run_cmd("check")[0], 1)
        self.build_ok(); self.assertEqual(self.run_cmd("check")[0], 0)
        self.edit(); rc, out = self.run_cmd("check"); self.assertEqual(rc, 1); self.assertIn("veraltet", out)
    # Rot-Gruen
    def rg(self, step, code, files=("a.txt",)):
        extra = ["--files", *files] if step == "revert-fail" else []
        return self.run_cmd("redgreen", step, code, *extra)
    def test_redgreen_full_sequence_enables_claim(self):
        self.assertEqual(self.rg("pass", "0")[0], 0)
        self.edit("kaputt"); self.assertEqual(self.rg("revert-fail", "1")[0], 0)
        self.edit("v1"); self.assertEqual(self.rg("restore-pass", "0")[0], 0)
        self.assertEqual(self.run_cmd("claim", "regression-ok", "Rot-Gruen belegt")[0], 0)
    def test_redgreen_order_enforced(self):
        rc, out = self.rg("revert-fail", "1"); self.assertEqual(rc, 1); self.assertIn("Reihenfolge", out)
        self.rg("pass", "0"); self.assertEqual(self.rg("restore-pass", "0")[0], 1)
    def test_redgreen_pass_needs_exit_zero(self):
        self.assertEqual(self.rg("pass", "1")[0], 1)
    def test_redgreen_revert_needs_real_change(self):
        self.rg("pass", "0"); rc, out = self.rg("revert-fail", "1"); self.assertEqual(rc, 1); self.assertIn("unveraendert", out)
    def test_redgreen_revert_must_fail(self):
        self.rg("pass", "0"); self.edit("kaputt"); self.assertEqual(self.rg("revert-fail", "0")[0], 1)
    def test_redgreen_revert_rejects_not_found_codes(self):
        self.rg("pass", "0"); self.edit("kaputt")
        for code in ("127", "126", "-1"):
            self.assertEqual(self.rg("revert-fail", code)[0], 1, code)
    def test_redgreen_restore_must_be_identical(self):
        self.rg("pass", "0"); self.edit("kaputt"); self.rg("revert-fail", "1"); self.edit("v3")
        rc, out = self.rg("restore-pass", "0"); self.assertEqual(rc, 1); self.assertIn("nicht identisch", out)
    def test_redgreen_restore_needs_exit_zero(self):
        self.rg("pass", "0"); self.edit("kaputt"); self.rg("revert-fail", "1"); self.edit("v1")
        self.assertEqual(self.rg("restore-pass", "1")[0], 1)
    def test_redgreen_claim_without_sequence_rejected(self):
        self.rg("pass", "0"); self.assertEqual(self.run_cmd("claim", "regression-ok", "belegt")[0], 1)
    def test_redgreen_can_restart_after_completion(self):
        self.rg("pass", "0"); self.edit("kaputt"); self.rg("revert-fail", "1"); self.edit("v1"); self.rg("restore-pass", "0")
        self.assertEqual(self.rg("pass", "0")[0], 0)
    def test_redgreen_stale_after_later_edit(self):
        self.rg("pass", "0"); self.edit("kaputt"); self.rg("revert-fail", "1"); self.edit("v1"); self.rg("restore-pass", "0"); self.edit("v9")
        self.assertEqual(self.run_cmd("claim", "regression-ok", "belegt")[0], 1)
    # Anforderungen
    def test_requirements_flow(self):
        self.assertEqual(self.run_cmd("claim", "requirements-met", "alle")[0], 1)
        self.assertEqual(self.run_cmd("req", "add", "Login funktioniert")[0], 0)
        self.assertEqual(self.run_cmd("req", "add", "Logout funktioniert")[0], 0)
        self.assertEqual(self.run_cmd("req", "done", "1", "manuell geprueft und Test x")[0], 0)
        rc, out = self.run_cmd("claim", "requirements-met", "alle"); self.assertEqual(rc, 1); self.assertIn("offen", out)
        self.run_cmd("req", "done", "2", "Test y"); self.assertEqual(self.run_cmd("claim", "requirements-met", "alle Punkte belegt")[0], 0)
    def test_requirement_done_needs_note_and_valid_index(self):
        self.run_cmd("req", "add", "A")
        rc, out = self.run_cmd("req", "done", "1"); self.assertEqual(rc, 1); self.assertIn("Notiz", out)
        rc, out = self.run_cmd("req", "done", "5", "x"); self.assertEqual(rc, 1); self.assertIn("Index", out)
        self.assertEqual(self.run_cmd("req", "done", "abc", "x")[0], 1)
    def test_requirement_stale_after_edit(self):
        self.run_cmd("req", "add", "A"); self.run_cmd("req", "done", "1", "geprueft"); self.edit()
        rc, out = self.run_cmd("claim", "requirements-met", "alle"); self.assertEqual(rc, 1); self.assertIn("veraltet", out)
    def test_blank_requirement_rejected(self):
        self.assertEqual(self.run_cmd("req", "add", "  ")[0], 1)
    # Agent-Delegation
    def test_agent_diff_needs_delegation(self):
        rc, out = self.run_cmd("agent-diff", "2", "--cmd", "git diff --stat"); self.assertEqual(rc, 1); self.assertIn("Delegation", out)
    def test_agent_diff_empty_rejected(self):
        self.run_cmd("delegate", "Agent baut X"); self.edit()
        rc, out = self.run_cmd("agent-diff", "0", "--cmd", "git diff --stat"); self.assertEqual(rc, 1); self.assertIn("Diff leer", out)
    def test_agent_diff_without_tree_change_rejected(self):
        self.run_cmd("delegate", "Agent baut X")
        rc, out = self.run_cmd("agent-diff", "3", "--cmd", "git diff --stat"); self.assertEqual(rc, 1); self.assertIn("unveraendert", out)
    def test_agent_done_after_real_change(self):
        self.run_cmd("delegate", "Agent baut X"); self.edit()
        self.assertEqual(self.run_cmd("agent-diff", "1", "--cmd", "git diff --stat")[0], 0)
        self.assertEqual(self.run_cmd("claim", "agent-done", "Diff geprueft, 1 Datei geaendert")[0], 0)
    def test_agent_done_stale_after_further_edit(self):
        self.run_cmd("delegate", "A"); self.edit(); self.run_cmd("agent-diff", "1", "--cmd", "d"); self.edit("v3")
        self.assertEqual(self.run_cmd("claim", "agent-done", "belegt")[0], 1)
    def test_agent_claim_without_diff_rejected(self):
        self.run_cmd("delegate", "A"); self.edit(); self.assertEqual(self.run_cmd("claim", "agent-done", "belegt")[0], 1)
    # Arbeitsbaum-Hash
    def test_hash_ignores_state_git_cache_dirs(self):
        self.build_ok()
        (self.root / ".verify-state.json").write_text("x"); (self.root / ".tdd-state.json.lock").write_text("x")
        (self.root / ".git").mkdir(); (self.root / ".git" / "HEAD").write_text("x")
        (self.root / "__pycache__").mkdir(); (self.root / "__pycache__" / "m.pyc").write_text("x")
        (self.root / "node_modules").mkdir(); (self.root / "node_modules" / "m.js").write_text("x")
        self.assertEqual(self.run_cmd("claim", "build-ok", "Build Exit 0")[0], 0)
    def test_hash_detects_new_deleted_renamed_files(self):
        for change in (lambda: (self.root / "b.txt").write_text("n"),
                       lambda: (self.root / "a.txt").unlink(),
                       lambda: (self.root / "a.txt").rename(self.root / "c.txt")):
            self.tearDown(); self.setUp(); self.build_ok(); change()
            self.assertEqual(self.run_cmd("claim", "build-ok", "x")[0], 1)
    def test_hash_detects_change_in_subdirectory(self):
        (self.root / "d").mkdir(); (self.root / "d" / "x.txt").write_text("1"); self.build_ok()
        (self.root / "d" / "x.txt").write_text("2"); self.assertEqual(self.run_cmd("claim", "build-ok", "x")[0], 1)
    def test_ignore_pattern_is_honoured(self):
        self.evi("build", "0", "--cmd", "make", ignore=["*.log"])
        (self.root / "x.log").write_text("noise")
        self.assertEqual(self.run_cmd("claim", "build-ok", "ok", ignore=["*.log"])[0], 0)
        self.assertEqual(self.run_cmd("claim", "build-ok", "ok")[0], 1)
    def test_symlink_loop_does_not_hang_and_is_hashed(self):
        os.symlink(str(self.root), str(self.root / "loop")); self.assertEqual(self.build_ok()[0], 0)
    def test_symlink_target_change_detected(self):
        os.symlink("a.txt", str(self.root / "ln")); self.build_ok()
        os.unlink(str(self.root / "ln")); os.symlink("zzz", str(self.root / "ln"))
        self.assertEqual(self.run_cmd("claim", "build-ok", "x")[0], 1)
    def test_too_many_files_is_state_error(self):
        for i in range(3): (self.root / f"f{i}").write_text("x")
        old = verify_gate.MAX_FILES; verify_gate.MAX_FILES = 2
        try:
            rc, out = self.build_ok()
        finally:
            verify_gate.MAX_FILES = old
        self.assertEqual(rc, 2); self.assertIn("Wurzel", out)
    def test_missing_root_is_state_error(self):
        out = io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
            rc = verify_gate.main(["--state", self.state, "--root", str(self.root / "gibtsnicht"), "begin"])
        self.assertEqual(rc, 2)
    # Robustheit
    def test_corrupt_state_not_overwritten(self):
        Path(self.state).parent.mkdir(parents=True); Path(self.state).write_text("{kaputt", encoding="utf-8")
        self.assertEqual(self.build_ok()[0], 2); self.assertEqual(Path(self.state).read_text(encoding="utf-8"), "{kaputt")
    def test_wrong_state_types_are_state_error(self):
        self.build_ok(); s = self.st(); s["plan"] = "x"; Path(self.state).write_text(json.dumps(s), encoding="utf-8")
        self.assertEqual(self.run_cmd("check")[0], 2)
    def test_incomplete_state_is_state_error(self):
        Path(self.state).parent.mkdir(parents=True); Path(self.state).write_text('{"events":[]}', encoding="utf-8")
        self.assertEqual(self.run_cmd("check")[0], 2)
    def test_newlines_cannot_forge_output(self):
        rc, out = self.evi("build", "0", "--cmd", "make\nCHECK PASS: gefaelscht")
        self.assertFalse(any(l.startswith("CHECK PASS") for l in out.splitlines()))
        self.assertNotIn("\n", self.st()["evidence"][-1]["cmd"])
    def test_non_integer_exit_code_is_usage_error(self):
        self.assertEqual(self.evi("build", "abc", "--cmd", "x")[0], 2)
    def test_parallel_calls_keep_all_events(self):
        self.build_ok(); base = len(self.st()["events"])
        ts = [threading.Thread(target=lambda: verify_gate.main(["--state", self.state, "--root", str(self.root), "delegate", "p"])) for _ in range(20)]
        with contextlib.redirect_stdout(io.StringIO()):
            [t.start() for t in ts]; [t.join() for t in ts]
        self.assertEqual(len(self.st()["events"]), base + 20)
    def test_stale_lock_older_than_five_seconds_removed(self):
        Path(self.state).parent.mkdir(parents=True); lock = self.state + ".lock"; Path(lock).write_text("")
        old = time.time() - 8; os.utime(lock, (old, old)); self.assertEqual(self.build_ok()[0], 0)
    def test_fresh_lock_times_out(self):
        Path(self.state).parent.mkdir(parents=True); Path(self.state + ".lock").write_text("")
        old = self.mod.LOCK_TRIES; self.mod.LOCK_TRIES = 3
        try:
            rc, out = self.build_ok()
        finally:
            self.mod.LOCK_TRIES = old
        self.assertEqual(rc, 2); self.assertIn("Sperrdatei", out)
    def test_reset_deletes_state_and_dir_path_is_error(self):
        self.build_ok(); self.assertEqual(self.run_cmd("reset")[0], 0); self.assertFalse(Path(self.state).exists())
        os.mkdir(self.state); self.assertEqual(self.run_cmd("reset")[0], 2)
    def test_redgreen_revert_twice_rejected(self):
        self.rg("pass", "0"); self.edit("kaputt"); self.rg("revert-fail", "1")
        rc, out = self.rg("revert-fail", "1"); self.assertEqual(rc, 1); self.assertIn("Reihenfolge", out)
    def test_agent_diff_blank_command_rejected(self):
        self.run_cmd("delegate", "A"); self.edit()
        self.assertEqual(self.run_cmd("agent-diff", "1", "--cmd", "  ")[0], 1)
    def test_state_file_inside_root_with_custom_name_is_ignored(self):
        self.state = str(self.root / "custom-state.json"); self.build_ok()
        self.assertEqual(self.run_cmd("claim", "build-ok", "Build Exit 0")[0], 0)
    def test_symlink_retarget_to_identical_content_detected(self):
        (self.root / "b.txt").write_text("v1", encoding="utf-8")
        os.symlink("a.txt", str(self.root / "ln")); self.build_ok()
        os.unlink(str(self.root / "ln")); os.symlink("b.txt", str(self.root / "ln"))
        self.assertEqual(self.run_cmd("claim", "build-ok", "x")[0], 1)
    def test_plan_deduplicates_kinds(self):
        self.run_cmd("plan", "tests", "tests", "build"); self.assertEqual(self.st()["plan"], ["tests", "build"])
    def test_ready_cites_every_planned_kind(self):
        self.run_cmd("plan", "tests", "build"); self.ok_tests(); self.build_ok()
        rc, out = self.run_cmd("claim", "ready", "bereit"); self.assertIn("tests:", out); self.assertIn("build:", out)
    def test_claim_cites_failure_count(self):
        self.ok_tests(); rc, out = self.run_cmd("claim", "tests-pass", "belegt"); self.assertIn("Fehlschlaege 0", out)
    def test_latest_evidence_wins_over_older_good_one(self):
        self.ok_tests(); self.edit(); self.evi("tests", "1", "--cmd", "pytest", "--failures", "1")
        self.edit("v3"); self.ok_tests()
        self.assertEqual(self.run_cmd("claim", "tests-pass", "belegt")[0], 0)
    def test_negative_failures_rejected_not_recorded(self):
        rc, out = self.evi("tests", "0", "--cmd", "p", "--failures", "-1")
        self.assertEqual(rc, 1); self.assertIn("negativ", out); self.assertEqual(self.st()["evidence"], [])
    def test_wording_respects_word_start(self):
        self.assertEqual(self.run_cmd("wording", "reshould tooprobably unseems")[0], 0)
    # Audit-Befund 1: Messpunkt vor dem Befehl
    def test_evidence_needs_begin_first(self):
        rc, out = self.run_cmd("evidence", "build", "0", "--cmd", "make"); self.assertEqual(rc, 1); self.assertIn("Messpunkt", out)
    def test_evidence_rejected_when_tree_changed_since_begin(self):
        self.run_cmd("begin"); self.edit()
        rc, out = self.run_cmd("evidence", "tests", "0", "--cmd", "pytest", "--failures", "0")
        self.assertEqual(rc, 1); self.assertIn("seit 'begin'", out); self.assertEqual(self.st()["evidence"], [])
    def test_one_begin_serves_several_evidences(self):
        self.run_cmd("begin")
        self.assertEqual(self.run_cmd("evidence", "tests", "0", "--cmd", "pytest", "--failures", "0")[0], 0)
        self.assertEqual(self.run_cmd("evidence", "build", "0", "--cmd", "make")[0], 0)
    def test_edit_after_evidence_requires_new_begin(self):
        self.run_cmd("begin"); self.run_cmd("evidence", "build", "0", "--cmd", "make"); self.edit()
        self.assertEqual(self.run_cmd("evidence", "tests", "0", "--cmd", "pytest", "--failures", "0")[0], 1)
        self.assertEqual(self.evi("tests", "0", "--cmd", "pytest", "--failures", "0")[0], 0)
    # Audit-Befund 2: neue Delegation verwirft alte Agent-Evidenz
    def test_new_delegation_discards_old_agent_evidence(self):
        self.run_cmd("delegate", "A"); self.edit(); self.run_cmd("agent-diff", "1", "--cmd", "d")
        self.assertEqual(self.run_cmd("claim", "agent-done", "belegt")[0], 0)
        self.run_cmd("delegate", "B")
        self.assertEqual(self.run_cmd("claim", "agent-done", "belegt")[0], 1)
    # Audit-Befund 5: Zustandsdateien exakt, nicht per Praefix
    def test_state_file_prefix_does_not_hide_source_files(self):
        self.state = str(self.root / "s"); (self.root / "src").mkdir(); (self.root / "src" / "m.py").write_text("1")
        self.evi("build", "0", "--cmd", "make"); (self.root / "src" / "m.py").write_text("2")
        self.assertEqual(self.run_cmd("claim", "build-ok", "Build Exit 0")[0], 1)
    def test_lookalike_state_names_are_hashed_but_real_ones_ignored(self):
        self.evi("build", "0", "--cmd", "make")
        for name in (".verify-state.json", ".tdd-state.json.lock", ".debug-state.json.12.34.tmp"):
            (self.root / name).write_text("x")
        self.assertEqual(self.run_cmd("claim", "build-ok", "Build Exit 0")[0], 0)
        (self.root / ".tdd-state.jsonx").write_text("x")
        self.assertEqual(self.run_cmd("claim", "build-ok", "Build Exit 0")[0], 1)
    # Audit-Befund 7: Rot-Gruen nennt die zurueckgenommenen Dateien
    def test_redgreen_revert_must_name_files(self):
        self.rg("pass", "0"); self.edit("kaputt")
        self.assertEqual(self.run_cmd("redgreen", "revert-fail", "1")[0], 2)
    def test_redgreen_change_outside_named_files_rejected(self):
        self.rg("pass", "0"); (self.root / "fremd.txt").write_text("x")
        rc, out = self.rg("revert-fail", "1"); self.assertEqual(rc, 1); self.assertIn("ausserhalb", out); self.assertIn("fremd.txt", out)
    def test_redgreen_named_and_foreign_change_rejected(self):
        self.rg("pass", "0"); self.edit("kaputt"); (self.root / "fremd.txt").write_text("x")
        self.assertEqual(self.rg("revert-fail", "1")[0], 1)
    def test_redgreen_file_names_are_normalised(self):
        self.rg("pass", "0"); self.edit("kaputt")
        self.assertEqual(self.rg("revert-fail", "1", files=("./a.txt",))[0], 0)
    def test_redgreen_deleted_named_file_counts_as_change(self):
        self.rg("pass", "0"); (self.root / "a.txt").unlink()
        self.assertEqual(self.rg("revert-fail", "1")[0], 0)
    # Audit-Befund 8: Formulierungen
    def test_wording_catches_typographic_apostrophe_and_variants(self):
        for t in ("I\u2019m confident", "Great job!", "Perfect !", "sieht super aus", "looks great"):
            self.assertEqual(self.run_cmd("wording", t)[0], 1, t)
    def test_wording_still_accepts_plain_statements(self):
        for t in ("Tests 34/34 bestanden!", "Super-User Test bestanden", "Perfect match in 3 Dateien belegt"):
            self.assertEqual(self.run_cmd("wording", t)[0], 0, t)
    # Audit-Befund 9: Robustheit
    def test_invalid_utf8_in_arguments_does_not_crash_or_leave_tmp(self):
        self.run_cmd("begin"); rc, out = self.run_cmd("evidence", "build", "0", "--cmd", "make \udcff")
        self.assertEqual(rc, 0)
        self.assertEqual([f.name for f in Path(self.state).parent.iterdir() if f.name.endswith(".tmp")], [])
    def test_failed_write_cleans_tmp_and_returns_error(self):
        self.run_cmd("begin")
        real = os.replace
        def boom(*a, **k): raise OSError("voll")
        verify_gate.os.replace = boom
        try:
            rc, out = self.run_cmd("evidence", "build", "0", "--cmd", "make")
        finally:
            verify_gate.os.replace = real
        self.assertEqual(rc, 2)
        self.assertEqual([f.name for f in Path(self.state).parent.iterdir() if f.name.endswith(".tmp")], [])
    def test_deeply_nested_state_is_state_error(self):
        Path(self.state).parent.mkdir(parents=True); Path(self.state).write_text("[" * 100000, encoding="utf-8")
        self.assertEqual(self.run_cmd("check")[0], 2)
    @unittest.skipUnless(hasattr(os, "mkfifo"), "mkfifo fehlt")
    def test_fifo_in_root_does_not_block_hashing(self):
        os.mkfifo(str(self.root / "pipe")); res = []
        t = threading.Thread(target=lambda: res.append(self.run_cmd("begin"))); t.daemon = True; t.start(); t.join(5)
        self.assertFalse(t.is_alive(), "Hashen blockiert an FIFO"); self.assertEqual(res[0][0], 0)
    def test_hashing_refreshes_lock_heartbeat(self):
        for i in range(1100): (self.root / f"f{i}").write_text("x")
        calls = []
        verify_gate.Tree(str(self.root), [], self.state, beat=lambda: calls.append(1)).hash()
        self.assertGreaterEqual(len(calls), 2)
    # Befund 6: Umfang sichtbar
    def test_claim_reports_scope(self):
        self.evi("build", "0", "--cmd", "make"); rc, out = self.run_cmd("claim", "build-ok", "Build Exit 0", ignore=["*.log"])
        self.assertIn("Umfang", out); self.assertIn("Dateien", out)
    def test_check_reports_scope(self):
        self.run_cmd("plan", "build"); self.evi("build", "0", "--cmd", "make")
        rc, out = self.run_cmd("check"); self.assertEqual(rc, 0); self.assertIn("Umfang", out)
    def test_wrong_pending_and_redgreen_types_are_state_error(self):
        self.evi("build", "0", "--cmd", "make"); base = self.st()
        for key, bad in (("pending", {"hash": 1}), ("redgreen", {"step": 1, "h1": "x", "files": {"a": 1}}),
                         ("redgreen", {"step": 1, "h1": "x"})):
            s = json.loads(json.dumps(base)); s[key] = bad; Path(self.state).write_text(json.dumps(s), encoding="utf-8")
            self.assertEqual(self.run_cmd("check")[0], 2, key)
    def test_main_wires_heartbeat_to_lock(self):
        for i in range(1100): (self.root / f"f{i}").write_text("x")
        calls = []; real = verify_gate.touch; verify_gate.touch = lambda p: calls.append(p)
        try:
            self.assertEqual(self.run_cmd("begin")[0], 0)
        finally:
            verify_gate.touch = real
        self.assertGreaterEqual(len(calls), 2); self.assertTrue(all(c.endswith(".lock") for c in calls))
    def test_status_reports_counts(self):
        self.build_ok(); rc, out = self.run_cmd("status"); self.assertEqual(rc, 0); self.assertIn("evidence=1", out)
    # Haertung durch Mutationspruefung
    def ev_after(self, change, ignore=(), argv_root=None):
        self.assertEqual(self.run_cmd("begin", ignore=ignore)[0], 0); change()
        return self.run_cmd("evidence", "build", "0", "--cmd", "make", ignore=ignore)[0]
    def test_ignore_patterns_match_path_or_name_or_directory(self):
        (self.root / "sub").mkdir(); (self.root / "sub/y.tmpfile").write_text("1"); (self.root / "sub/skip.txt").write_text("1")
        (self.root / "ign").mkdir(); (self.root / "ign/f.txt").write_text("1")
        w = lambda p: (lambda: (self.root / p).write_text("2"))
        for pat, f in (("sub/skip.txt", "sub/skip.txt"), ("y.tmpfile", "sub/y.tmpfile"), ("ign", "ign/f.txt")):
            self.assertEqual(self.ev_after(w(f), ignore=[pat]), 0, pat)
            self.assertEqual(self.ev_after(w(f).__call__ if False else (lambda f=f: (self.root / f).write_text("3"))), 1, pat)
    def test_state_tmp_files_inside_root_are_not_hashed(self):
        base = Path(self.state).parent; argv = ["--state", self.state, "--root", str(base)]
        def run(*a):
            with contextlib.redirect_stdout(io.StringIO()): return verify_gate.main(argv + list(a))
        self.assertEqual(run("begin"), 0); Path(self.state + ".9.9.tmp").write_text("x")
        self.assertEqual(run("evidence", "build", "0", "--cmd", "make"), 0)
    def test_symlink_to_directory_counts_by_target(self):
        (self.root / "d1").mkdir(); (self.root / "d2").mkdir(); os.symlink(self.root / "d1", self.root / "lnk")
        def retarget(): os.unlink(self.root / "lnk"); os.symlink(self.root / "d2", self.root / "lnk")
        self.assertEqual(self.ev_after(retarget), 1)
    def test_special_files_are_not_read_and_not_time_sensitive(self):
        os.mkfifo(self.root / "pipe")
        self.assertEqual(self.ev_after(lambda: os.utime(self.root / "pipe", (1, 1), follow_symlinks=False)), 0)
    def test_unreadable_file_hashes_differently_from_empty_file(self):
        (self.root / "a.txt").write_text("")
        t1 = verify_gate.Tree(self.root, [], self.state).hash()
        real = open
        def deny(f, *a, **k):
            if str(f).endswith("a.txt"): raise PermissionError("nein")
            return real(f, *a, **k)
        verify_gate.open = deny
        try: t2 = verify_gate.Tree(self.root, [], self.state).hash()
        finally: del verify_gate.open
        self.assertNotEqual(t1, t2)
    def test_hedging_words_are_flagged(self):
        for w in ("ich bin sicher", "sollte", "should", "probably", "I am confident", "sieht gut aus", "looks good"):
            self.assertEqual(self.run_cmd("wording", w)[0], 1, w)
        self.assertEqual(self.run_cmd("wording", "Exit 0, 12 Tests, 0 Fehlschlaege")[0], 0)
    def test_cheers_are_flagged_only_with_exclamation(self):
        self.assertEqual(self.run_cmd("wording", "Perfekt!")[0], 1); self.assertEqual(self.run_cmd("wording", "Done!")[0], 1)
        self.assertEqual(self.run_cmd("wording", "fertig gestellt am Montag")[0], 0)
    def test_plan_accepts_every_kind_including_agent(self):
        self.assertEqual(self.run_cmd("plan", "agent", "bugfix", "requirements", "redgreen")[0], 0)
        self.assertEqual(self.st()["plan"], ["agent", "bugfix", "requirements", "redgreen"])
    def test_claim_is_stored_and_scope_reports_file_count(self):
        self.ok_tests(); rc, out = self.run_cmd("claim", "tests-pass", "Tests laufen: 0 Fehlschlaege")
        self.assertEqual(rc, 0); self.assertEqual(len(self.st()["claims"]), 1); self.assertIn("1 Dateien gehasht", out)
        self.assertIn("pytest", out); self.assertIn("Fehlschlaege 0", out)
    def test_claim_kinds_map_to_their_evidence(self):
        self.build_ok()
        self.assertEqual(self.run_cmd("claim", "tests-pass", "t")[0], 1); self.assertEqual(self.run_cmd("claim", "bug-fixed", "t")[0], 1)
        self.assertEqual(self.run_cmd("claim", "agent-done", "t")[0], 1); self.assertEqual(self.run_cmd("claim", "requirements-met", "t")[0], 1)
    def test_redgreen_cycle_ends_at_step_three(self):
        self.edit("fix"); self.run_cmd("redgreen", "pass", "0"); self.edit("alt")
        self.run_cmd("redgreen", "revert-fail", "1", "--files", "a.txt"); self.edit("fix")
        self.assertEqual(self.run_cmd("redgreen", "restore-pass", "0")[0], 0); self.assertEqual(self.st()["redgreen"]["step"], 3)
    def test_req_done_index_zero_is_rejected(self):
        self.run_cmd("req", "add", "A"); self.assertEqual(self.run_cmd("req", "done", "0", "Beleg")[0], 1)
        self.assertEqual(self.run_cmd("req", "done", "-1", "Beleg")[0], 1); self.assertFalse(self.st()["reqs"][0]["done"])
    def test_status_output_lists_plan_and_counts(self):
        self.run_cmd("plan", "tests"); rc, out = self.run_cmd("status"); self.assertIn("plan=tests", out); self.assertIn("evidence=0", out)
    def test_state_missing_keys_or_bad_types_is_state_error(self):
        self.ok_tests(); base = self.st()
        cases = [("delegate", "DEL"), ("pending", "DEL"), ("redgreen", "DEL"), ("plan", [1]), ("evidence", [{"kind": "tests", "ok": True}]),
                 ("evidence", [{"kind": "tests", "ok": "ja", "hash": "h"}]), ("redgreen", {"step": "1", "h1": "h", "files": {}}),
                 ("redgreen", {"step": 1, "h1": "h", "files": {"a": 1}}), ("delegate", {"hash": 5}), ("pending", {"hash": 5}), ("reqs", [{"done": 1, "hash": "h", "text": "t"}])]
        for key, bad in cases:
            s = json.loads(json.dumps(base))
            if bad == "DEL": s.pop(key)
            else: s[key] = bad
            Path(self.state).write_text(json.dumps(s), encoding="utf-8"); self.assertEqual(self.run_cmd("status")[0], 2, (key, bad))
    def test_numeric_arguments_are_strict_ascii(self):
        for args in (("evidence", "build", "{}", "--cmd", "make"), ("evidence", "tests", "0", "--cmd", "x", "--failures", "{}"),
                     ("redgreen", "pass", "{}"), ("agent-diff", "{}", "--cmd", "git diff")):
            for bad in ("1_0", "\u0663", "+1"):
                self.assertEqual(self.run_cmd(*[x.replace("{}", bad) for x in args])[0], 2, (args[0], bad))

if __name__ == "__main__":
    unittest.main()
