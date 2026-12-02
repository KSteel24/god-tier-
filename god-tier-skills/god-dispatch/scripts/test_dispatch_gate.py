import contextlib, io, json, os, tempfile, threading, time, unittest
from pathlib import Path
import os as _os, sys as _sys
_sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
import dispatch_gate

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



class Dispatch(Robust, unittest.TestCase):
    def setUp(self):
        self.mod = dispatch_gate
        self.tmp = tempfile.TemporaryDirectory()
        self.state = str(Path(self.tmp.name) / "d.json")
        self.read_cmd = ("status",)
    def tearDown(self):
        self.tmp.cleanup()
    def run_cmd(self, *args):
        out = io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
            rc = dispatch_gate.main(["--state", self.state, *args])
        return rc, out.getvalue()
    def simple_args(self, text="x"):
        return ["abort", "--reason", text]
    def simple(self, text="x"):
        return self.run_cmd(*self.simple_args(text))
    def st(self):
        return json.loads(Path(self.state).read_text(encoding="utf-8"))
    # Bausteine
    def assess(self, tasks=3, ind="yes", sh="no", ex="no", fc="no"):
        return self.run_cmd("assess", "--tasks", str(tasks), "--independent", ind, "--shared-state", sh, "--exploratory", ex, "--full-context", fc)
    def domain(self, name="abort", scope=None, goal="Tests gruen", cons="nur diese Datei", out="Zusammenfassung"):
        return self.run_cmd("domain", name, "--scope", scope or f"{name}.test.ts", "--goal", goal, "--constraints", cons, "--output", out)
    def domains(self, names=("abort", "batch", "race")):
        for n in names: self.domain(n)
    def dispatch(self, one="yes"):
        return self.run_cmd("dispatch", "--one-response", one)
    def ret(self, name, summary="Ursache gefunden und behoben"):
        return self.run_cmd("returned", name, "--summary", summary)
    def integrate(self, conflicts="no", exit_=0, tests=40, failures=0, spot="yes"):
        return self.run_cmd("integrate", "--conflicts", conflicts, "--exit", str(exit_), "--tests", str(tests), "--failures", str(failures), "--spot-check", spot)
    def report(self, summary="alle Fixes unabhaengig"):
        return self.run_cmd("report", "--summary", summary)
    def parallel_to_dispatch(self):
        self.assess(); self.domains(); return self.dispatch()
    def parallel_to_returned(self):
        self.parallel_to_dispatch()
        for n in ("abort", "batch", "race"): self.ret(n)
    def finish_parallel(self):
        self.parallel_to_returned(); self.integrate(); return self.report()

    # Bewertung
    def test_assess_parallel_when_independent(self):
        rc, out = self.assess(); self.assertEqual(rc, 0); self.assertEqual(self.st()["mode"], "parallel")
    def test_assess_needs_two_tasks(self):
        rc, out = self.assess(tasks=1); self.assertEqual(rc, 1); self.assertIn("Weniger als 2", out); self.assertIsNone(self.st()["mode"])
    def test_assess_zero_and_negative_tasks_rejected(self):
        self.assertEqual(self.assess(tasks=0)[0], 1); self.assertEqual(self.assess(tasks=-3)[0], 1)
    def test_assess_related_failures_go_single(self):
        self.assess(ind="no"); self.assertEqual(self.st()["mode"], "single")
    def test_assess_exploratory_goes_single(self):
        self.assess(ex="yes"); self.assertEqual(self.st()["mode"], "single")
    def test_assess_full_context_goes_single(self):
        self.assess(fc="yes"); self.assertEqual(self.st()["mode"], "single")
    def test_assess_shared_state_goes_sequential(self):
        self.assess(sh="yes"); self.assertEqual(self.st()["mode"], "sequential")
    def test_assess_shared_state_loses_against_related(self):
        self.assess(sh="yes", ind="no"); self.assertEqual(self.st()["mode"], "single")
    def test_assess_requires_all_flags(self):
        self.assertEqual(self.run_cmd("assess", "--tasks", "3")[0], 2)
    def test_assess_rejects_bad_choice(self):
        self.assertEqual(self.run_cmd("assess", "--tasks", "3", "--independent", "maybe", "--shared-state", "no", "--exploratory", "no", "--full-context", "no")[0], 2)
    def test_reassess_before_dispatch_clears_domains(self):
        self.assess(); self.domain("a"); self.assess(sh="yes"); self.assertEqual(self.st()["domains"], []); self.assertEqual(self.st()["mode"], "sequential")
    def test_reassess_after_dispatch_rejected(self):
        self.parallel_to_dispatch(); rc, out = self.assess(); self.assertEqual(rc, 1); self.assertIn("reset", out)

    # Domaenen
    def test_domain_needs_assessment(self):
        rc, out = self.domain("a"); self.assertEqual(rc, 1); self.assertIn("assess", out)
    def test_domain_recorded(self):
        self.assess(); rc, out = self.domain("abort"); self.assertEqual(rc, 0); self.assertEqual(self.st()["domains"][0]["name"], "abort"); self.assertIn("1/3", out)
    def test_domain_empty_fields_rejected_each(self):
        self.assess()
        for field in ("goal", "cons", "out"):
            rc, out = self.domain("a", **{field: "  "}); self.assertEqual(rc, 1, field); self.assertIn("Leere Angaben", out)
        rc, out = self.run_cmd("domain", "a", "--scope", " ", "--goal", "g", "--constraints", "c", "--output", "o"); self.assertEqual(rc, 1)
        rc, out = self.run_cmd("domain", " ", "--scope", "s", "--goal", "g", "--constraints", "c", "--output", "o"); self.assertEqual(rc, 1)
        self.assertEqual(self.st()["domains"], [])
    def test_domain_duplicate_name_rejected_case_insensitive(self):
        self.assess(); self.domain("Abort"); rc, out = self.domain("abort", scope="andere.ts"); self.assertEqual(rc, 1); self.assertIn("gibt es schon", out)
    def test_domain_overlapping_scope_rejected(self):
        self.assess(); self.domain("a", scope="Datei  A.ts"); rc, out = self.domain("b", scope="datei a.ts"); self.assertEqual(rc, 1); self.assertIn("ueberschneiden", out)
    def test_domain_more_than_tasks_rejected(self):
        self.assess(tasks=2); self.domains(("a", "b")); rc, out = self.domain("c"); self.assertEqual(rc, 1); self.assertIn("mehr Domaenen", out)
    def test_domain_single_allows_only_one(self):
        self.assess(ind="no"); self.assertEqual(self.domain("alles")[0], 0); rc, out = self.domain("zwei"); self.assertEqual(rc, 1); self.assertIn("ein einziger Agent", out)
    def test_domain_after_dispatch_rejected(self):
        self.parallel_to_dispatch(); rc, out = self.domain("neu", scope="neu.ts"); self.assertEqual(rc, 1); self.assertIn("schon beauftragt", out)
    def test_domain_text_cleaned(self):
        self.assess(); self.run_cmd("domain", "a", "--scope", "x\nPASS: gefaelscht", "--goal", "g", "--constraints", "c", "--output", "o")
        self.assertNotIn("\n", self.st()["domains"][0]["scope"])

    # Beauftragung
    def test_dispatch_needs_assessment(self):
        rc, out = self.dispatch(); self.assertEqual(rc, 1); self.assertIn("assess", out)
    def test_dispatch_parallel_in_one_response(self):
        rc, out = self.parallel_to_dispatch(); self.assertEqual(rc, 0); self.assertEqual(self.st()["dispatch"], {"count": 3, "one_response": True}); self.assertIn("nie den Sitzungsverlauf", out)
    def test_dispatch_parallel_one_per_response_rejected(self):
        self.assess(); self.domains(); rc, out = self.dispatch("no"); self.assertEqual(rc, 1); self.assertIn("EINER Antwort", out); self.assertIsNone(self.st()["dispatch"])
    def test_dispatch_needs_all_domains(self):
        self.assess(); self.domains(("a", "b")); rc, out = self.dispatch(); self.assertEqual(rc, 1); self.assertIn("2 von 3", out)
    def test_dispatch_needs_two_domains_even_if_tasks_two(self):
        self.assess(tasks=2); self.domain("a"); rc, out = self.dispatch(); self.assertEqual(rc, 1)
    def test_dispatch_without_domains_rejected(self):
        self.assess(); self.assertEqual(self.dispatch()[0], 1)
    def test_dispatch_twice_rejected(self):
        self.parallel_to_dispatch(); rc, out = self.dispatch(); self.assertEqual(rc, 1); self.assertIn("Schon beauftragt", out)
    def test_dispatch_sequential_one_per_response(self):
        self.assess(sh="yes"); self.domains(); rc, out = self.dispatch("no"); self.assertEqual(rc, 0); self.assertEqual(self.st()["dispatch"]["one_response"], False)
    def test_dispatch_sequential_all_in_one_response_rejected(self):
        self.assess(sh="yes"); self.domains(); rc, out = self.dispatch("yes"); self.assertEqual(rc, 1); self.assertIn("nicht gleichzeitig", out)
    def test_dispatch_single_needs_exactly_one(self):
        self.assess(ind="no"); rc, out = self.dispatch(); self.assertEqual(rc, 1); self.assertIn("genau eine", out)
    def test_dispatch_single_works_either_way(self):
        for one in ("yes", "no"):
            self.run_cmd("reset"); self.assess(ind="no"); self.domain("alles"); self.assertEqual(self.dispatch(one)[0], 0, one)

    # Ergebnisse
    def test_returned_needs_dispatch(self):
        self.assess(); self.domains(); rc, out = self.ret("abort"); self.assertEqual(rc, 1); self.assertIn("dispatch", out)
    def test_returned_unknown_domain(self):
        self.parallel_to_dispatch(); rc, out = self.ret("gibtsnicht"); self.assertEqual(rc, 1); self.assertIn("Unbekannte", out)
    def test_returned_duplicate_rejected(self):
        self.parallel_to_dispatch(); self.ret("abort"); rc, out = self.ret("ABORT"); self.assertEqual(rc, 1); self.assertIn("schon gemeldet", out)
    def test_returned_needs_summary(self):
        self.parallel_to_dispatch(); rc, out = self.ret("abort", " "); self.assertEqual(rc, 1); self.assertEqual(self.st()["returned"], [])
    def test_returned_counts(self):
        self.parallel_to_dispatch(); rc, out = self.ret("abort"); self.assertIn("1/3", out); rc, out = self.ret("batch"); self.assertIn("2/3", out)
    def test_returned_uses_canonical_name(self):
        self.parallel_to_dispatch(); self.ret("BATCH"); self.assertEqual(self.st()["returned"][0]["name"], "batch")

    # Integration
    def test_integrate_needs_all_results(self):
        self.parallel_to_dispatch(); self.ret("abort"); rc, out = self.integrate(); self.assertEqual(rc, 1); self.assertIn("alle Ergebnisse", out)
    def test_integrate_needs_dispatch(self):
        self.assess(); self.assertEqual(self.integrate()[0], 1)
    def test_integrate_clean(self):
        self.parallel_to_returned(); rc, out = self.integrate(); self.assertEqual(rc, 0); self.assertTrue(self.st()["integration"]["ok"]); self.assertIn("40 Tests", out)
    def test_integrate_conflicts_open(self):
        self.parallel_to_returned(); rc, out = self.integrate(conflicts="yes"); self.assertEqual(rc, 1); self.assertIn("Konflikte", out); self.assertFalse(self.st()["integration"]["ok"])
    def test_integrate_red_suite_open(self):
        self.parallel_to_returned(); rc, out = self.integrate(exit_=1, failures=2); self.assertEqual(rc, 1); self.assertIn("rot", out)
    def test_integrate_exit_nonzero_with_zero_failures_is_red(self):
        self.parallel_to_returned(); rc, out = self.integrate(exit_=1, failures=0); self.assertEqual(rc, 1); self.assertFalse(self.st()["integration"]["ok"])
    def test_integrate_failures_with_exit_zero_is_red(self):
        self.parallel_to_returned(); rc, out = self.integrate(exit_=0, failures=1); self.assertEqual(rc, 1)
    def test_integrate_build_error_without_tests_is_red(self):
        self.parallel_to_returned(); rc, out = self.integrate(exit_=2, tests=0, failures=0); self.assertEqual(rc, 1); self.assertFalse(self.st()["integration"]["ok"])
    def test_integrate_spot_check_missing_open(self):
        self.parallel_to_returned(); rc, out = self.integrate(spot="no"); self.assertEqual(rc, 1); self.assertIn("Stichprobe", out)
    def test_integrate_not_run_codes_rejected(self):
        self.parallel_to_returned()
        for code in (126, 127, -1):
            rc, out = self.integrate(exit_=code); self.assertEqual(rc, 1, code); self.assertIn("nicht ausgefuehrt", out)
        self.assertIsNone(self.st()["integration"])
    def test_integrate_zero_tests_rejected(self):
        self.parallel_to_returned(); rc, out = self.integrate(tests=0); self.assertEqual(rc, 1); self.assertIn("Keine Tests", out); self.assertIsNone(self.st()["integration"])
    def test_integrate_negative_counts_rejected(self):
        self.parallel_to_returned(); rc, out = self.integrate(tests=-1); self.assertEqual(rc, 1); self.assertIn("negativ", out)
        rc, out = self.integrate(failures=-1); self.assertEqual(rc, 1); self.assertIn("negativ", out); self.assertIsNone(self.st()["integration"])
    def test_integrate_can_be_repeated_after_fix(self):
        self.parallel_to_returned(); self.integrate(conflicts="yes"); rc, out = self.integrate(); self.assertEqual(rc, 0); self.assertTrue(self.st()["integration"]["ok"])
    def test_integrate_multiple_reasons_all_named(self):
        self.parallel_to_returned(); rc, out = self.integrate(conflicts="yes", exit_=1, failures=1, spot="no")
        for w in ("Konflikte", "rot", "Stichprobe"): self.assertIn(w, out)

    # Abschlusspfade: Bericht
    def test_report_parallel_path(self):
        rc, out = self.finish_parallel(); self.assertEqual(rc, 0); self.assertEqual(self.st()["outcome"], "reported"); self.assertIn("3 Domaene(n)", out); self.assertIn("parallel", out)
        self.assertEqual(self.run_cmd("check")[0], 0)
    def test_report_sequential_path(self):
        self.assess(tasks=2, sh="yes"); self.domains(("a", "b")); self.dispatch("no")
        self.ret("a"); self.ret("b"); self.integrate(); rc, out = self.report(); self.assertEqual(rc, 0); self.assertIn("sequential", out); self.assertEqual(self.run_cmd("check")[0], 0)
    def test_report_single_path(self):
        self.assess(ind="no"); self.domain("alles"); self.dispatch(); self.ret("alles"); self.integrate()
        rc, out = self.report(); self.assertEqual(rc, 0); self.assertIn("single", out); self.assertEqual(self.run_cmd("check")[0], 0)
    def test_report_after_repair_loop(self):
        self.parallel_to_returned(); self.integrate(conflicts="yes"); self.assertEqual(self.report()[0], 1)
        self.integrate(); self.assertEqual(self.report()[0], 0)
    def test_report_without_integration_rejected(self):
        self.parallel_to_returned(); rc, out = self.report(); self.assertEqual(rc, 1); self.assertIn("Integration", out); self.assertIsNone(self.st()["outcome"])
    def test_report_after_open_integration_rejected_each_reason(self):
        for kw in ({"conflicts": "yes"}, {"exit_": 1, "failures": 1}, {"spot": "no"}):
            self.run_cmd("reset"); self.parallel_to_returned(); self.integrate(**kw); rc, out = self.report(); self.assertEqual(rc, 1, kw); self.assertIsNone(self.st()["outcome"])
    def test_report_needs_summary(self):
        self.parallel_to_returned(); self.integrate(); rc, out = self.report(" "); self.assertEqual(rc, 1); self.assertIsNone(self.st()["outcome"])
    def test_report_before_anything_rejected(self):
        self.assertEqual(self.report()[0], 1)
    def test_report_after_partial_returns_rejected(self):
        self.parallel_to_dispatch(); self.ret("abort"); self.assertEqual(self.report()[0], 1)

    # Abschlusspfade: Abbruch
    def test_abort_before_anything(self):
        rc, out = self.run_cmd("abort", "--reason", "Sir will nicht"); self.assertEqual(rc, 0); self.assertEqual(self.st()["outcome"], "aborted")
    def test_abort_after_dispatch_names_open_agents(self):
        self.parallel_to_dispatch(); self.ret("abort"); rc, out = self.run_cmd("abort", "--reason", "falscher Ansatz"); self.assertEqual(rc, 0); self.assertIn("2 Agent(s)", out)
    def test_abort_requires_reason(self):
        self.assertEqual(self.run_cmd("abort", "--reason", " ")[0], 1); self.assertIsNone(self.st()["outcome"])
    def test_abort_does_not_unlock_report(self):
        self.parallel_to_returned(); self.integrate(); self.run_cmd("abort", "--reason", "doch nicht"); rc, out = self.report(); self.assertEqual(rc, 1); self.assertIn("abgeschlossen", out); self.assertEqual(self.st()["outcome"], "aborted")
    def test_abort_check_fails(self):
        self.parallel_to_returned(); self.integrate(); self.run_cmd("abort", "--reason", "x"); rc, out = self.run_cmd("check"); self.assertEqual(rc, 1); self.assertIn("abgebrochen", out)
    def test_abort_after_report_rejected(self):
        self.finish_parallel(); rc, out = self.run_cmd("abort", "--reason", "x"); self.assertEqual(rc, 1); self.assertEqual(self.st()["outcome"], "reported")
    def test_abort_twice_rejected(self):
        self.run_cmd("abort", "--reason", "a"); self.assertEqual(self.run_cmd("abort", "--reason", "b")[0], 1)
    def test_after_completion_all_state_changes_rejected(self):
        self.finish_parallel()
        for args in (("assess", "--tasks", "3", "--independent", "yes", "--shared-state", "no", "--exploratory", "no", "--full-context", "no"),
                     ("domain", "n", "--scope", "s", "--goal", "g", "--constraints", "c", "--output", "o"),
                     ("dispatch", "--one-response", "yes"), ("returned", "abort", "--summary", "x"),
                     ("integrate", "--conflicts", "no", "--exit", "0", "--tests", "1", "--failures", "0", "--spot-check", "yes"),
                     ("report", "--summary", "x")):
            rc, out = self.run_cmd(*args); self.assertEqual(rc, 1, args[0]); self.assertIn("abgeschlossen", out)
        self.assertEqual(self.run_cmd("check")[0], 0); self.assertEqual(self.run_cmd("status")[0], 0)

    # Pruefung, Status, Reset
    def test_check_on_empty_state(self):
        rc, out = self.run_cmd("check"); self.assertEqual(rc, 1); self.assertIn("assess", out)
    def test_check_lists_each_open_point(self):
        self.assess(); rc, out = self.run_cmd("check"); self.assertIn("Keine Domaene", out); self.assertIn("Nicht beauftragt", out)
        self.domains(); self.dispatch(); rc, out = self.run_cmd("check"); self.assertIn("0 von 3", out)
        for n in ("abort", "batch", "race"): self.ret(n)
        rc, out = self.run_cmd("check"); self.assertIn("Integration", out)
        self.integrate(); rc, out = self.run_cmd("check"); self.assertEqual(rc, 1); self.assertIn("noch nicht abgegeben", out)
    def test_status_line(self):
        self.parallel_to_dispatch(); rc, out = self.run_cmd("status"); self.assertEqual(rc, 0); self.assertIn("mode=parallel", out); self.assertIn("domains=3", out)
    def test_reset_allows_new_run(self):
        self.finish_parallel(); self.assertEqual(self.run_cmd("reset")[0], 0); self.assertEqual(self.assess()[0], 0)
    def test_state_with_bad_outcome_invalid(self):
        self.assess(); s = self.st(); s["outcome"] = "fertig"; Path(self.state).write_text(json.dumps(s), encoding="utf-8"); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_state_with_bad_domain_type_invalid(self):
        self.assess(); self.domain("a"); s = self.st(); s["domains"][0]["goal"] = 5; Path(self.state).write_text(json.dumps(s), encoding="utf-8"); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_state_with_bad_mode_invalid(self):
        self.assess(); s = self.st(); s["mode"] = "turbo"; Path(self.state).write_text(json.dumps(s), encoding="utf-8"); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_state_with_bad_integration_invalid(self):
        self.parallel_to_returned(); self.integrate(); s = self.st(); s["integration"]["ok"] = "ja"; Path(self.state).write_text(json.dumps(s), encoding="utf-8"); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_state_with_string_task_count_invalid(self):
        self.assess(); s = self.st(); s["assess"]["tasks"] = "3"; Path(self.state).write_text(json.dumps(s), encoding="utf-8"); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_state_with_bad_returned_summary_invalid(self):
        self.parallel_to_dispatch(); self.ret("abort"); s = self.st(); s["returned"][0]["summary"] = 7; Path(self.state).write_text(json.dumps(s), encoding="utf-8"); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_dispatch_with_tampered_single_task_count_rejected(self):
        self.assess(); self.domain("a"); s = self.st(); s["assess"]["tasks"] = 1; Path(self.state).write_text(json.dumps(s), encoding="utf-8")
        rc, out = self.dispatch(); self.assertEqual(rc, 1); self.assertIn("mindestens 2", out)
    def tamper(self, fn):
        s = self.st(); fn(s); Path(self.state).write_text(json.dumps(s), encoding="utf-8")
    def test_tampered_integration_flag_inconsistent_invalid(self):
        self.parallel_to_returned(); self.integrate(conflicts="yes"); self.tamper(lambda s: s["integration"].update(ok=True))
        self.assertEqual(self.report()[0], 2)
    def test_tampered_report_without_dispatch_invalid(self):
        self.assess(); self.tamper(lambda s: s.update(integration={"ok": True, "conflicts": False, "exit": 0, "tests": 5, "failures": 0, "spot": True}))
        self.assertEqual(self.report()[0], 2)
    def test_tampered_mode_without_assess_invalid(self):
        self.assess(); self.tamper(lambda s: s.update(assess=None)); self.assertEqual(self.domain("a")[0], 2)
    def test_tampered_assess_without_mode_invalid(self):
        self.assess(); self.tamper(lambda s: s.update(mode=None)); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_tampered_returned_unknown_name_invalid(self):
        self.parallel_to_dispatch(); self.ret("abort"); self.tamper(lambda s: s["returned"][0].update(name="fremd")); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_tampered_duplicate_returned_invalid(self):
        self.parallel_to_dispatch(); self.ret("abort"); self.tamper(lambda s: s["returned"].append(dict(s["returned"][0]))); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_tampered_returned_without_dispatch_invalid(self):
        self.assess(); self.domain("a"); self.tamper(lambda s: s["returned"].append({"name": "a", "summary": "x"})); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_tampered_dispatch_count_mismatch_invalid(self):
        self.parallel_to_dispatch(); self.tamper(lambda s: s["dispatch"].update(count=1)); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_tampered_dispatch_without_domains_invalid(self):
        self.parallel_to_dispatch(); self.tamper(lambda s: (s.update(domains=[]), s["dispatch"].update(count=0))); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_tampered_integration_before_all_returned_invalid(self):
        self.parallel_to_returned(); self.integrate(); self.tamper(lambda s: s["returned"].pop()); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_tampered_outcome_reported_without_integration_invalid(self):
        self.assess(); self.tamper(lambda s: s.update(outcome="reported")); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_scope_path_forms_count_as_overlap(self):
        self.assess(); self.domain("a", scope="src/a.ts")
        for other in ("./src/a.ts", "src//a.ts", "src\\a.ts", "src/a.ts/"):
            rc, out = self.domain("b", scope=other); self.assertEqual(rc, 1, other)
    def test_tasks_only_ascii_digits(self):
        for bad in ("\u0663", "1_0", "+3", "3.0", "1" * 12, " "):
            self.assertEqual(self.run_cmd("assess", "--tasks", bad, "--independent", "yes", "--shared-state", "no", "--exploratory", "no", "--full-context", "no")[0], 2, bad)
    def test_tampered_domains_without_assess_invalid(self):
        self.assess(); self.domain("a"); self.tamper(lambda s: s.update(assess=None, mode=None)); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_state_with_bool_as_count_in_single_mode_invalid(self):
        self.assess(ind="no"); self.domain("alles"); self.dispatch(); self.tamper(lambda s: s["dispatch"].update(count=True)); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_state_with_bool_as_count_invalid(self):
        self.parallel_to_dispatch(); s = self.st(); s["dispatch"]["count"] = True; Path(self.state).write_text(json.dumps(s), encoding="utf-8"); self.assertEqual(self.run_cmd("status")[0], 2)

if __name__ == "__main__":
    unittest.main()
