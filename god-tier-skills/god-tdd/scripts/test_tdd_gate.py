import contextlib, io, json, tempfile, unittest
from pathlib import Path
import os as _os, sys as _sys
_sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
import tdd_gate

class Gate(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.state = str(Path(self.tmp.name) / "s.json")
    def tearDown(self):
        self.tmp.cleanup()
    def run_cmd(self, *args):
        out = io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
            rc = tdd_gate.main(["--state", self.state, *args])
        return rc, out.getvalue()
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
        old = tdd_gate.LOCK_TRIES; tdd_gate.LOCK_TRIES = 3
        try:
            rc, out = self.run_cmd("red", "1", "--kind", "fail", "--label", "t")
        finally:
            tdd_gate.LOCK_TRIES = old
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

if __name__ == "__main__":
    unittest.main()
