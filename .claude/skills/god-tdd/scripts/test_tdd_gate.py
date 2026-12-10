import contextlib, io, json, os, tempfile, threading, time, unittest
from pathlib import Path
import os as _os, sys as _sys
_sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
import tdd_gate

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



class Tdd(Robust, unittest.TestCase):
    def setUp(self):
        self.mod = tdd_gate
        self.tmp = tempfile.TemporaryDirectory()
        self.state = str(Path(self.tmp.name) / "s.json")
        self.read_cmd = ("status",)
    def tearDown(self):
        self.tmp.cleanup()
    def run_cmd(self, *args):
        out = io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
            rc = tdd_gate.main(["--state", self.state, *args])
        return rc, out.getvalue()
    def simple_args(self, text="x"):
        return ["red", "1", "--kind", "fail", "--label", text]
    def simple(self, text="x"):
        return self.run_cmd(*self.simple_args(text))
    def phase(self):
        return json.loads(Path(self.state).read_text(encoding="utf-8"))["phase"]
    def full_cycle(self):
        self.assertEqual(self.run_cmd("red", "1", "--kind", "fail", "--label", "t")[0], 0)
        self.assertEqual(self.run_cmd("green", "0")[0], 0)
        self.assertEqual(self.run_cmd("suite", "0")[0], 0)

    def test_green_before_red_is_rejected(self):
        self.assertEqual(self.run_cmd("green", "0")[0], 1)
    def test_red_that_passes_is_rejected(self):
        rc, out = self.run_cmd("red", "0", "--kind", "fail", "--label", "t")
        self.assertEqual(rc, 1); self.assertIn("besteht sofort", out)
    def test_red_with_error_is_rejected(self):
        rc, out = self.run_cmd("red", "1", "--kind", "error", "--label", "t")
        self.assertEqual(rc, 1); self.assertIn("Fehler beheben", out)
    def test_valid_red_sets_phase(self):
        self.assertEqual(self.run_cmd("red", "1", "--kind", "fail", "--label", "t")[0], 0)
        self.assertEqual(self.phase(), "red")
    def test_green_with_failure_keeps_phase_red(self):
        self.run_cmd("red", "1", "--kind", "fail", "--label", "t")
        self.assertEqual(self.run_cmd("green", "1")[0], 1)
        self.assertEqual(self.phase(), "red")
    def test_red_requires_kind(self):
        self.assertEqual(self.run_cmd("red", "1", "--label", "t")[0], 2)
    def test_check_needs_suite(self):
        self.run_cmd("red", "1", "--kind", "fail", "--label", "t"); self.run_cmd("green", "0")
        rc, out = self.run_cmd("check")
        self.assertEqual(rc, 1); self.assertIn("Suite", out)
    def test_full_cycle_passes_check(self):
        self.full_cycle()
        self.assertEqual(self.run_cmd("check")[0], 0)
    def failed_in_state(self):
        return json.loads(Path(self.state).read_text(encoding="utf-8"))["failed"]
    def red_green(self):
        self.run_cmd("red", "1", "--kind", "fail", "--label", "t"); self.run_cmd("green", "0")
    def test_failed_suite_names_are_reported(self):
        self.red_green()
        self.run_cmd("suite", "1", "--failed", "test_a", "test_b")
        rc, out = self.run_cmd("check")
        self.assertEqual(rc, 1); self.assertIn("test_a", out); self.assertIn("test_b", out)
        self.assertEqual(self.failed_in_state(), ["test_a", "test_b"])
    def test_failed_names_with_commas_stay_whole(self):
        self.red_green()
        self.run_cmd("suite", "1", "--failed", "test_x[1,2]", "test_y")
        self.assertEqual(self.failed_in_state(), ["test_x[1,2]", "test_y"])
    def test_repeated_failed_flag_accumulates(self):
        self.red_green()
        self.run_cmd("suite", "1", "--failed", "a", "--failed", "b")
        self.assertEqual(self.failed_in_state(), ["a", "b"])
    def test_leading_dash_name_works_with_equals_form(self):
        self.red_green()
        self.run_cmd("suite", "1", "--failed=-odd", "--failed", "b")
        self.assertEqual(self.failed_in_state(), ["-odd", "b"])
    def test_empty_failed_names_are_dropped(self):
        self.red_green()
        self.run_cmd("suite", "1", "--failed", "", "a", "  ")
        self.assertEqual(self.failed_in_state(), ["a"])
    def test_failed_names_are_trimmed(self):
        self.red_green()
        self.run_cmd("suite", "1", "--failed", "  test_a  ")
        self.assertEqual(self.failed_in_state(), ["test_a"])
    def test_comma_list_is_one_name_not_split(self):
        self.red_green()
        self.run_cmd("suite", "1", "--failed", "a,b")
        self.assertEqual(self.failed_in_state(), ["a,b"])
    def test_red_suite_without_names_asks_for_names(self):
        self.red_green()
        rc, out = self.run_cmd("suite", "1")
        self.assertEqual(rc, 1); self.assertIn("--failed", out)
    def test_open_red_fails_check(self):
        self.run_cmd("red", "1", "--kind", "fail", "--label", "t")
        self.assertEqual(self.run_cmd("check")[0], 1)
    def test_open_red_after_completed_cycle_fails_check(self):
        self.full_cycle()
        self.run_cmd("red", "1", "--kind", "fail", "--label", "t2")
        rc, out = self.run_cmd("check")
        self.assertEqual(rc, 1); self.assertIn("Offener Zyklus", out)
    def test_failed_refactor_invalidates_suite(self):
        self.full_cycle()
        self.assertEqual(self.run_cmd("refactor", "1")[0], 1)
        self.assertEqual(self.run_cmd("check")[0], 1)
    def test_parallel_calls_keep_all_events(self):
        import threading
        self.full_cycle()
        base = len(json.loads(Path(self.state).read_text(encoding="utf-8"))["events"])
        def work():
            tdd_gate.main(["--state", self.state, "refactor", "0"])
        ts = [threading.Thread(target=work) for _ in range(20)]
        with contextlib.redirect_stdout(io.StringIO()):
            [t.start() for t in ts]; [t.join() for t in ts]
        n = len(json.loads(Path(self.state).read_text(encoding="utf-8"))["events"])
        self.assertEqual(n, base + 20)
    def test_missing_state_directory_is_created(self):
        self.state = str(Path(self.tmp.name) / "a" / "b" / "s.json")
        self.assertEqual(self.run_cmd("red", "1", "--kind", "fail", "--label", "t")[0], 0)
        self.assertTrue(Path(self.state).exists())
    def test_newlines_cannot_forge_output_lines(self):
        self.full_cycle()
        rc, out = self.run_cmd("suite", "1", "--failed", "x\nCHECK PASS: gefaelscht")
        self.assertFalse(any(l.startswith("CHECK PASS") for l in out.splitlines()))
    def test_incomplete_state_is_state_error(self):
        Path(self.state).write_text('{"phase":"green","events":[]}', encoding="utf-8")
        self.assertEqual(self.run_cmd("check")[0], 2)
    def test_wrong_state_types_are_state_error(self):
        Path(self.state).write_text(json.dumps({"phase":"green","events":[],"cycles":"x","suite_ok":True,"failed":[]}), encoding="utf-8")
        self.assertEqual(self.run_cmd("check")[0], 2)
    def test_red_rejects_command_not_found_and_negative_codes(self):
        for code in ("127", "126", "-1"):
            self.assertEqual(self.run_cmd("red", code, "--kind", "fail", "--label", "t")[0], 1, code)
    def test_stale_lock_is_removed(self):
        import os, time
        lock = self.state + ".lock"; Path(lock).write_text("", encoding="utf-8")
        old = time.time() - 120; os.utime(lock, (old, old))
        self.assertEqual(self.run_cmd("red", "1", "--kind", "fail", "--label", "t")[0], 0)
        self.assertFalse(Path(lock).exists())
    def test_fresh_lock_times_out_with_state_error(self):
        Path(self.state + ".lock").write_text("", encoding="utf-8")
        old = self.mod.LOCK_TRIES; self.mod.LOCK_TRIES = 3
        try:
            rc, out = self.run_cmd("red", "1", "--kind", "fail", "--label", "t")
        finally:
            self.mod.LOCK_TRIES = old
        self.assertEqual(rc, 2); self.assertIn("Sperrdatei", out)
    def test_stale_lock_older_than_five_seconds_is_removed(self):
        import os, time
        lock = self.state + ".lock"; Path(lock).write_text("", encoding="utf-8")
        old = time.time() - 8; os.utime(lock, (old, old))
        self.assertEqual(self.run_cmd("red", "1", "--kind", "fail", "--label", "t")[0], 0)
    def test_reset_on_directory_path_is_error_not_traceback(self):
        import os
        os.mkdir(self.state)
        self.assertEqual(self.run_cmd("reset")[0], 2)
    def test_corrupt_state_is_not_overwritten(self):
        Path(self.state).write_text("{kaputt", encoding="utf-8")
        self.assertEqual(self.run_cmd("red", "1", "--kind", "fail", "--label", "t")[0], 2)
        self.assertEqual(Path(self.state).read_text(encoding="utf-8"), "{kaputt")
    def test_reset_and_empty_check(self):
        self.full_cycle(); self.assertEqual(self.run_cmd("reset")[0], 0)
        self.assertFalse(Path(self.state).exists())
        self.assertEqual(self.run_cmd("check")[0], 1)
    def test_refactor_must_stay_green(self):
        self.full_cycle()
        self.assertEqual(self.run_cmd("refactor", "1")[0], 1)
        self.assertEqual(self.run_cmd("refactor", "0")[0], 0)
    def test_refactor_before_green_is_rejected(self):
        self.run_cmd("red", "1", "--kind", "fail", "--label", "t")
        self.assertEqual(self.run_cmd("refactor", "0")[0], 1)
    def test_new_cycle_invalidates_suite(self):
        self.full_cycle()
        self.run_cmd("red", "1", "--kind", "fail", "--label", "t2"); self.run_cmd("green", "0")
        self.assertEqual(self.run_cmd("check")[0], 1)
        self.run_cmd("suite", "0")
        self.assertEqual(self.run_cmd("check")[0], 0)
    def test_non_integer_exit_code_is_usage_error(self):
        self.assertEqual(self.run_cmd("green", "abc")[0], 2)
    def test_exit_codes_must_be_short_ascii_integers(self):
        for bad in ("1_0", "\u0663", "+1", "1" * 10):
            self.assertEqual(self.run_cmd("green", bad)[0], 2, bad)
    def test_status_reports_phase_and_counts(self):
        self.full_cycle(); rc, out = self.run_cmd("status")
        self.assertEqual(rc, 0); self.assertIn("phase=green", out); self.assertIn("cycles=1", out); self.assertIn("suite_ok=True", out)
    def test_new_red_clears_old_failed_names(self):
        self.red_green(); self.run_cmd("suite", "1", "--failed", "a")
        self.run_cmd("red", "1", "--kind", "fail", "--label", "t2")
        self.assertEqual(self.failed_in_state(), [])
    def test_green_suite_clears_failed_names(self):
        self.red_green(); self.run_cmd("suite", "1", "--failed", "a"); self.run_cmd("suite", "0")
        self.assertEqual(self.failed_in_state(), [])
    def test_suite_requires_green_or_refactor(self):
        self.assertEqual(self.run_cmd("suite", "0")[0], 1)
        self.run_cmd("red", "1", "--kind", "fail", "--label", "t"); self.assertEqual(self.run_cmd("suite", "0")[0], 1)
    def test_cycles_count_only_completed_cycles(self):
        self.run_cmd("red", "1", "--kind", "fail", "--label", "t"); self.run_cmd("red", "2", "--kind", "fail", "--label", "t")
        self.assertEqual(json.loads(Path(self.state).read_text(encoding="utf-8"))["cycles"], 0)
        self.run_cmd("green", "0"); self.assertEqual(json.loads(Path(self.state).read_text(encoding="utf-8"))["cycles"], 1)
    def test_wrong_phase_value_is_state_error(self):
        self.full_cycle(); s = json.loads(Path(self.state).read_text(encoding="utf-8")); s["phase"] = "weird"
        Path(self.state).write_text(json.dumps(s), encoding="utf-8"); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_negative_cycles_are_state_error(self):
        self.full_cycle(); s = json.loads(Path(self.state).read_text(encoding="utf-8")); s["cycles"] = -1
        Path(self.state).write_text(json.dumps(s), encoding="utf-8"); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_failed_names_must_be_strings_in_state(self):
        self.full_cycle(); s = json.loads(Path(self.state).read_text(encoding="utf-8")); s["failed"] = [1]
        Path(self.state).write_text(json.dumps(s), encoding="utf-8"); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_suite_exit_code_decides_suite_ok(self):
        self.red_green(); self.run_cmd("suite", "3", "--failed", "a")
        self.assertFalse(json.loads(Path(self.state).read_text(encoding="utf-8"))["suite_ok"])
        self.assertEqual(self.run_cmd("check")[0], 1)
    def test_red_message_for_missing_command_names_the_problem(self):
        rc, out = self.run_cmd("red", "127", "--kind", "fail", "--label", "t"); self.assertIn("nicht gefunden", out)
    def test_red_resets_suite_ok(self):
        self.full_cycle(); self.run_cmd("red", "1", "--kind", "fail", "--label", "t2")
        self.assertFalse(json.loads(Path(self.state).read_text(encoding="utf-8"))["suite_ok"])
    def test_failed_refactor_keeps_phase_and_invalidates_suite(self):
        self.full_cycle(); self.run_cmd("refactor", "1")
        s = json.loads(Path(self.state).read_text(encoding="utf-8")); self.assertFalse(s["suite_ok"]); self.assertEqual(s["phase"], "green")
    def test_passing_refactor_invalidates_suite_until_rerun(self):
        self.full_cycle(); self.run_cmd("refactor", "0")
        self.assertEqual(self.run_cmd("check")[0], 1); self.run_cmd("suite", "0"); self.assertEqual(self.run_cmd("check")[0], 0)
    def test_green_suite_with_names_stores_none(self):
        self.red_green(); self.run_cmd("suite", "0", "--failed", "a"); self.assertEqual(self.failed_in_state(), [])
    def test_suite_ok_must_be_bool_in_state(self):
        self.full_cycle(); s = json.loads(Path(self.state).read_text(encoding="utf-8")); s["suite_ok"] = "yes"
        Path(self.state).write_text(json.dumps(s), encoding="utf-8"); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_every_exit_code_argument_is_strict(self):
        for args in (("red", "{}", "--kind", "fail"), ("green", "{}"), ("refactor", "{}"), ("suite", "{}")):
            for bad in ("1_0", "\u0663", "+1"):
                self.assertEqual(self.run_cmd(*[x.replace("{}", bad) for x in args])[0], 2, (args[0], bad))
    def test_event_log_carries_exit_code(self):
        self.run_cmd("red", "7", "--kind", "fail", "--label", "t")
        self.assertIn("exit=7", json.loads(Path(self.state).read_text(encoding="utf-8"))["events"][-1]["text"])

if __name__ == "__main__":
    unittest.main()
