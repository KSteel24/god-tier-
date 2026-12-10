import contextlib, io, json, os, tempfile, threading, time, unittest
from pathlib import Path
import os as _os, sys as _sys
_sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
import review_gate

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



class Review(Robust, unittest.TestCase):
    def setUp(self):
        self.mod = review_gate
        self.tmp = tempfile.TemporaryDirectory()
        self.state = str(Path(self.tmp.name) / "r.json")
        self.read_cmd = ("status",)
    def tearDown(self):
        self.tmp.cleanup()
    def run_cmd(self, *args):
        out = io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
            rc = review_gate.main(["--state", self.state, *args])
        return rc, out.getvalue()
    def simple_args(self, text="x"):
        return ["abort", "--reason", text]
    def simple(self, text="x"):
        return self.run_cmd(*self.simple_args(text))
    def st(self):
        return json.loads(Path(self.state).read_text(encoding="utf-8"))
    def item(self, i=1):
        return self.st()["items"][i - 1]
    def tamper(self, fn):
        s = self.st(); fn(s); Path(self.state).write_text(json.dumps(s), encoding="utf-8")
    # Bausteine
    def intake(self, n=1, source="partner"):
        return self.run_cmd("intake", "--items", str(n), "--source", source)
    def und(self, i=1, text="Pfad pruefen"):
        return self.run_cmd("understand", str(i), "--restated", text)
    def unclear(self, i=1, q="Was ist gemeint"):
        return self.run_cmd("unclear", str(i), "--question", q)
    def ver(self, i=1, result="correct", five="yes", check="grep nach Verwendungen"):
        return self.run_cmd("verify", str(i), "--result", result, "--check", check, "--five", five)
    def dec(self, i=1, decision="implement", kind="simple", text="passt zur Codebasis", evidence=None):
        a = ["decide", str(i), decision, "--text", text]
        if kind: a += ["--kind", kind]
        if evidence: a += ["--evidence", evidence]
        return self.run_cmd(*a)
    def fix(self, i=1, exit_=0, tests=12, failures=0):
        return self.run_cmd("fixed", str(i), "--exit", str(exit_), "--tests", str(tests), "--failures", str(failures))
    def regr(self, exit_=0, tests=40, failures=0):
        return self.run_cmd("regression", "--exit", str(exit_), "--tests", str(tests), "--failures", str(failures))
    def answer(self, i=1, then="drop", kind=None, text="Sir: entfernen"):
        a = ["answer", str(i), "--then", then, "--text", text]
        if kind: a += ["--kind", kind]
        return self.run_cmd(*a)
    def reverse(self, i=1, kind="simple", text="Geprueft: die API gibt es in Version 13, Umsetzung folgt."):
        return self.run_cmd("reverse", str(i), "--kind", kind, "--text", text)
    def reply(self, i=1, kind="fix", target="thread", inline="yes", text="Behoben in parser.py."):
        return self.run_cmd("reply", str(i), "--kind", kind, "--target", target, "--inline", inline, "--text", text)
    def report(self):
        return self.run_cmd("report")
    def partner_ready(self, kind="simple"):
        self.intake(); self.und(); return self.dec(kind=kind)
    def external_ready(self):
        self.intake(1, "external"); self.und(); self.ver(); return self.dec()
    def finish_partner(self):
        self.partner_ready(); self.fix(); self.regr(); return self.report()

    # Aufnahme
    def test_intake_creates_items(self):
        rc, out = self.intake(3); self.assertEqual(rc, 0); self.assertEqual([x["id"] for x in self.st()["items"]], [1, 2, 3]); self.assertEqual(self.st()["source"], "partner")
    def test_intake_bounds(self):
        for n in (0, -1, 100): self.assertEqual(self.intake(n)[0], 1, n)
        self.assertEqual(self.intake(99)[0], 0)
    def test_intake_twice_rejected(self):
        self.intake(); rc, out = self.intake(2); self.assertEqual(rc, 1); self.assertIn("reset", out); self.assertEqual(len(self.st()["items"]), 1)
    def test_intake_bad_source(self):
        self.assertEqual(self.run_cmd("intake", "--items", "1", "--source", "bot")[0], 2)
    def test_commands_need_intake(self):
        for args in (("understand", "1", "--restated", "x"), ("unclear", "1", "--question", "x"), ("report",), ("regression", "--exit", "0", "--tests", "1", "--failures", "0")):
            rc, out = self.run_cmd(*args); self.assertEqual(rc, 1, args[0]); self.assertIn("intake", out)
    def test_unknown_item_rejected(self):
        self.intake(); rc, out = self.und(5); self.assertEqual(rc, 1); self.assertIn("gibt es nicht", out)
        self.assertEqual(self.und(0)[0], 1)
        self.assertEqual(self.run_cmd("understand", "-1", "--restated", "x")[0], 1)

    # Verstehen und Unklarheit
    def test_understand_records(self):
        self.intake(); rc, out = self.und(); self.assertEqual(rc, 0); self.assertEqual(self.item()["state"], "understood"); self.assertEqual(self.item()["restated"], "Pfad pruefen")
    def test_understand_needs_text(self):
        self.intake(); rc, out = self.und(text=" "); self.assertEqual(rc, 1); self.assertEqual(self.item()["state"], "new")
    def test_understand_twice_rejected(self):
        self.intake(); self.und(); rc, out = self.und(); self.assertEqual(rc, 1); self.assertIn("schon", out)
    def test_unclear_blocks_implementation_of_all_items(self):
        self.intake(2); self.und(1); self.und(2); self.unclear(2); rc, out = self.dec(1); self.assertEqual(rc, 1); self.assertIn("Unklare", out); self.assertEqual(self.item(1)["state"], "understood")
    def test_unclear_needs_question(self):
        self.intake(); rc, out = self.unclear(q=" "); self.assertEqual(rc, 1); self.assertEqual(self.item()["state"], "new")
    def test_unclear_after_decision_rejected(self):
        self.partner_ready(); rc, out = self.unclear(); self.assertEqual(rc, 1)
    def test_unclear_then_clarified_path(self):
        self.intake(2); self.und(1); self.unclear(2); self.assertEqual(self.dec(1)[0], 1)
        self.und(2); self.assertEqual(self.dec(1)[0], 0); self.assertEqual(self.dec(2)[0], 0)
    def test_unclear_item_cannot_be_decided(self):
        self.intake(); self.unclear(); self.assertEqual(self.dec()[0], 1); self.assertEqual(self.dec(decision="ask", kind=None)[0], 1)
    def test_unclear_blocks_fix_and_report(self):
        self.intake(2); self.und(1); self.dec(1); self.unclear(2); rc, out = self.fix(1); self.assertEqual(rc, 1); self.assertIn("klaeren", out); self.assertEqual(self.report()[0], 1)
    def test_unclear_item_can_be_asked_about(self):
        self.intake(); self.unclear(); self.assertEqual(self.reply(kind="clarify", target="chat", inline="no", text="Bitte Punkt 1 praezisieren.")[0], 0)
    def test_unclear_from_understood_allowed(self):
        self.intake(); self.und(); self.assertEqual(self.unclear()[0], 0); self.assertEqual(self.item()["state"], "unclear")

    # Pruefung
    def test_verify_records(self):
        self.intake(); self.und(); rc, out = self.ver(result="wrong"); self.assertEqual(rc, 0); self.assertEqual(self.item()["result"], "wrong")
    def test_verify_needs_understanding(self):
        self.intake(); rc, out = self.ver(); self.assertEqual(rc, 1); self.assertIn("understand", out)
    def test_verify_needs_check_text(self):
        self.intake(); self.und(); rc, out = self.ver(check=" "); self.assertEqual(rc, 1); self.assertIsNone(self.item()["result"])
    def test_verify_external_needs_five_checks(self):
        self.intake(1, "external"); self.und(); rc, out = self.ver(five="no"); self.assertEqual(rc, 1); self.assertIn("fuenf", out); self.assertIsNone(self.item()["result"])
    def test_verify_partner_does_not_need_five(self):
        self.intake(); self.und(); self.assertEqual(self.ver(five="no")[0], 0)
    def test_verify_bad_result_choice(self):
        self.intake(); self.und(); self.assertEqual(self.run_cmd("verify", "1", "--result", "maybe", "--check", "x")[0], 2)
    def test_verify_after_decision_rejected(self):
        self.external_ready(); self.assertEqual(self.ver()[0], 1)
    def test_verify_can_be_redone_before_decision(self):
        self.intake(); self.und(); self.ver(result="wrong"); self.ver(result="correct"); self.assertEqual(self.item()["result"], "correct")

    # Entscheidung
    def test_decide_external_needs_verification(self):
        self.intake(1, "external"); self.und(); rc, out = self.dec(); self.assertEqual(rc, 1); self.assertIn("verify", out)
    def test_decide_partner_may_skip_verification(self):
        self.intake(); self.und(); self.assertEqual(self.dec()[0], 0); self.assertEqual(self.item()["state"], "implement")
    def test_decide_needs_understanding(self):
        self.intake(); rc, out = self.dec(); self.assertEqual(rc, 1); self.assertIn("understand", out)
    def test_decide_needs_text(self):
        self.intake(); self.und(); rc, out = self.dec(text=" "); self.assertEqual(rc, 1); self.assertEqual(self.item()["state"], "understood")
    def test_decide_implement_needs_kind(self):
        self.intake(); self.und(); rc, out = self.dec(kind=None); self.assertEqual(rc, 1); self.assertIn("--kind", out)
    def test_decide_twice_rejected(self):
        self.partner_ready(); self.assertEqual(self.dec()[0], 1)
    def test_decide_by_result_matrix(self):
        allowed = {"correct": {"implement", "ask"}, "wrong": {"pushback", "ask"}, "unverifiable": {"ask"}, "unused": {"ask"}, "conflict": {"ask"}}
        for result, ok in allowed.items():
            for decision in ("implement", "pushback", "ask"):
                self.run_cmd("reset"); self.intake(1, "external"); self.und(); self.ver(result=result)
                rc, out = self.dec(decision=decision, evidence="Test x belegt es")
                self.assertEqual(rc == 0, decision in ok, (result, decision, out))
    def test_decide_pushback_needs_evidence(self):
        self.intake(1, "external"); self.und(); self.ver(result="wrong"); rc, out = self.dec(decision="pushback", kind=None); self.assertEqual(rc, 1); self.assertIn("--evidence", out)
        rc, out = self.dec(decision="pushback", kind=None, evidence=" "); self.assertEqual(rc, 1)
    def test_decide_pushback_without_verification_rejected_for_partner(self):
        self.intake(); self.und(); rc, out = self.dec(decision="pushback", kind=None, evidence="Test x"); self.assertEqual(rc, 1)
    def test_decide_ask_sets_asked(self):
        self.intake(1, "external"); self.und(); self.ver(result="unused"); rc, out = self.dec(decision="ask", kind=None, text="Wird nicht aufgerufen: entfernen (YAGNI)?")
        self.assertEqual(rc, 0); self.assertEqual(self.item()["state"], "asked"); self.assertIn("Sir fragen", out)
    def test_decide_kind_stored(self):
        for k in ("blocking", "simple", "complex"):
            self.run_cmd("reset"); self.partner_ready(k); self.assertEqual(self.item()["kind"], k)

    # Antwort von Sir
    def ask_state(self):
        self.intake(1, "external"); self.und(); self.ver(result="unused"); self.dec(decision="ask", kind=None, text="YAGNI?")
    def test_answer_drop_path(self):
        self.ask_state(); rc, out = self.answer(); self.assertEqual(rc, 0); self.assertEqual(self.item()["state"], "dropped"); self.assertEqual(self.report()[0], 0)
    def test_answer_implement_path(self):
        self.ask_state(); rc, out = self.answer(then="implement", kind="simple"); self.assertEqual(rc, 0); self.assertEqual(self.item()["state"], "implement")
        self.fix(); self.regr(); self.assertEqual(self.report()[0], 0)
    def test_answer_implement_needs_kind(self):
        self.ask_state(); rc, out = self.answer(then="implement"); self.assertEqual(rc, 1); self.assertEqual(self.item()["state"], "asked")
    def test_answer_needs_text(self):
        self.ask_state(); self.assertEqual(self.answer(text=" ")[0], 1)
    def test_answer_only_to_asked(self):
        self.partner_ready(); rc, out = self.answer(); self.assertEqual(rc, 1); self.assertIn("Frage", out)
    def test_answer_implement_blocked_by_unclear(self):
        self.intake(2, "external"); self.und(1); self.ver(1, "unused"); self.dec(1, "ask", None, "YAGNI?"); self.unclear(2)
        rc, out = self.answer(1, "implement", "simple"); self.assertEqual(rc, 1); self.assertIn("Unklare", out)
    def test_unanswered_question_blocks_report(self):
        self.ask_state(); rc, out = self.report(); self.assertEqual(rc, 1); self.assertIn("Antwort von Sir", out)
    def test_unanswered_question_does_not_block_other_fixes(self):
        self.intake(2); self.und(1); self.und(2); self.ver(2, "unused"); self.dec(2, "ask", None, "YAGNI?"); self.dec(1)
        self.assertEqual(self.fix(1)[0], 0)

    # Umsetzung
    def test_fixed_records_and_tests(self):
        self.partner_ready(); rc, out = self.fix(); self.assertEqual(rc, 0); self.assertEqual(self.item()["state"], "fixed"); self.assertEqual(self.item()["fix"]["tests"], 12)
    def test_fixed_needs_decision(self):
        self.intake(); self.und(); rc, out = self.fix(); self.assertEqual(rc, 1); self.assertIn("beschlossene", out)
    def test_fixed_needs_all_items_decided(self):
        self.intake(2); self.und(1); self.dec(1); rc, out = self.fix(1); self.assertEqual(rc, 1); self.assertIn("offen: 2", out)
    def test_fixed_red_test_keeps_item_open(self):
        self.partner_ready(); rc, out = self.fix(exit_=1, failures=2); self.assertEqual(rc, 1); self.assertEqual(self.item()["state"], "implement"); self.assertIn("offen", out)
        rc, out = self.fix(); self.assertEqual(rc, 0); self.assertEqual(self.item()["state"], "fixed")
    def test_fixed_exit_nonzero_with_zero_failures_is_red(self):
        self.partner_ready(); rc, out = self.fix(exit_=1, failures=0); self.assertEqual(rc, 1); self.assertEqual(self.item()["state"], "implement")
    def test_fixed_failures_with_exit_zero_is_red(self):
        self.partner_ready(); rc, out = self.fix(exit_=0, failures=1); self.assertEqual(rc, 1); self.assertEqual(self.item()["state"], "implement")
    def test_fixed_not_run_codes_rejected(self):
        self.partner_ready()
        for code in (126, 127, -1):
            rc, out = self.fix(exit_=code); self.assertEqual(rc, 1, code); self.assertIn("nicht ausgefuehrt", out)
        self.assertIsNone(self.item()["fix"])
    def test_fixed_zero_tests_rejected(self):
        self.partner_ready(); rc, out = self.fix(tests=0); self.assertEqual(rc, 1); self.assertIn("Keine Tests", out)
    def test_fixed_negative_counts_rejected(self):
        self.partner_ready(); self.assertEqual(self.fix(tests=-1)[0], 1); rc, out = self.fix(failures=-1); self.assertEqual(rc, 1); self.assertIn("negativ", out)
    def test_fixed_twice_rejected(self):
        self.partner_ready(); self.fix(); self.assertEqual(self.fix()[0], 1)
    def test_fixed_order_blocking_simple_complex(self):
        self.intake(3); [self.und(i) for i in (1, 2, 3)]
        self.dec(1, kind="complex"); self.dec(2, kind="simple"); self.dec(3, kind="blocking")
        rc, out = self.fix(1); self.assertEqual(rc, 1); self.assertIn("blocking", out)
        rc, out = self.fix(2); self.assertEqual(rc, 1); self.assertIn("blocking", out)
        self.assertEqual(self.fix(3)[0], 0)
        rc, out = self.fix(1); self.assertEqual(rc, 1); self.assertIn("simple", out)
        self.assertEqual(self.fix(2)[0], 0); self.assertEqual(self.fix(1)[0], 0)
    def test_fixed_order_complex_waits_only_for_open_items(self):
        self.intake(2); self.und(1); self.und(2); self.dec(1, kind="blocking"); self.dec(2, kind="complex"); self.fix(1); self.assertEqual(self.fix(2)[0], 0)
    def test_fixed_order_same_kind_any_sequence(self):
        self.intake(2); self.und(1); self.und(2); self.dec(1); self.dec(2); self.assertEqual(self.fix(2)[0], 0); self.assertEqual(self.fix(1)[0], 0)

    # Regression
    def test_regression_after_all_fixed(self):
        self.partner_ready(); self.fix(); rc, out = self.regr(); self.assertEqual(rc, 0); self.assertTrue(self.st()["regression"]["ok"])
    def test_regression_needs_all_fixed(self):
        self.intake(2); self.und(1); self.und(2); self.dec(1); self.dec(2); self.fix(1); rc, out = self.regr(); self.assertEqual(rc, 1); self.assertIn("Noch nicht behoben: 2", out)
    def test_regression_needs_decisions(self):
        self.intake(); rc, out = self.regr(); self.assertEqual(rc, 1); self.assertIn("Offene", out)
    def test_regression_nothing_fixed_rejected(self):
        self.intake(1, "external"); self.und(); self.ver(result="wrong"); self.dec(decision="pushback", kind=None, evidence="Test x"); rc, out = self.regr(); self.assertEqual(rc, 1); self.assertIn("Nichts behoben", out)
    def test_regression_red_blocks_report(self):
        self.partner_ready(); self.fix(); rc, out = self.regr(exit_=1, failures=3); self.assertEqual(rc, 1); self.assertIn("rot", out)
        rc, out = self.report(); self.assertEqual(rc, 1); self.assertIn("rot", out)
    def test_regression_red_then_green(self):
        self.partner_ready(); self.fix(); self.regr(exit_=1, failures=3); self.assertEqual(self.regr()[0], 0); self.assertEqual(self.report()[0], 0)
    def test_regression_zero_tests_and_not_run_rejected(self):
        self.partner_ready(); self.fix()
        self.assertEqual(self.regr(tests=0)[0], 1)
        for code in (126, 127, -1): self.assertEqual(self.regr(exit_=code)[0], 1, code)
        self.assertIsNone(self.st()["regression"])
    def test_regression_failures_with_exit_zero_red(self):
        self.partner_ready(); self.fix(); rc, out = self.regr(exit_=0, failures=1); self.assertEqual(rc, 1); self.assertFalse(self.st()["regression"]["ok"])
    def test_regression_exit_nonzero_zero_failures_red(self):
        self.partner_ready(); self.fix(); rc, out = self.regr(exit_=2, failures=0); self.assertEqual(rc, 1); self.assertFalse(self.st()["regression"]["ok"])

    # Widerspruch, Korrektur, Antworten
    def pushed_state(self):
        self.intake(1, "external"); self.und(); self.ver(result="wrong"); self.dec(decision="pushback", kind=None, evidence="Build-Ziel 10.15, API braucht 13")
    def test_pushback_path(self):
        self.pushed_state(); self.assertEqual(self.report()[0], 1)
        rc, out = self.reply(kind="pushback", text="Build-Ziel ist 10.15, die API braucht 13."); self.assertEqual(rc, 0); self.assertEqual(self.item()["state"], "pushed")
        rc, out = self.report(); self.assertEqual(rc, 0); self.assertIn("1 mit Gegenargument", out); self.assertEqual(self.run_cmd("check")[0], 0)
    def test_pushback_unanswered_blocks_report(self):
        self.pushed_state(); rc, out = self.report(); self.assertEqual(rc, 1); self.assertIn("Widerspruch nicht beantwortet", out)
    def test_reply_pushback_only_for_pushback(self):
        self.partner_ready(); rc, out = self.reply(kind="pushback"); self.assertEqual(rc, 1); self.assertIn("kein Widerspruch", out)
    def test_reply_fix_only_when_fixed(self):
        self.partner_ready(); self.assertEqual(self.reply()[0], 1); self.fix(); self.assertEqual(self.reply()[0], 0); self.assertTrue(self.item()["replied"])
    def test_reply_clarify_needs_open_question(self):
        self.partner_ready(); self.assertEqual(self.reply(kind="clarify")[0], 1)
    def test_reply_clarify_on_asked(self):
        self.ask_state(); self.assertEqual(self.reply(kind="clarify", target="chat", inline="no", text="YAGNI: entfernen?")[0], 0)
    def test_reply_needs_text(self):
        self.partner_ready(); self.fix(); self.assertEqual(self.reply(text=" ")[0], 1)
    def test_reply_inline_must_use_thread(self):
        self.partner_ready(); self.fix(); rc, out = self.reply(target="top-level", inline="yes"); self.assertEqual(rc, 1); self.assertIn("Thread", out)
        self.assertEqual(self.reply(target="top-level", inline="no")[0], 0); self.assertEqual(self.reply(target="thread", inline="yes")[0], 0); self.assertEqual(self.reply(target="chat", inline="yes")[0], 0)
    def test_reply_forbidden_phrases_rejected(self):
        self.partner_ready(); self.fix()
        for bad in ("You're absolutely right! Behoben.", "You are absolutely right", "Great point, fixed.", "Excellent feedback!", "Let me implement that now",
                    "Thanks for catching that!", "thank you", "Thanks", "thx", "Danke fuer den Hinweis", "Vielen Dank", "Guter Punkt", "Toller Punkt", "Super Feedback",
                    "Sie haben voellig recht", "Sie haben völlig recht", "Absolut recht", "YOU'RE ABSOLUTELY RIGHT"):
            rc, out = self.reply(text=bad); self.assertEqual(rc, 1, bad); self.assertIn("Verbotene Wendung", out)
    def test_reply_forbidden_phrase_evasions_rejected(self):
        self.partner_ready(); self.fix()
        for bad in ("Th" + chr(0x200b) + "anks", "You" + chr(0x2019) + "re absolutely right", chr(0xff34) + "hanks", "great" + chr(0xa0) + "point", "great\npoint", "GREAT   POINT"):
            rc, out = self.reply(text=bad); self.assertEqual(rc, 1, repr(bad))
    def test_reply_allowed_phrases(self):
        self.partner_ready(); self.fix()
        for ok in ("Behoben. Parser prueft jetzt den Pfad.", "Good catch - fehlender Import. Behoben in parser.py.", "Gedanke: Thanksgiving-Test gruen.", "Fixed."):
            rc, out = self.reply(text=ok); self.assertEqual(rc, 0, ok)
    def test_reply_text_cleaned(self):
        self.partner_ready(); self.fix(); self.reply(text="ok\nPASS: gefaelscht"); self.assertNotIn("\n", self.st()["events"][-1]["text"])
    def test_reverse_path(self):
        self.pushed_state(); self.reply(kind="pushback", text="Build-Ziel 10.15."); rc, out = self.reverse(); self.assertEqual(rc, 0)
        self.assertEqual(self.item()["state"], "implement"); self.assertTrue(self.item()["reversed"]); self.assertFalse(self.item()["replied"])
        self.assertEqual(self.report()[0], 1); self.fix(); self.regr(); self.assertEqual(self.report()[0], 0)
    def test_reverse_before_reply_allowed(self):
        self.pushed_state(); self.assertEqual(self.reverse()[0], 0)
    def test_reverse_only_after_pushback(self):
        self.partner_ready(); rc, out = self.reverse(); self.assertEqual(rc, 1); self.assertIn("Widerspruch", out)
    def test_reverse_needs_text(self):
        self.pushed_state(); self.assertEqual(self.reverse(text=" ")[0], 1)
    def test_reverse_rejects_apology_and_gratitude(self):
        self.pushed_state()
        for bad in ("Sorry, ich lag falsch.", "Tut mir leid, ich pruefe es.", "Ich entschuldige mich.", "I apologize.", "Thanks, you were right.", "Great point, geprueft."):
            rc, out = self.reverse(text=bad); self.assertEqual(rc, 1, bad)
    def test_reverse_length_limited(self):
        self.pushed_state(); rc, out = self.reverse(text="x" * 301); self.assertEqual(rc, 1); self.assertIn("300", out); self.assertEqual(self.reverse(text="x" * 300)[0], 0)
    def test_reverse_blocked_by_unclear(self):
        self.intake(2, "external"); self.und(1); self.ver(1, "wrong"); self.dec(1, "pushback", None, "t", "Test x"); self.unclear(2)
        rc, out = self.reverse(1); self.assertEqual(rc, 1); self.assertIn("Unklare", out)
    def test_reply_correction_needs_reversal_and_short_text(self):
        self.pushed_state(); self.assertEqual(self.reply(kind="correction", text="Geprueft, du hast recht.")[0], 1)
        self.reverse(); self.assertEqual(self.reply(kind="correction", text="Geprueft: Version 13 hat die API. Setze um.")[0], 0)
        rc, out = self.reply(kind="correction", text="x" * 301); self.assertEqual(rc, 1); self.assertIn("300", out)
        self.assertEqual(self.reply(kind="correction", text="Sorry, falsch gelegen.")[0], 1)
        self.fix(); self.assertEqual(self.reply(kind="fix", text="Sorry, behoben.")[0], 0)

    # Bericht
    def test_report_partner_path(self):
        rc, out = self.finish_partner(); self.assertEqual(rc, 0); self.assertEqual(self.st()["outcome"], "reported"); self.assertIn("1 behoben", out); self.assertEqual(self.run_cmd("check")[0], 0)
    def test_report_external_path(self):
        self.external_ready(); self.fix(); self.regr(); self.assertEqual(self.report()[0], 0)
    def test_report_without_regression_rejected(self):
        self.partner_ready(); self.fix(); rc, out = self.report(); self.assertEqual(rc, 1); self.assertIn("Regressionslauf fehlt", out); self.assertIsNone(self.st()["outcome"])
    def test_report_open_items_rejected_each_state(self):
        cases = {"new": lambda: self.intake(), "unclear": lambda: (self.intake(), self.unclear()), "understood": lambda: (self.intake(), self.und()),
                 "implement": lambda: self.partner_ready(), "pushback": lambda: self.pushed_state(), "asked": lambda: self.ask_state()}
        for name, setup in cases.items():
            self.run_cmd("reset"); setup(); rc, out = self.report(); self.assertEqual(rc, 1, name); self.assertIsNone(self.st()["outcome"], name)
    def test_report_mixed_outcomes(self):
        self.intake(3, "external")
        for i in (1, 2, 3): self.und(i); self.ver(i, ["correct", "wrong", "unused"][i - 1])
        self.dec(1); self.dec(2, "pushback", None, "t", "Test x"); self.dec(3, "ask", None, "YAGNI?")
        self.assertEqual(self.report()[0], 1)
        self.fix(1); self.reply(2, "pushback", text="Test x belegt es."); self.answer(3); self.regr()
        rc, out = self.report(); self.assertEqual(rc, 0); self.assertIn("1 behoben, 1 mit Gegenargument beantwortet, 1 nach Entscheidung", out)
    def test_report_pushback_only_needs_no_regression(self):
        self.pushed_state(); self.reply(kind="pushback", text="Test x."); self.assertEqual(self.report()[0], 0)
    def test_report_dropped_only_needs_no_regression(self):
        self.ask_state(); self.answer(); self.assertEqual(self.report()[0], 0)
    def test_report_twice_rejected(self):
        self.finish_partner(); rc, out = self.report(); self.assertEqual(rc, 1); self.assertIn("abgeschlossen", out)

    # Abbruch
    def test_abort_without_intake(self):
        self.assertEqual(self.run_cmd("abort", "--reason", "Sir will nicht")[0], 0); self.assertEqual(self.st()["outcome"], "aborted")
    def test_abort_needs_reason(self):
        self.assertEqual(self.run_cmd("abort", "--reason", " ")[0], 1)
    def test_abort_mid_flow_blocks_everything(self):
        self.partner_ready(); self.run_cmd("abort", "--reason", "falscher Ansatz")
        for args in (("fixed", "1", "--exit", "0", "--tests", "1", "--failures", "0"), ("report",), ("understand", "1", "--restated", "x"),
                     ("intake", "--items", "1", "--source", "partner"), ("regression", "--exit", "0", "--tests", "1", "--failures", "0")):
            rc, out = self.run_cmd(*args); self.assertEqual(rc, 1, args[0]); self.assertIn("abgeschlossen", out)
    def test_abort_after_everything_does_not_unlock_report(self):
        self.partner_ready(); self.fix(); self.regr(); self.run_cmd("abort", "--reason", "doch nicht"); self.assertEqual(self.report()[0], 1); self.assertEqual(self.st()["outcome"], "aborted")
    def test_abort_check_fails(self):
        self.partner_ready(); self.fix(); self.regr(); self.run_cmd("abort", "--reason", "x"); rc, out = self.run_cmd("check"); self.assertEqual(rc, 1); self.assertIn("abgebrochen", out)
    def test_abort_after_report_rejected(self):
        self.finish_partner(); self.assertEqual(self.run_cmd("abort", "--reason", "x")[0], 1); self.assertEqual(self.st()["outcome"], "reported")
    def test_reset_after_completion(self):
        self.finish_partner(); self.assertEqual(self.run_cmd("reset")[0], 0); self.assertEqual(self.intake()[0], 0)

    # Pruefung, Status
    def test_check_empty_state(self):
        rc, out = self.run_cmd("check"); self.assertEqual(rc, 1); self.assertIn("intake", out)
    def test_check_lists_each_blocker(self):
        self.intake(2); self.und(1); self.unclear(2); rc, out = self.run_cmd("check")
        self.assertIn("Punkt 1 nicht entschieden", out); self.assertIn("Punkt 2 nicht entschieden", out)
    def test_check_names_all_open_kinds(self):
        self.intake(4, "external"); [self.und(i) for i in (1, 2, 3, 4)]
        self.ver(1); self.ver(2, "wrong"); self.ver(3, "unused"); self.dec(1); self.dec(2, "pushback", None, "t", "Test x"); self.dec(3, "ask", None, "YAGNI?")
        rc, out = self.run_cmd("check")
        for w in ("Punkt 1 nicht behoben", "Widerspruch nicht beantwortet", "Antwort von Sir fehlt", "Punkt 4 nicht entschieden"): self.assertIn(w, out)
    def test_check_requires_report(self):
        self.partner_ready(); self.fix(); self.regr(); rc, out = self.run_cmd("check"); self.assertEqual(rc, 1); self.assertIn("noch nicht abgegeben", out)
    def test_status_line(self):
        self.intake(2); self.und(1); rc, out = self.run_cmd("status"); self.assertEqual(rc, 0); self.assertIn("1:understood 2:new", out); self.assertIn("source=partner", out)
    def test_status_on_empty(self):
        rc, out = self.run_cmd("status"); self.assertEqual(rc, 0); self.assertIn("items=-", out)

    # Manipulierter Zustand
    def test_tampered_bad_item_state_invalid(self):
        self.intake(); self.tamper(lambda s: s["items"][0].update(state="fertig")); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_tampered_unknown_item_state_with_restatement_invalid(self):
        self.intake(); self.und(); self.tamper(lambda s: s["items"][0].update(state="fertig")); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_tampered_regression_with_one_open_item_among_fixed_invalid(self):
        self.intake(2); self.und(1); self.und(2); self.dec(1); self.dec(2); self.fix(1); self.fix(2); self.regr()
        self.tamper(lambda s: s["items"][1].update(state="implement")); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_tampered_item_ids_invalid(self):
        self.intake(2); self.tamper(lambda s: s["items"][1].update(id=5)); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_tampered_bad_field_types_invalid(self):
        for k, v in (("restated", 5), ("evidence", None), ("kind", "huge"), ("result", "great"), ("reversed", "no"), ("replied", 1), ("five", None), ("fix", {"exit": "0"})):
            self.run_cmd("reset"); self.intake(); self.tamper(lambda s: s["items"][0].update({k: v})); self.assertEqual(self.run_cmd("status")[0], 2, k)
    def test_tampered_bad_source_and_outcome_invalid(self):
        self.intake(); self.tamper(lambda s: s.update(source="bot")); self.assertEqual(self.run_cmd("status")[0], 2)
        self.run_cmd("reset"); self.intake(); self.tamper(lambda s: s.update(outcome="fertig")); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_tampered_source_without_items_invalid(self):
        self.intake(); self.tamper(lambda s: s.update(items=[])); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_tampered_items_without_source_invalid(self):
        self.intake(); self.tamper(lambda s: s.update(source=None)); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_tampered_fixed_without_evidence_invalid(self):
        self.partner_ready(); self.fix(); self.tamper(lambda s: s["items"][0].update(fix=None)); self.assertEqual(self.report()[0], 2)
        self.tamper(lambda s: s["items"][0].update(fix={"exit": 1, "tests": 5, "failures": 0})); self.assertEqual(self.run_cmd("status")[0], 2)
        self.tamper(lambda s: s["items"][0].update(fix={"exit": 0, "tests": 0, "failures": 0})); self.assertEqual(self.run_cmd("status")[0], 2)
        self.tamper(lambda s: s["items"][0].update(fix={"exit": 0, "tests": 5, "failures": 2})); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_tampered_implement_without_kind_invalid(self):
        self.partner_ready(); self.tamper(lambda s: s["items"][0].update(kind=None)); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_tampered_understood_without_restatement_invalid(self):
        self.intake(); self.und(); self.tamper(lambda s: s["items"][0].update(restated="")); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_tampered_unclear_without_question_invalid(self):
        self.intake(); self.unclear(); self.tamper(lambda s: s["items"][0].update(question="")); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_tampered_pushed_without_reply_or_evidence_invalid(self):
        self.pushed_state(); self.reply(kind="pushback", text="Test x."); self.tamper(lambda s: s["items"][0].update(replied=False)); self.assertEqual(self.run_cmd("status")[0], 2)
        self.tamper(lambda s: s["items"][0].update(replied=True, evidence="")); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_tampered_pushback_without_evidence_invalid(self):
        self.pushed_state(); self.tamper(lambda s: s["items"][0].update(evidence="")); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_tampered_external_without_verification_invalid(self):
        self.external_ready(); self.tamper(lambda s: s["items"][0].update(result=None)); self.assertEqual(self.run_cmd("status")[0], 2)
        self.tamper(lambda s: s["items"][0].update(result="correct", five=False)); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_tampered_regression_with_open_items_invalid(self):
        self.partner_ready(); self.fix(); self.regr(); self.tamper(lambda s: s["items"][0].update(state="implement")); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_tampered_regression_without_fixed_invalid(self):
        self.ask_state(); self.answer(); self.tamper(lambda s: s.update(regression={"ok": True, "exit": 0, "tests": 3, "failures": 0})); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_tampered_reported_with_open_items_invalid(self):
        self.partner_ready(); self.tamper(lambda s: s.update(outcome="reported")); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_tampered_bad_regression_type_invalid(self):
        self.partner_ready(); self.fix(); self.regr(); self.tamper(lambda s: s["regression"].update(ok="ja")); self.assertEqual(self.run_cmd("status")[0], 2)
    def test_tampered_bool_as_number_invalid(self):
        self.partner_ready(); self.fix(); self.tamper(lambda s: s["items"][0]["fix"].update(tests=True)); self.assertEqual(self.run_cmd("status")[0], 2)
    # Abnahme-Befunde
    def two_items_fixed_then_regressed(self):
        self.intake(2); self.und(1); self.und(2); self.dec(1); self.ver(2, "unused"); self.dec(2, "ask", None, "YAGNI?"); self.fix(1); self.regr()
    def test_answer_implement_after_regression_invalidates_regression(self):
        self.two_items_fixed_then_regressed(); rc, out = self.answer(2, "implement", "complex"); self.assertEqual(rc, 0)
        self.assertEqual(self.run_cmd("status")[0], 0); self.assertIsNone(self.st()["regression"])
        self.assertEqual(self.report()[0], 1); self.fix(2); self.assertEqual(self.report()[0], 1); self.regr(); self.assertEqual(self.report()[0], 0)
    def test_reverse_after_regression_invalidates_regression(self):
        self.intake(2, "external"); self.und(1); self.ver(1); self.dec(1); self.und(2); self.ver(2, "wrong"); self.dec(2, "pushback", None, "t", "Test x")
        self.fix(1); self.reply(2, "pushback", text="Test x belegt es."); self.regr()
        rc, out = self.reverse(2, "complex"); self.assertEqual(rc, 0); self.assertEqual(self.run_cmd("status")[0], 0); self.assertIsNone(self.st()["regression"])
        self.assertEqual(self.report()[0], 1)
    def test_answer_cannot_bypass_order_after_later_class_fixed(self):
        self.intake(2); self.und(1); self.und(2); self.ver(1, "unused"); self.dec(1, "ask", None, "YAGNI?"); self.dec(2, kind="complex"); self.fix(2)
        for kind in ("blocking", "simple"):
            rc, out = self.answer(1, "implement", kind); self.assertEqual(rc, 1, kind); self.assertIn("Reihenfolge", out); self.assertEqual(self.item(1)["state"], "asked")
        self.assertEqual(self.answer(1, "implement", "complex")[0], 0)
    def test_reverse_cannot_bypass_order_after_later_class_fixed(self):
        self.intake(2, "external"); self.und(1); self.ver(1, "wrong"); self.dec(1, "pushback", None, "t", "Test x"); self.und(2); self.ver(2); self.dec(2, kind="complex"); self.fix(2)
        rc, out = self.reverse(1, "blocking"); self.assertEqual(rc, 1); self.assertIn("Reihenfolge", out); self.assertEqual(self.item(1)["state"], "pushback")
        self.assertEqual(self.reverse(1, "complex")[0], 0)
    def test_answer_blocking_allowed_while_complex_still_pending(self):
        self.intake(2); self.und(1); self.und(2); self.ver(1, "unused"); self.dec(1, "ask", None, "YAGNI?"); self.dec(2, kind="complex")
        self.assertEqual(self.answer(1, "implement", "blocking")[0], 0)
    def test_answer_same_or_later_class_after_fix_allowed(self):
        self.intake(2); self.und(1); self.und(2); self.ver(1, "unused"); self.dec(1, "ask", None, "YAGNI?"); self.dec(2, kind="simple"); self.fix(2)
        self.assertEqual(self.answer(1, "implement", "simple")[0], 0)
    def test_lint_combining_marks_and_more_phrases(self):
        self.partner_ready(); self.fix()
        for bad in ("Th" + chr(0x0301) + "anks", "t" + chr(0x0307) + "hanks", "You're right.", "you are right", "Absolutely right", "Dankeschoen", "Dankesch" + chr(0xf6) + "n"):
            rc, out = self.reply(text=bad); self.assertEqual(rc, 1, repr(bad))
        rc, out = self.reply(text="You" + chr(0x2019) + "re right."); self.assertEqual(rc, 1)
        rc, out = self.reply(text="You" + chr(0x2019) + "re absolutely right!"); self.assertEqual(rc, 1)
        self.assertEqual(self.reply(text="You were right - ich habe X geprueft.")[0], 0)
    def test_decide_message_names_missing_verification(self):
        self.intake(); self.und(); rc, out = self.dec(decision="pushback", kind=None, evidence="Test x"); self.assertEqual(rc, 1); self.assertIn("ohne Pruefung", out); self.assertNotIn("None", out)
    def test_tampered_regression_flag_inconsistent_invalid(self):
        self.partner_ready(); self.fix(); self.regr(); self.tamper(lambda s: s["regression"].update(ok=True, exit=1)); self.assertEqual(self.run_cmd("status")[0], 2)
        self.tamper(lambda s: s["regression"].update(ok=False, exit=0, failures=0, tests=5)); self.assertEqual(self.run_cmd("status")[0], 2)
        self.tamper(lambda s: s["regression"].update(ok=True, exit=0, failures=0, tests=0)); self.assertEqual(self.run_cmd("status")[0], 2)
        self.tamper(lambda s: s["regression"].update(ok=1, exit=0, failures=0, tests=5)); self.assertEqual(self.run_cmd("status")[0], 2)

    def test_numbers_only_ascii_digits(self):
        self.intake()
        for bad in (chr(0x663), "1_0", "+3", "1" * 12): self.assertEqual(self.run_cmd("understand", bad, "--restated", "x")[0], 2, bad)

if __name__ == "__main__":
    unittest.main()
