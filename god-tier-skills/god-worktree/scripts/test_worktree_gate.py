import contextlib, io, json, os, tempfile, threading, time, unittest
from pathlib import Path
import os as _os, sys as _sys
_sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
import worktree_gate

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



class Worktree(Robust, unittest.TestCase):
    def setUp(self):
        self.mod = worktree_gate
        self.tmp = tempfile.TemporaryDirectory()
        self.state = str(Path(self.tmp.name) / "w.json")
        self.read_cmd = ("status",)
    def tearDown(self):
        self.tmp.cleanup()
    def run_cmd(self, *args):
        out = io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
            rc = worktree_gate.main(["--state", self.state, *args])
        return rc, out.getvalue()
    def simple_args(self, text="x"):
        return ["detect", "--git-dir", "/r/.git/worktrees/w", "--git-common-dir", "/r/.git", "--branch", text]
    def simple(self, text="x"):
        return self.run_cmd(*self.simple_args(text))
    def st(self):
        return json.loads(Path(self.state).read_text(encoding="utf-8"))
    # Bausteine
    def normal(self, branch="main", sub=None):
        a = ["detect", "--git-dir", "/r/.git", "--git-common-dir", "/r/.git", "--branch", branch]
        if sub: a += ["--superproject", sub]
        return self.run_cmd(*a)
    def linked(self, branch="feature"):
        return self.run_cmd("detect", "--git-dir", "/r/.git/worktrees/w", "--git-common-dir", "/r/.git", "--branch", branch)
    def consent(self, v="granted"):
        return self.run_cmd("consent", v)
    def chosen(self, dot="no", plain="no"):
        return self.run_cmd("dir", "--dot", dot, "--plain", plain)
    def native(self, path="/wt/feat"):
        self.normal(); self.consent(); return self.run_cmd("create", "native", path, "--tool", "EnterWorktree")
    def gitroute(self, branch="feat", ignored="yes"):
        self.normal(); self.consent(); self.chosen(); self.run_cmd("ignored", ignored)
        return self.run_cmd("create", "git", f".worktrees/{branch}", "--branch", branch, "--no-native-tool")
    def setup_done(self):
        return self.run_cmd("setup", "--ran", "Abhaengigkeiten installiert")
    def base_ok(self):
        return self.run_cmd("baseline", "0", "--tests", "34", "--failures", "0")
    def finish_native(self):
        self.native(); self.setup_done(); self.base_ok()
        return self.run_cmd("report", "--path", "/wt/feat", "--feature", "Login")

    # Schritt 0: Erkennung
    def test_detect_normal_repo(self):
        rc, out = self.normal(); self.assertEqual(rc, 0); self.assertEqual(self.st()["detect"]["kind"], "normal-repo"); self.assertIsNone(self.st()["isolation"])
    def test_detect_linked_worktree_is_existing_isolation(self):
        rc, out = self.linked(); self.assertEqual(rc, 0); self.assertEqual(self.st()["isolation"], "existing"); self.assertIn("Bereits isoliert", out)
    def test_detect_linked_on_branch_names_branch(self):
        rc, out = self.linked("feature-x"); self.assertIn("feature-x", out)
    def test_detect_linked_detached_head_needs_branch_at_finish(self):
        rc, out = self.linked(""); self.assertIn("Detached HEAD", out); self.assertIn("Branch", out)
    def test_submodule_is_treated_as_normal_repo(self):
        rc, out = self.run_cmd("detect", "--git-dir", "/r/.git/modules/s", "--git-common-dir", "/r/.git/modules/s2", "--superproject", "/r")
        self.assertEqual(rc, 0); self.assertEqual(self.st()["detect"]["kind"], "submodule"); self.assertIsNone(self.st()["isolation"])
    def test_submodule_guard_beats_differing_dirs(self):
        self.normal(sub="/r"); self.assertEqual(self.st()["detect"]["kind"], "submodule")
    def test_detect_paths_compared_after_normalisation(self):
        rc, out = self.run_cmd("detect", "--git-dir", "/r/./.git/", "--git-common-dir", "/r/.git"); self.assertEqual(self.st()["detect"]["kind"], "normal-repo")
    def test_detect_needs_both_directories(self):
        self.assertEqual(self.run_cmd("detect", "--git-dir", "", "--git-common-dir", "/r/.git")[0], 1)
        self.assertEqual(self.run_cmd("detect", "--git-dir", "/r/.git")[0], 2)
    def test_redetect_before_a_decision_restarts_the_flow(self):
        self.normal(); self.consent(); self.chosen(); self.normal(); s = self.st()
        self.assertIsNone(s["consent"]); self.assertIsNone(s["dir"]); self.assertEqual(s["path"], "")
    def test_steps_before_detect_are_rejected(self):
        for args in (("consent", "granted"), ("dir", "--dot", "no", "--plain", "no"), ("ignored", "yes"), ("create", "native", "/p", "--tool", "EnterWorktree"),
                     ("setup", "--none"), ("baseline", "0", "--tests", "1", "--failures", "0"), ("report", "--path", "/p", "--feature", "F")):
            rc, out = self.run_cmd(*args); self.assertEqual(rc, 1, args); self.assertIn("detect", out)
    # Einwilligung
    def test_consent_values(self):
        self.normal(); self.assertEqual(self.consent("granted")[0], 0); self.assertEqual(self.run_cmd("consent", "vielleicht")[0], 2)
    def test_no_consent_needed_when_already_linked(self):
        self.linked(); rc, out = self.consent(); self.assertEqual(rc, 1); self.assertIn("isoliert", out)
    def test_declined_consent_means_work_in_place(self):
        self.normal(); self.consent("declined"); self.assertEqual(self.st()["isolation"], "in_place")
    def test_declared_preference_counts_as_consent(self):
        self.normal(); self.assertEqual(self.consent("declared")[0], 0); self.assertEqual(self.run_cmd("create", "native", "/p", "--tool", "EnterWorktree")[0], 0)
    def test_create_without_consent_rejected(self):
        self.normal(); rc, out = self.run_cmd("create", "native", "/p", "--tool", "EnterWorktree"); self.assertEqual(rc, 1); self.assertIn("Einwilligung", out)
    # Schritt 1a/1b: Erstellen
    def test_native_create_sets_isolation(self):
        self.native(); s = self.st(); self.assertEqual((s["isolation"], s["mechanism"], s["path"]), ("created", "native", "/wt/feat"))
    def test_native_needs_tool_name_and_path(self):
        self.normal(); self.consent()
        self.assertEqual(self.run_cmd("create", "native", "/p")[0], 2)
        self.assertEqual(self.run_cmd("create", "native", " ", "--tool", "EnterWorktree")[0], 1)
    def test_create_not_allowed_when_already_in_worktree(self):
        self.linked(); rc, out = self.run_cmd("create", "native", "/p", "--tool", "EnterWorktree"); self.assertEqual(rc, 1); self.assertIn("kein weiterer Worktree", out)
    def test_create_not_allowed_after_declined_consent(self):
        self.normal(); self.consent("declined"); self.assertEqual(self.run_cmd("create", "native", "/p", "--tool", "EnterWorktree")[0], 1)
    def test_second_create_rejected(self):
        self.native(); rc, out = self.run_cmd("create", "native", "/q", "--tool", "EnterWorktree"); self.assertEqual(rc, 1); self.assertIn("bereits", out)
    def test_git_fallback_needs_native_attestation(self):
        self.normal(); self.consent(); self.chosen(); self.run_cmd("ignored", "yes")
        rc, out = self.run_cmd("create", "git", ".worktrees/feat", "--branch", "feat"); self.assertEqual(rc, 1); self.assertIn("nativ", out)
    def test_git_fallback_ok(self):
        self.gitroute(); s = self.st(); self.assertEqual((s["isolation"], s["mechanism"]), ("created", "git"))
    def test_git_fallback_needs_directory_choice(self):
        self.normal(); self.consent(); rc, out = self.run_cmd("create", "git", ".worktrees/feat", "--branch", "feat", "--no-native-tool"); self.assertEqual(rc, 1); self.assertIn("Verzeichnis", out)
    def test_git_fallback_needs_ignore_check_for_project_local_dir(self):
        self.normal(); self.consent(); self.chosen()
        rc, out = self.run_cmd("create", "git", ".worktrees/feat", "--branch", "feat", "--no-native-tool"); self.assertEqual(rc, 1); self.assertIn("ignoriert", out)
    def test_git_fallback_blocked_when_dir_not_ignored(self):
        self.normal(); self.consent(); self.chosen(); self.run_cmd("ignored", "no")
        rc, out = self.run_cmd("create", "git", ".worktrees/feat", "--branch", "feat", "--no-native-tool"); self.assertEqual(rc, 1); self.assertIn(".gitignore", out)
    def test_ignore_fixed_unblocks_creation(self):
        self.normal(); self.consent(); self.chosen(); self.run_cmd("ignored", "no")
        self.assertEqual(self.run_cmd("ignore-fixed", "--committed")[0], 0)
        self.assertEqual(self.run_cmd("create", "git", ".worktrees/feat", "--branch", "feat", "--no-native-tool")[0], 0)
    def test_ignore_fixed_needs_commit_flag_and_missing_state(self):
        self.normal(); self.consent(); self.chosen(); self.run_cmd("ignored", "no")
        self.assertEqual(self.run_cmd("ignore-fixed")[0], 2)
        self.run_cmd("ignored", "yes"); rc, out = self.run_cmd("ignore-fixed", "--committed"); self.assertEqual(rc, 1)
    def test_ignored_needs_directory_choice(self):
        self.normal(); self.consent(); self.assertEqual(self.run_cmd("ignored", "yes")[0], 1)
    def test_git_path_must_match_directory_and_branch(self):
        self.normal(); self.consent(); self.chosen(); self.run_cmd("ignored", "yes")
        for path in ("elsewhere/feat", ".worktrees/other", ".worktrees"):
            rc, out = self.run_cmd("create", "git", path, "--branch", "feat", "--no-native-tool"); self.assertEqual(rc, 1, path); self.assertIn("Pfad", out)
    def test_git_branch_name_required(self):
        self.normal(); self.consent(); self.chosen(); self.run_cmd("ignored", "yes")
        self.assertEqual(self.run_cmd("create", "git", ".worktrees/", "--branch", " ", "--no-native-tool")[0], 1)
        self.assertEqual(self.run_cmd("create", "git", ".worktrees/x", "--no-native-tool")[0], 2)
    def test_sandbox_denial_means_work_in_place(self):
        self.normal(); self.consent(); self.chosen(); self.run_cmd("ignored", "yes")
        rc, out = self.run_cmd("sandbox-denied", "--no-native-tool"); self.assertEqual(rc, 0); self.assertIn("Sandbox", out)
        s = self.st(); self.assertEqual((s["isolation"], s["mechanism"]), ("in_place", "sandbox"))
    def test_sandbox_denial_needs_attempt_context(self):
        self.normal(); self.consent(); self.assertEqual(self.run_cmd("sandbox-denied", "--no-native-tool")[0], 1)
        self.assertEqual(self.run_cmd("sandbox-denied")[0], 2)
    # Verzeichniswahl
    def test_dir_priority(self):
        self.normal(); self.consent()
        self.run_cmd("dir", "--declared", "/pref/wt"); self.assertEqual(self.st()["dir"]["path"], "/pref/wt")
        self.run_cmd("dir", "--dot", "yes", "--plain", "yes"); self.assertEqual(self.st()["dir"]["path"], ".worktrees")
        self.run_cmd("dir", "--dot", "no", "--plain", "yes"); self.assertEqual(self.st()["dir"]["path"], "worktrees")
        self.run_cmd("dir", "--dot", "no", "--plain", "no"); self.assertEqual(self.st()["dir"]["path"], ".worktrees")
    def test_declared_beats_existing_directories(self):
        self.normal(); self.consent(); self.run_cmd("dir", "--declared", "custom", "--dot", "yes", "--plain", "yes"); self.assertEqual(self.st()["dir"]["path"], "custom")
    def test_dir_needs_facts_or_declaration(self):
        self.normal(); self.consent(); rc, out = self.run_cmd("dir"); self.assertEqual(rc, 1)
        self.assertEqual(self.run_cmd("dir", "--dot", "yes")[0], 1)
    def test_dir_value_must_be_yes_or_no(self):
        self.normal(); self.consent(); self.assertEqual(self.run_cmd("dir", "--dot", "ja", "--plain", "no")[0], 2)
    def test_dir_needs_consent(self):
        self.normal(); self.assertEqual(self.chosen()[0], 1)
    def test_dir_not_needed_when_isolated(self):
        self.linked(); self.assertEqual(self.chosen()[0], 1)
    def test_outside_repo_dir_needs_no_ignore_check(self):
        self.normal(); self.consent(); self.assertEqual(self.run_cmd("dir", "--declared", "/data/wts", "--outside-repo")[0], 0)
        self.assertEqual(self.run_cmd("create", "git", "/data/wts/feat", "--branch", "feat", "--no-native-tool")[0], 0)
    def test_outside_flag_needs_declaration(self):
        self.normal(); self.consent(); self.assertEqual(self.run_cmd("dir", "--dot", "no", "--plain", "no", "--outside-repo")[0], 1)
    # Schritt 2: Setup
    def test_setup_needs_isolation_decision(self):
        self.normal(); rc, out = self.run_cmd("setup", "--none"); self.assertEqual(rc, 1); self.assertIn("Isolation", out)
    def test_setup_after_each_isolation_kind(self):
        self.linked(); self.assertEqual(self.setup_done()[0], 0)
        self.tearDown(); self.setUp(); self.native(); self.assertEqual(self.setup_done()[0], 0)
        self.tearDown(); self.setUp(); self.normal(); self.consent("declined"); self.assertEqual(self.run_cmd("setup", "--none")[0], 0)
    def test_setup_needs_ran_or_none_exclusively(self):
        self.linked(); self.assertEqual(self.run_cmd("setup")[0], 1)
        self.assertEqual(self.run_cmd("setup", "--none", "--ran", "Abhaengigkeiten installiert")[0], 1)
        self.assertEqual(self.run_cmd("setup", "--ran", " ")[0], 1)
    # Schritt 3: Baseline
    def test_baseline_needs_setup(self):
        self.linked(); rc, out = self.base_ok(); self.assertEqual(rc, 1); self.assertIn("Setup", out)
    def test_baseline_ok(self):
        self.linked(); self.setup_done(); self.assertEqual(self.base_ok()[0], 0); self.assertTrue(self.st()["baseline"]["ok"])
    def test_baseline_failures_recorded_and_flagged(self):
        self.linked(); self.setup_done(); rc, out = self.run_cmd("baseline", "1", "--tests", "34", "--failures", "3")
        self.assertEqual(rc, 1); self.assertIn("Sir", out); self.assertFalse(self.st()["baseline"]["ok"])
    def test_baseline_exit_zero_with_failures_is_failing(self):
        self.linked(); self.setup_done(); self.assertEqual(self.run_cmd("baseline", "0", "--tests", "34", "--failures", "2")[0], 1)
    def test_baseline_nonzero_exit_with_zero_failures_is_failing(self):
        self.linked(); self.setup_done(); self.assertEqual(self.run_cmd("baseline", "2", "--tests", "34", "--failures", "0")[0], 1)
    def test_baseline_zero_tests_is_not_a_baseline(self):
        self.linked(); self.setup_done(); rc, out = self.run_cmd("baseline", "0", "--tests", "0", "--failures", "0"); self.assertEqual(rc, 1); self.assertIn("Tests", out)
    def test_baseline_command_not_found_is_not_evidence(self):
        self.linked(); self.setup_done()
        for code in ("127", "126", "-1"):
            self.assertEqual(self.run_cmd("baseline", code, "--tests", "5", "--failures", "0")[0], 1, code)
        self.assertIsNone(self.st()["baseline"])
    def test_baseline_negative_counts_rejected(self):
        self.linked(); self.setup_done()
        self.assertEqual(self.run_cmd("baseline", "0", "--tests", "-1", "--failures", "0")[0], 1)
        self.assertEqual(self.run_cmd("baseline", "0", "--tests", "5", "--failures", "-1")[0], 1)
    def test_baseline_without_test_suite_needs_reason(self):
        self.linked(); self.setup_done()
        self.assertEqual(self.run_cmd("baseline", "--none", " ")[0], 1)
        self.assertEqual(self.run_cmd("baseline", "--none", "Projekt hat keine Tests")[0], 0); self.assertTrue(self.st()["baseline"]["ok"])
    def test_baseline_usage_errors(self):
        self.linked(); self.setup_done(); self.assertEqual(self.run_cmd("baseline")[0], 2); self.assertEqual(self.run_cmd("baseline", "abc", "--tests", "1", "--failures", "0")[0], 2)
    # Entscheidung bei roter Baseline
    def red(self):
        self.linked(); self.setup_done(); self.run_cmd("baseline", "1", "--tests", "34", "--failures", "3")
    def test_decision_requires_failing_baseline(self):
        self.linked(); self.setup_done(); self.base_ok(); self.assertEqual(self.run_cmd("decision", "proceed", "Sir:", "weiter")[0], 1)
    def test_decision_requires_text_from_sir(self):
        self.red(); self.assertEqual(self.run_cmd("decision", "proceed", " ")[0], 1); self.assertEqual(self.run_cmd("decision", "proceed")[0], 2)
    def test_decision_values(self):
        self.red(); self.assertEqual(self.run_cmd("decision", "vielleicht", "text")[0], 2)
    def test_decision_proceed_recorded(self):
        self.red(); self.assertEqual(self.run_cmd("decision", "proceed", "Sir", "sagt", "weiter")[0], 0); self.assertEqual(self.st()["baseline"]["decision"], "proceed")
    def test_new_baseline_resets_decision(self):
        self.red(); self.run_cmd("decision", "proceed", "Sir", "ja"); self.run_cmd("baseline", "1", "--tests", "34", "--failures", "2")
        self.assertEqual(self.st()["baseline"]["decision"], "")
    # Abschlusswege des Berichts (jeder einzeln)
    def test_report_path_existing_worktree(self):
        self.linked(); self.setup_done(); self.base_ok()
        rc, out = self.run_cmd("report", "--path", "/r/wt", "--feature", "Login"); self.assertEqual(rc, 0, out)
        self.assertIn("Worktree bereit unter /r/wt", out); self.assertIn("34 Tests, 0 Fehlschlaege", out); self.assertIn("Login", out); self.assertTrue(self.st()["ready"])
    def test_report_path_native_created(self):
        rc, out = self.finish_native(); self.assertEqual(rc, 0, out); self.assertIn("/wt/feat", out)
    def test_report_path_git_created(self):
        self.gitroute(); self.setup_done(); self.base_ok()
        rc, out = self.run_cmd("report", "--path", ".worktrees/feat", "--feature", "Login"); self.assertEqual(rc, 0, out)
    def test_report_path_in_place_after_declined_consent(self):
        self.normal(); self.consent("declined"); self.run_cmd("setup", "--none"); self.base_ok()
        rc, out = self.run_cmd("report", "--path", "/r", "--feature", "Login"); self.assertEqual(rc, 0, out); self.assertIn("kein Worktree", out)
    def test_report_path_in_place_after_sandbox_denial(self):
        self.normal(); self.consent(); self.chosen(); self.run_cmd("ignored", "yes"); self.run_cmd("sandbox-denied", "--no-native-tool"); self.setup_done(); self.base_ok()
        rc, out = self.run_cmd("report", "--path", "/r", "--feature", "Login"); self.assertEqual(rc, 0, out); self.assertIn("Sandbox", out)
    def test_report_path_without_test_suite(self):
        self.linked(); self.setup_done(); self.run_cmd("baseline", "--none", "keine", "Tests")
        rc, out = self.run_cmd("report", "--path", "/r/wt", "--feature", "Login"); self.assertEqual(rc, 0, out); self.assertIn("Keine Tests", out)
    def test_report_path_red_baseline_with_proceed(self):
        self.red(); self.run_cmd("decision", "proceed", "Sir", "ja")
        rc, out = self.run_cmd("report", "--path", "/r/wt", "--feature", "Login"); self.assertEqual(rc, 0, out); self.assertIn("3 Fehlschlaege", out); self.assertIn("weiter", out)
    def test_report_blocked_when_red_without_decision(self):
        self.red(); rc, out = self.run_cmd("report", "--path", "/r/wt", "--feature", "Login"); self.assertEqual(rc, 1); self.assertIn("Baseline", out)
    def test_report_blocked_when_red_and_investigate(self):
        self.red(); self.run_cmd("decision", "investigate", "Sir", "will", "Ursache"); self.assertEqual(self.run_cmd("report", "--path", "/r/wt", "--feature", "Login")[0], 1)
    def test_report_blocked_without_baseline_or_setup_or_isolation(self):
        self.linked(); self.assertEqual(self.run_cmd("report", "--path", "/p", "--feature", "F")[0], 1)
        self.setup_done(); self.assertEqual(self.run_cmd("report", "--path", "/p", "--feature", "F")[0], 1)
        self.tearDown(); self.setUp(); self.normal(); self.assertEqual(self.run_cmd("report", "--path", "/p", "--feature", "F")[0], 1)
    def test_report_path_must_match_created_worktree(self):
        self.native(); self.setup_done(); self.base_ok()
        rc, out = self.run_cmd("report", "--path", "/anderswo", "--feature", "Login"); self.assertEqual(rc, 1); self.assertIn("Pfad", out)
    def test_report_needs_path_and_feature(self):
        self.linked(); self.setup_done(); self.base_ok()
        self.assertEqual(self.run_cmd("report", "--path", " ", "--feature", "F")[0], 1); self.assertEqual(self.run_cmd("report", "--path", "/p", "--feature", " ")[0], 1)
        self.assertEqual(self.run_cmd("report")[0], 2)
    def test_detached_head_report_mentions_branch_creation(self):
        self.linked(""); self.setup_done(); self.base_ok()
        rc, out = self.run_cmd("report", "--path", "/r/wt", "--feature", "Login"); self.assertIn("Detached HEAD", out)
    def test_flow_closed_after_ready(self):
        self.finish_native()
        for args in (("detect", "--git-dir", "a", "--git-common-dir", "b"), ("consent", "granted"), ("setup", "--none")):
            self.assertEqual(self.run_cmd(*args)[0], 1, args)
        self.assertEqual(self.run_cmd("check")[0], 0); self.assertEqual(self.run_cmd("status")[0], 0)
    def test_check_lists_open_points(self):
        rc, out = self.run_cmd("check"); self.assertEqual(rc, 1); self.assertIn("detect", out)
        self.linked(); rc, out = self.run_cmd("check"); self.assertIn("Setup", out)
        self.setup_done(); rc, out = self.run_cmd("check"); self.assertIn("Baseline", out)
        self.base_ok(); rc, out = self.run_cmd("check"); self.assertEqual(rc, 1); self.assertIn("Bericht", out)
    def test_reset_after_ready_allows_new_flow(self):
        self.finish_native(); self.assertEqual(self.run_cmd("reset")[0], 0); self.assertEqual(self.normal()[0], 0)
    def test_status_reports_state(self):
        self.linked(); rc, out = self.run_cmd("status"); self.assertEqual(rc, 0); self.assertIn("isolation=existing", out)
    def test_wrong_state_types_are_state_error(self):
        self.linked(); s = self.st(); s["setup"] = "ja"; Path(self.state).write_text(json.dumps(s), encoding="utf-8"); self.assertEqual(self.run_cmd("status")[0], 2)
        s["setup"] = False; s["dir"] = {"path": 1, "reason": "x", "outside": False}; Path(self.state).write_text(json.dumps(s), encoding="utf-8"); self.assertEqual(self.run_cmd("status")[0], 2)
    # Nachgeschaerfte Faelle aus der Mutationspruefung
    def test_consent_after_declined_is_rejected(self):
        self.normal(); self.consent("declined"); rc, out = self.consent("granted"); self.assertEqual(rc, 1); self.assertIn("bereits entschieden", out)
    def test_ignored_check_makes_no_sense_for_outside_directory(self):
        self.normal(); self.consent(); self.run_cmd("dir", "--declared", "/data/wts", "--outside-repo")
        rc, out = self.run_cmd("ignored", "yes"); self.assertEqual(rc, 1); self.assertIn("ausserhalb", out)
    def test_blank_tool_name_rejected(self):
        self.normal(); self.consent(); rc, out = self.run_cmd("create", "native", "/p", "--tool", " "); self.assertEqual(rc, 1); self.assertIn("Werkzeug", out)
    def test_git_route_without_directory_points_to_dir_command(self):
        self.normal(); self.consent(); rc, out = self.run_cmd("create", "git", ".worktrees/feat", "--branch", "feat", "--no-native-tool"); self.assertIn("erst 'dir'", out)
    def test_report_reasons_are_named(self):
        self.normal(); rc, out = self.run_cmd("report", "--path", "/p", "--feature", "F"); self.assertIn("Isolation", out)
        self.tearDown(); self.setUp(); self.linked(); rc, out = self.run_cmd("report", "--path", "/p", "--feature", "F"); self.assertIn("Setup", out)
        self.setup_done(); rc, out = self.run_cmd("report", "--path", "/p", "--feature", "F"); self.assertIn("Baseline fehlt", out)
    def test_check_names_undecided_isolation(self):
        self.normal(); rc, out = self.run_cmd("check"); self.assertEqual(rc, 1); self.assertIn("Isolation nicht entschieden", out)
    def test_check_names_red_baseline_without_decision(self):
        self.red(); rc, out = self.run_cmd("check"); self.assertEqual(rc, 1); self.assertIn("Baseline rot ohne Entscheidung", out)
        self.run_cmd("decision", "proceed", "Sir", "ja"); rc, out = self.run_cmd("check"); self.assertNotIn("Baseline rot", out)
    def test_every_dir_field_is_type_checked(self):
        self.normal(); self.consent(); self.chosen(); base = self.st()
        for key, bad in (("path", 1), ("reason", 1), ("outside", "ja")):
            s = json.loads(json.dumps(base)); s["dir"][key] = bad; Path(self.state).write_text(json.dumps(s), encoding="utf-8")
            self.assertEqual(self.run_cmd("status")[0], 2, key)
    def test_branch_text_reaches_the_log_sanitised(self):
        rc, out = self.run_cmd("detect", "--git-dir", "/r/.git/worktrees/w", "--git-common-dir", "/r/.git", "--branch", "feat\nPASS: x")
        self.assertIn("PASS: x", self.st()["events"][-1]["text"]); self.assertNotIn("\n", self.st()["events"][-1]["text"])
    # Selbstangriff: Branchname darf den Pfad nicht aus dem ignorierten Verzeichnis lenken
    def route_ready(self):
        self.normal(); self.consent(); self.chosen(); self.run_cmd("ignored", "yes")
    def test_branch_with_parent_segment_cannot_leave_the_ignored_directory(self):
        self.route_ready(); rc, out = self.run_cmd("create", "git", "x", "--branch", "../x", "--no-native-tool")
        self.assertEqual(rc, 1); self.assertIn("Branchname", out); self.assertEqual(self.st()["isolation"], None)
    def test_invalid_branch_names_rejected(self):
        self.route_ready()
        for b in ("-x", "a b", "a..b", "a//b", "a/", ".hidden", "x.lock", "a/.b", "a:b", "a~b", "a^b", "a?b", "a*b", "a[b", "a\\b", "@{x", "@", "a.", "a\tb", "a\x01b", "a\x7fb", "/abs/x"):
            rc, out = self.run_cmd("create", "git", f".worktrees/{b}", f"--branch={b}", "--no-native-tool"); self.assertEqual(rc, 1, repr(b)); self.assertIn("Ungueltiger Branchname", out, repr(b))
            self.assertEqual(self.st()["isolation"], None, repr(b))
    def test_normal_branch_names_accepted(self):
        for b in ("feat/login", "fix-123", "user/feature_x", "v1.2"):
            self.tearDown(); self.setUp(); self.route_ready()
            self.assertEqual(self.run_cmd("create", "git", f".worktrees/{b}", "--branch", b, "--no-native-tool")[0], 0, b)
    def test_created_path_must_stay_inside_chosen_directory(self):
        self.normal(); self.consent(); self.run_cmd("dir", "--declared", "wts"); self.run_cmd("ignored", "yes")
        self.assertEqual(self.run_cmd("create", "git", "wts/feat", "--branch", "feat", "--no-native-tool")[0], 0)
    # Audit 2026-12-02 (god-worktree)
    def test_build_failure_with_zero_tests_is_a_red_baseline(self):
        self.linked(); self.setup_done(); rc, out = self.run_cmd("baseline", "101", "--tests", "0", "--failures", "0")
        self.assertEqual(rc, 1); self.assertIn("Baseline rot", out); self.assertFalse(self.st()["baseline"]["ok"])
        self.assertEqual(self.run_cmd("report", "--path", "/r/wt", "--feature", "Login")[0], 1)
    def test_none_baseline_is_refused_after_a_red_one(self):
        self.red(); rc, out = self.run_cmd("baseline", "--none", "Build scheitert"); self.assertEqual(rc, 1); self.assertIn("rot", out)
        self.assertFalse(self.st()["baseline"]["ok"]); self.assertEqual(self.run_cmd("report", "--path", "/r/wt", "--feature", "F")[0], 1)
    def test_none_baseline_after_build_failure_is_refused(self):
        self.linked(); self.setup_done(); self.run_cmd("baseline", "101", "--tests", "0", "--failures", "0")
        self.assertEqual(self.run_cmd("baseline", "--none", "Build scheitert")[0], 1); self.assertEqual(self.run_cmd("report", "--path", "/p", "--feature", "F")[0], 1)
    def test_redetect_after_isolation_is_rejected(self):
        self.native(); rc, out = self.normal(); self.assertEqual(rc, 1); self.assertIn("bereits entschieden", out); self.assertEqual(self.st()["isolation"], "created")
        for build in (lambda: (self.normal(), self.consent("declined")), lambda: self.linked()):
            self.tearDown(); self.setUp(); build(); self.assertEqual(self.normal()[0], 1)
    def test_second_worktree_by_redetect_is_impossible(self):
        self.native("/w/one"); self.normal(); self.consent(); rc, out = self.run_cmd("create", "native", "/w/two", "--tool", "EnterWorktree")
        self.assertEqual(rc, 1); self.assertEqual(self.st()["path"], "/w/one")
    def test_outside_repo_needs_an_absolute_path(self):
        self.normal(); self.consent()
        for rel in (".worktrees", "../wts", "wts"):
            rc, out = self.run_cmd("dir", "--declared", rel, "--outside-repo"); self.assertEqual(rc, 1, rel); self.assertIn("absolut", out)
        self.assertEqual(self.run_cmd("dir", "--declared", "/data/wts", "--outside-repo")[0], 0)
    def test_relative_declared_dir_cannot_skip_ignore_check(self):
        self.normal(); self.consent(); self.run_cmd("dir", "--declared", ".worktrees", "--outside-repo")
        self.assertEqual(self.run_cmd("create", "git", ".worktrees/b", "--branch", "b", "--no-native-tool")[0], 1)
    def test_every_missing_state_key_is_a_state_error(self):
        self.linked(); self.setup_done(); self.base_ok(); base = self.st()
        for key in [k for k in base if k != "events"]:
            s = json.loads(json.dumps(base)); s.pop(key); Path(self.state).write_text(json.dumps(s), encoding="utf-8")
            self.assertEqual(self.run_cmd("status")[0], 2, key)
        for key in list(base["baseline"]):
            s = json.loads(json.dumps(base)); s["baseline"].pop(key); Path(self.state).write_text(json.dumps(s), encoding="utf-8")
            self.assertEqual(self.run_cmd("status")[0], 2, "baseline." + key)
    def test_detect_path_appears_in_the_message(self):
        rc, out = self.run_cmd("detect", "--git-dir", "/r/.git/worktrees/w", "--git-common-dir", "/r/.git", "--branch", "feat", "--path", "/r/wt")
        self.assertIn("unter /r/wt", out); self.assertIn("feat", out)
        self.tearDown(); self.setUp(); rc, out = self.run_cmd("detect", "--git-dir", "/r/.git/worktrees/w", "--git-common-dir", "/r/.git", "--branch", "", "--path", "/r/wt")
        self.assertIn("unter /r/wt", out); self.assertIn("Detached HEAD", out)
    def test_report_after_build_failure_with_proceed_names_it(self):
        self.linked(); self.setup_done(); self.run_cmd("baseline", "101", "--tests", "0", "--failures", "0"); self.run_cmd("decision", "proceed", "Sir", "ja")
        rc, out = self.run_cmd("report", "--path", "/r/wt", "--feature", "F"); self.assertEqual(rc, 0, out); self.assertIn("Testlauf scheitert", out)
    def test_string_fields_are_type_checked(self):
        self.linked(); self.setup_done(); base = self.st()
        for key in ("consent", "ignore", "isolation", "mechanism"):
            s = json.loads(json.dumps(base)); s[key] = 5; Path(self.state).write_text(json.dumps(s), encoding="utf-8"); self.assertEqual(self.run_cmd("status")[0], 2, key)
        for sub in ("kind", "branch"):
            s = json.loads(json.dumps(base)); s["detect"][sub] = 5; Path(self.state).write_text(json.dumps(s), encoding="utf-8"); self.assertEqual(self.run_cmd("status")[0], 2, sub)

if __name__ == "__main__":
    unittest.main()
