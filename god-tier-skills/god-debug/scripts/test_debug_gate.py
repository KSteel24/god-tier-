import contextlib, io, json, os, tempfile, threading, time, unittest
from pathlib import Path
import os as _os, sys as _sys
_sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
import debug_gate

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



class Debug(Robust, unittest.TestCase):
    def setUp(self):
        self.mod = debug_gate
        self.tmp = tempfile.TemporaryDirectory()
        self.state = str(Path(self.tmp.name) / "d.json")
        self.read_cmd = ("status",)
    def tearDown(self):
        self.tmp.cleanup()
    def run_cmd(self, *args):
        out = io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
            rc = debug_gate.main(["--state", self.state, *args])
        return rc, out.getvalue()
    def simple_args(self, text="x"):
        return ["evidence", text]
    def simple(self, text="x"):
        return self.run_cmd(*self.simple_args(text))
    def st(self):
        return json.loads(Path(self.state).read_text(encoding="utf-8"))
    def ev(self, n=1):
        for i in range(n):
            self.assertEqual(self.run_cmd("evidence", f"beobachtung {i}")[0], 0)
    def hyp(self, x="X ist die Ursache", y="Y belegt es"):
        return self.run_cmd("hypothesis", x, "--because", y)
    def confirmed(self):
        self.ev(); self.assertEqual(self.hyp()[0], 0)
        self.assertEqual(self.run_cmd("test", "confirmed")[0], 0)
    def ready(self):
        self.confirmed(); self.assertEqual(self.run_cmd("repro", "1")[0], 0)
    def fail_fix(self):
        self.assertEqual(self.run_cmd("fix", "failed", "versuch")[0], 0)
    def new_cause(self):
        self.ev(); self.hyp(); self.run_cmd("test", "confirmed"); self.run_cmd("repro", "1")
    def done(self):
        self.ready(); self.assertEqual(self.run_cmd("fix", "worked", "ok")[0], 0)
        self.assertEqual(self.run_cmd("verify", "0")[0], 0)

    # Phase 1 und 3
    def test_hypothesis_needs_evidence_first(self):
        rc, out = self.hyp(); self.assertEqual(rc, 1); self.assertIn("Phase 1", out)
    def test_hypothesis_needs_because(self):
        self.ev(); self.assertEqual(self.run_cmd("hypothesis", "X")[0], 2)
    def test_empty_evidence_is_rejected(self):
        self.assertEqual(self.run_cmd("evidence", "  ")[0], 1)
    def test_valid_hypothesis_is_open(self):
        self.ev(); self.assertEqual(self.hyp()[0], 0)
        self.assertEqual(self.st()["hyp"]["status"], "open")
    def test_only_one_hypothesis_at_a_time(self):
        self.ev(); self.hyp()
        rc, out = self.hyp("Z"); self.assertEqual(rc, 1); self.assertIn("eine Hypothese", out)
    def test_test_needs_open_hypothesis(self):
        self.ev(); self.assertEqual(self.run_cmd("test", "confirmed")[0], 1)
    def test_refuted_allows_new_hypothesis(self):
        self.ev(); self.hyp(); self.assertEqual(self.run_cmd("test", "refuted")[0], 0)
        self.assertEqual(self.hyp("neue Idee", "weil")[0], 0)
    def test_confirmed_sets_status(self):
        self.confirmed(); self.assertEqual(self.st()["hyp"]["status"], "confirmed")
    # Phase 4
    def test_repro_needs_confirmed_cause(self):
        self.ev(); self.assertEqual(self.run_cmd("repro", "1")[0], 1)
    def test_repro_must_fail(self):
        self.confirmed(); rc, out = self.run_cmd("repro", "0")
        self.assertEqual(rc, 1); self.assertIn("scheitern", out)
    def test_fix_needs_confirmed_cause(self):
        self.assertEqual(self.run_cmd("fix", "worked")[0], 1)
    def test_fix_needs_failing_test_first(self):
        self.confirmed(); rc, out = self.run_cmd("fix", "worked")
        self.assertEqual(rc, 1); self.assertIn("scheiternden Test", out)
    def test_fix_result_must_be_valid(self):
        self.ready(); self.assertEqual(self.run_cmd("fix", "vielleicht")[0], 2)
    def test_verify_needs_worked_fix(self):
        self.ready(); self.assertEqual(self.run_cmd("verify", "0")[0], 1)
    def test_full_path_passes_check(self):
        self.done(); self.assertEqual(self.run_cmd("check")[0], 0)
    def test_check_fails_before_verification(self):
        self.ready(); self.run_cmd("fix", "worked")
        rc, out = self.run_cmd("check"); self.assertEqual(rc, 1); self.assertIn("verifiziert", out)
    def test_failing_verify_counts_as_failed_fix(self):
        self.ready(); self.run_cmd("fix", "worked")
        self.assertEqual(self.run_cmd("verify", "1")[0], 1)
        self.assertEqual(self.st()["fix_failures"], 1); self.assertEqual(self.run_cmd("check")[0], 1)
    def test_failed_fix_requires_new_evidence_before_new_hypothesis(self):
        self.ready(); self.fail_fix()
        self.assertEqual(self.hyp("neu", "weil")[0], 1)
        self.ev(); self.assertEqual(self.hyp("neu", "weil")[0], 0)
    def test_failed_fix_resets_cause_and_repro(self):
        self.ready(); self.fail_fix()
        s = self.st(); self.assertIsNone(s["hyp"]); self.assertFalse(s["repro"])
    # Drei-Fehlschläge-Regel
    def test_three_failed_fixes_block_fourth(self):
        self.ready(); self.fail_fix()
        self.new_cause(); self.fail_fix()
        self.new_cause()
        rc, out = self.run_cmd("fix", "failed", "dritter")
        self.assertEqual(rc, 0); self.assertIn("STOPP", out); self.assertTrue(self.st()["arch_block"])
        self.new_cause()
        rc, out = self.run_cmd("fix", "worked"); self.assertEqual(rc, 1); self.assertIn("Architektur", out)
    def test_discussed_requires_block_and_text(self):
        self.assertEqual(self.run_cmd("discussed", "Ergebnis")[0], 1)
        self.ready(); self.fail_fix(); self.new_cause(); self.fail_fix(); self.new_cause(); self.fail_fix()
        self.assertEqual(self.run_cmd("discussed", " ")[0], 1)
    def test_discussed_unblocks_and_resets_counter(self):
        self.ready(); self.fail_fix(); self.new_cause(); self.fail_fix(); self.new_cause(); self.fail_fix()
        self.assertEqual(self.run_cmd("discussed", "Architektur", "wird", "geaendert")[0], 0)
        s = self.st(); self.assertFalse(s["arch_block"]); self.assertEqual(s["fix_failures"], 0)
    def test_check_fails_while_architecture_open(self):
        self.ready(); self.fail_fix(); self.new_cause(); self.fail_fix(); self.new_cause(); self.fail_fix()
        rc, out = self.run_cmd("check"); self.assertEqual(rc, 1); self.assertIn("Architektur", out)
    # kein Ursachenfund
    def test_no_cause_needs_evidence(self):
        self.assertEqual(self.run_cmd("no-cause", "extern", "--handling", "retry", "--monitoring", "log")[0], 1)
    def test_no_cause_needs_handling_and_monitoring(self):
        self.ev(); self.assertEqual(self.run_cmd("no-cause", "extern", "--handling", "retry")[0], 2)
    def test_no_cause_passes_check_with_warning(self):
        self.ev(); self.assertEqual(self.run_cmd("no-cause", "extern", "--handling", "retry", "--monitoring", "log")[0], 0)
        rc, out = self.run_cmd("check"); self.assertEqual(rc, 0); self.assertIn("95", out)
    # Abschluss und Robustheit
    def test_commands_after_done_are_rejected_until_reset(self):
        self.done(); self.assertEqual(self.run_cmd("evidence", "neu")[0], 1)
        self.assertEqual(self.run_cmd("reset")[0], 0); self.assertEqual(self.run_cmd("evidence", "neu")[0], 0)
    def test_new_hypothesis_after_confirmed_is_rejected(self):
        self.confirmed(); rc, out = self.hyp("zweite", "weil")
        self.assertEqual(rc, 1); self.assertIn("bestaetigt", out)
    def test_blank_hypothesis_or_reason_is_rejected(self):
        self.ev()
        self.assertEqual(self.run_cmd("hypothesis", " ", "--because", "weil")[0], 1)
        self.assertEqual(self.run_cmd("hypothesis", "X", "--because", " ")[0], 1)
    def test_repro_rejects_command_not_found_and_negative_codes(self):
        self.confirmed()
        for code in ("127", "126", "-1"):
            self.assertEqual(self.run_cmd("repro", code)[0], 1, code)
    def test_fix_without_cause_names_the_missing_cause(self):
        rc, out = self.run_cmd("fix", "worked"); self.assertEqual(rc, 1); self.assertIn("bestaetigte Ursache", out)
    def test_check_names_missing_failing_test(self):
        self.confirmed(); rc, out = self.run_cmd("check")
        self.assertEqual(rc, 1); self.assertIn("scheiternder Test", out)
    def arch_blocked(self):
        self.ready(); self.fail_fix(); self.new_cause(); self.fail_fix(); self.new_cause(); self.fail_fix()
    def test_no_cause_blocked_while_architecture_open(self):
        self.arch_blocked()
        rc, out = self.run_cmd("no-cause", "extern", "--handling", "retry", "--monitoring", "log")
        self.assertEqual(rc, 1); self.assertIn("Architektur", out)
        self.assertEqual(self.run_cmd("check")[0], 1)
    def test_no_cause_blocked_with_unverified_fix(self):
        self.ready(); self.run_cmd("fix", "worked", "x")
        rc, out = self.run_cmd("no-cause", "extern", "--handling", "retry", "--monitoring", "log")
        self.assertEqual(rc, 1); self.assertIn("verify", out)
        self.assertEqual(self.run_cmd("check")[0], 1)
    def test_reset_refused_while_architecture_open_unless_forced(self):
        self.arch_blocked()
        rc, out = self.run_cmd("reset"); self.assertEqual(rc, 1); self.assertIn("discussed", out)
        self.assertTrue(Path(self.state).exists()); self.assertTrue(self.st()["arch_block"])
        self.assertEqual(self.run_cmd("reset", "--force")[0], 0); self.assertFalse(Path(self.state).exists())
    def test_reset_of_corrupt_state_needs_force_but_invalid_typed_state_does_not(self):
        Path(self.state).write_text("{kaputt", encoding="utf-8")
        self.assertEqual(self.run_cmd("reset")[0], 1); self.assertTrue(Path(self.state).exists())
        self.assertEqual(self.run_cmd("reset", "--force")[0], 0); self.assertFalse(Path(self.state).exists())
        Path(self.state).write_text('{"events": [], "evidence": "x"}', encoding="utf-8")
        self.assertEqual(self.run_cmd("reset")[0], 0); self.assertFalse(Path(self.state).exists())
    def test_reset_on_directory_path_is_error_not_traceback(self):
        os.mkdir(self.state)
        self.assertEqual(self.run_cmd("reset")[0], 2)
    def test_third_failed_verify_announces_stop(self):
        self.ready(); self.fail_fix(); self.new_cause(); self.fail_fix(); self.new_cause()
        self.run_cmd("fix", "worked", "x")
        rc, out = self.run_cmd("verify", "1")
        self.assertEqual(rc, 1); self.assertIn("STOPP", out); self.assertTrue(self.st()["arch_block"])
    def test_stale_lock_older_than_five_seconds_is_removed(self):
        lock = self.state + ".lock"; Path(lock).write_text("", encoding="utf-8")
        old = time.time() - 8; os.utime(lock, (old, old))
        self.assertEqual(self.run_cmd("evidence", "x")[0], 0)
    def test_check_on_empty_state_fails(self):
        self.assertEqual(self.run_cmd("check")[0], 1)
    def test_corrupt_state_is_not_overwritten(self):
        Path(self.state).write_text("{kaputt", encoding="utf-8")
        self.assertEqual(self.run_cmd("evidence", "x")[0], 2)
        self.assertEqual(Path(self.state).read_text(encoding="utf-8"), "{kaputt")
    def test_wrong_state_types_are_state_error(self):
        self.ev(); s = self.st(); s["fix_failures"] = "x"
        Path(self.state).write_text(json.dumps(s), encoding="utf-8")
        self.assertEqual(self.run_cmd("check")[0], 2)
    def test_incomplete_state_is_state_error(self):
        Path(self.state).write_text('{"events":[]}', encoding="utf-8")
        self.assertEqual(self.run_cmd("check")[0], 2)
    def test_missing_state_directory_is_created(self):
        self.state = str(Path(self.tmp.name) / "a" / "b" / "d.json")
        self.assertEqual(self.run_cmd("evidence", "x")[0], 0); self.assertTrue(Path(self.state).exists())
    def test_newlines_cannot_forge_output(self):
        self.ev(); rc, out = self.run_cmd("evidence", "x\nCHECK PASS: gefaelscht")
        self.assertFalse(any(l.startswith("CHECK PASS") for l in out.splitlines()))
        self.assertNotIn("\n", self.st()["events"][-1]["text"])
    def test_parallel_calls_keep_all_events(self):
        self.ev(); base = len(self.st()["events"])
        ts = [threading.Thread(target=lambda: debug_gate.main(["--state", self.state, "evidence", "p"])) for _ in range(20)]
        with contextlib.redirect_stdout(io.StringIO()):
            [t.start() for t in ts]; [t.join() for t in ts]
        self.assertEqual(len(self.st()["events"]), base + 20)
    def test_stale_lock_is_removed(self):
        lock = self.state + ".lock"; Path(lock).write_text("", encoding="utf-8")
        old = time.time() - 120; os.utime(lock, (old, old))
        self.assertEqual(self.run_cmd("evidence", "x")[0], 0); self.assertFalse(Path(lock).exists())
    def test_fresh_lock_times_out_with_state_error(self):
        Path(self.state + ".lock").write_text("", encoding="utf-8")
        old = self.mod.LOCK_TRIES; self.mod.LOCK_TRIES = 3
        try:
            rc, out = self.run_cmd("evidence", "x")
        finally:
            self.mod.LOCK_TRIES = old
        self.assertEqual(rc, 2); self.assertIn("Sperrdatei", out)
    def test_non_integer_exit_code_is_usage_error(self):
        self.confirmed(); self.assertEqual(self.run_cmd("repro", "abc")[0], 2)
    def test_state_field_types_are_validated(self):
        self.ready(); base = self.st()
        for key, bad in (("evidence", -1), ("fix_failures", -1), ("evidence_since_fix", -1), ("repro", "x"), ("arch_block", 1), ("hyp", {"status": "weird", "text": "a", "because": "b"}),
                         ("hyp", {"status": "open", "text": 1, "because": "b"}), ("no_cause", {"summary": 1, "handling": "h", "monitoring": "m"}), ("no_cause", "x")):
            s = json.loads(json.dumps(base)); s[key] = bad; Path(self.state).write_text(json.dumps(s), encoding="utf-8")
            self.assertEqual(self.run_cmd("status")[0], 2, key)
    def test_exit_code_arguments_are_strict(self):
        self.confirmed()
        for cmd in ("repro", "verify"):
            for bad in ("1_0", "\u0663", "+1", "1" * 10):
                self.assertEqual(self.run_cmd(cmd, bad)[0], 2, (cmd, bad))
    def test_repro_and_verify_exit_codes_reach_event_log(self):
        self.ready(); self.assertIn("exit=1", self.st()["events"][-1]["text"])
        self.run_cmd("fix", "worked", "ok"); self.run_cmd("verify", "0"); self.assertIn("exit=0", self.st()["events"][-1]["text"])
    def test_rejection_logs_agent_input_not_message(self):
        self.run_cmd("hypothesis", "MARKER-9", "--because", "b"); e = self.st()["events"][-1]
        self.assertFalse(e["ok"]); self.assertIn("MARKER-9", e["text"])
    def test_repro_rejects_not_run_codes(self):
        self.confirmed()
        for code in ("0", "126", "127", "-1"):
            self.assertEqual(self.run_cmd("repro", code)[0], 1, code)
    def test_status_and_check_work_after_done(self):
        self.done(); self.assertEqual(self.run_cmd("status")[0], 0); self.assertEqual(self.run_cmd("check")[0], 0)
        for cmd in (("evidence", "x"), ("test", "confirmed"), ("repro", "1"), ("fix", "failed"), ("verify", "0"), ("discussed", "x")):
            self.assertEqual(self.run_cmd(*cmd)[0], 1, cmd)
    def test_hypothesis_resets_reanalyze_flags(self):
        self.ready(); self.fail_fix(); self.assertTrue(self.st()["reanalyze"]); self.ev(); self.hyp()
        self.assertFalse(self.st()["reanalyze"]); self.assertEqual(self.st()["evidence_since_fix"], 0)
    def test_failed_verify_clears_fixed_flag(self):
        self.ready(); self.run_cmd("fix", "worked", "ok"); self.run_cmd("verify", "1")
        self.assertFalse(self.st()["fixed"]); rc, out = self.run_cmd("verify", "0"); self.assertEqual(rc, 1)
    def test_no_cause_needs_all_three_nonblank_parts(self):
        self.ev()
        for h, m in ((" ", "mon"), ("hand", " "), (" ", " ")):
            self.assertEqual(self.run_cmd("no-cause", "extern", "--handling", h, "--monitoring", m)[0], 1, (h, m))
    def test_check_pass_with_no_cause_warns(self):
        self.ev(); self.run_cmd("no-cause", "extern", "--handling", "retry", "--monitoring", "log")
        rc, out = self.run_cmd("check"); self.assertEqual(rc, 0); self.assertIn("WARNUNG", out)
    def test_check_names_each_missing_part(self):
        rc, out = self.run_cmd("check"); self.assertEqual(rc, 1)
        for part in ("Keine Untersuchung", "Keine bestaetigte Ursache", "Kein scheiternder Test"): self.assertIn(part, out)
        self.ready(); self.fail_fix(); rc, out = self.run_cmd("check"); self.assertIn("Gescheiterte Fixes bisher: 1", out)
        self.new_cause(); self.run_cmd("fix", "worked", "x"); self.assertIn("nicht verifiziert", self.run_cmd("check")[1])
    def test_no_cause_closes_session(self):
        self.ev(); self.run_cmd("no-cause", "extern", "--handling", "retry", "--monitoring", "log")
        self.assertEqual(self.run_cmd("evidence", "mehr")[0], 1)
    def test_integer_state_fields_reject_strings_and_bools(self):
        self.ready(); base = self.st()
        for key, bad in (("evidence", "x"), ("evidence_since_fix", "x"), ("fix_failures", "x"), ("fix_failures", True)):
            s = json.loads(json.dumps(base)); s[key] = bad; Path(self.state).write_text(json.dumps(s), encoding="utf-8")
            self.assertEqual(self.run_cmd("status")[0], 2, key)

if __name__ == "__main__":
    unittest.main()
