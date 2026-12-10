import contextlib, io, json, os, tempfile, threading, time, unittest
from pathlib import Path
import os as _os, sys as _sys
_sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
import slop_gate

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



CLEAN = "Das Gate prueft Texte. Es liest eine Datei und zaehlt Befunde. Danach gibt es den Text frei oder nicht."

class Slop(Robust, unittest.TestCase):
    def setUp(self):
        self.mod = slop_gate
        self.tmp = tempfile.TemporaryDirectory()
        self.state = str(Path(self.tmp.name) / "s.json")
        self.read_cmd = ("status",)
    def tearDown(self):
        self.tmp.cleanup()
    def run_cmd(self, *args):
        out = io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
            rc = slop_gate.main(["--state", self.state, *args])
        return rc, out.getvalue()
    def write(self, text, name="t.md", raw=None):
        p = Path(self.tmp.name) / name
        if raw is not None: p.write_bytes(raw)
        else: p.write_text(text, encoding="utf-8")
        return str(p)
    def simple_args(self, text="x"):
        return ["check", self.write(CLEAN, "label.md"), "--label", text]
    def simple(self, text="x"):
        return self.run_cmd(*self.simple_args(text))
    def findings(self, text):
        return [(n, f) for _, n, f in slop_gate.lint(text)]
    def names(self, text):
        return {n for _, n, _ in slop_gate.lint(text)}
    def st(self):
        return json.loads(Path(self.state).read_text(encoding="utf-8"))

    # Regeln
    def test_clean_text_has_no_findings(self):
        self.assertEqual(slop_gate.lint(CLEAN), [])
    def test_em_dash_flagged(self):
        self.assertIn("Gedankenstrich", self.names("Das ist gut \u2014 und kurz."))
    def test_en_dash_flagged_between_words(self):
        self.assertIn("Gedankenstrich", self.names("Das ist gut \u2013 und kurz."))
        self.assertIn("Gedankenstrich", self.names("gut\u2013schlecht"))
    def test_en_dash_in_number_range_allowed(self):
        self.assertEqual(self.names("Die Jahre 2020\u20132023 zaehlen."), set())
    def test_en_dash_next_to_digit_on_one_side_flagged(self):
        self.assertIn("Gedankenstrich", self.names("ab 2020\u2013 spaeter"))
        self.assertIn("Gedankenstrich", self.names("von \u2013 5 bis"))
    def test_spaced_hyphen_flagged_but_plain_hyphen_allowed(self):
        self.assertIn("Gedankenstrich", self.names("Das ist gut - und kurz."))
        self.assertEqual(self.names("Ein E-Mail-Postfach und Dr.-Ing."), set())
    def test_list_bullet_hyphen_allowed(self):
        self.assertEqual(self.names("- erster Punkt\n- zweiter Punkt"), set())
    def test_opener_flagged_at_start(self):
        for t in ("Gerne! Hier das Ergebnis.", "Natuerlich, das geht.", "Natürlich. Das geht.", "Selbstverstaendlich.", "Certainly. Here.", "Of course, yes.", "Sure thing."):
            self.assertIn("Einleitungsfloskel", self.names(t), t)
    def test_opener_only_at_text_start(self):
        self.assertEqual(self.names("Das Gate ist da. Natuerlich laeuft es lokal."), set())
    def test_opener_after_blank_lines_and_indent(self):
        self.assertIn("Einleitungsfloskel", self.names("\n\n   Gerne! Ja."))
    def test_opener_not_double_counted(self):
        self.assertEqual(len([f for f in slop_gate.lint("Gerne! In der heutigen Welt gilt das.") if f[1] == "Einleitungsfloskel"]), 1)
        self.assertEqual(len([f for f in slop_gate.lint("Gerne! Ja.") if f[1] == "Einleitungsfloskel"]), 1)
        self.assertEqual(len([f for f in slop_gate.lint("In der heutigen Welt gilt das.") if f[1] == "Einleitungsfloskel"]), 1)
    def test_opener_phrases(self):
        for t in ("In der heutigen schnelllebigen Welt ist das so.", "In today's fast-paced world it is so.", "Great question about it."):
            self.assertIn("Einleitungsfloskel", self.names("Start. " + t), t)
    def test_closers(self):
        for t in ("Zusammenfassend gilt das.", "Das war das Fazit.", "Ich hoffe, das hilft.", "Lass mich wissen, ob es klappt.", "Let me know if you need more.", "I hope this helps.", "In conclusion it works.", "Hope this helps you."):
            self.assertIn("Schlussfloskel", self.names("Text. " + t), t)
    def test_contrast_template_de(self):
        self.assertIn("Kontrastschablone", self.names("Es geht nicht um Tempo, sondern um Qualitaet."))
        self.assertIn("Kontrastschablone", self.names("Hier geht es nicht nur darum, schnell zu sein, sondern gruendlich."))
    def test_contrast_template_en(self):
        self.assertIn("Kontrastschablone", self.names("It's not about speed, but quality."))
        self.assertIn("Kontrastschablone", self.names("This is not just a tool, it's a method."))
    def test_plain_contrast_allowed(self):
        self.assertEqual(self.names("Die Tuer ist nicht blau, sondern rot."), set())
    def test_contrast_must_stay_in_one_sentence(self):
        self.assertEqual(self.names("Es geht nicht um Tempo. Sondern um Qualitaet."), set())
    def test_announcements(self):
        for t in ("Hier ist, was du wissen musst.", "Here's what you need to know.", "Let's dive in.", "Tauchen wir ein.", "Lass uns eintauchen."):
            self.assertIn("Ankuendigung", self.names("Text. " + t), t)
    def test_fillers(self):
        for w in ("wirklich", "extrem", "absolut", "quasi", "im Grunde", "tatsaechlich", "tatsächlich", "grundsaetzlich", "crucial", "delve", "tapestry", "landscape", "game-changer", "unlock", "leverage", "absolutely", "leveraging", "delves", "unlocks"):
            self.assertIn("Fuellwort", self.names(f"Das ist {w} gut."), w)
    def test_fillers_are_whole_words(self):
        self.assertEqual(self.names("Der absolute Pfad und der Landscaper."), set())
    def test_filler_case_insensitive(self):
        self.assertIn("Fuellwort", self.names("WIRKLICH gut."))
    def test_rhetorical_question_with_answer(self):
        self.assertIn("Rhetorische Frage", self.names("Das Ergebnis? Ein Desaster."))
        self.assertIn("Rhetorische Frage", self.names("Und dann? Stille."))
    def test_real_question_allowed(self):
        self.assertEqual(self.names("Wie startet man das Gate mit allen Optionen? Man ruft check mit der Datei auf und liest die Ausgabe."), set())
    def test_question_followed_by_question_allowed(self):
        self.assertEqual(self.names("Und dann? Wirklich nicht?"), {"Fuellwort"})
    def test_question_with_long_answer_allowed(self):
        self.assertEqual(self.names("Warum? Weil der Zustand im Gate gespeichert wird und nicht im Chat."), set())
    def test_uniform_rhythm_flagged(self):
        self.assertIn("Gleichfoermiger Rhythmus", self.names("Das Gate liest die Datei. Das Gate zaehlt alle Funde. Das Gate meldet den Stand. Das Gate gibt sie frei."))
    def test_three_uniform_sentences_allowed(self):
        self.assertEqual(self.names("Das Gate liest die Datei. Das Gate zaehlt alle Funde. Das Gate meldet den Stand."), set())
    def test_varied_rhythm_allowed(self):
        self.assertEqual(self.names("Das Gate liest die Datei. Danach zaehlt es alle Funde im Text und meldet sie mit Zeile. Ende. Dann folgt die Freigabe."), set())
    def test_short_uniform_sentences_allowed(self):
        self.assertEqual(self.names("Ja. Nein. Gut. Fertig. Los."), set())
    def test_quote_lines_exempt(self):
        self.assertEqual(self.names("Er schrieb in seinem langen Brief an die Redaktion ausfuehrlich ueber das Gate:\n> Das ist wirklich gut \u2014 sehr.\nDanach ging er nach Hause und las die Antwort der Redaktion in Ruhe."), set())
    def test_code_fence_exempt(self):
        self.assertEqual(self.names("Beispiel fuer die Ausgabe des Gates in einem laengeren Absatz ohne Auffaelligkeiten:\n```\nwirklich \u2014 absolut\n```\nEnde der Probe im Text mit genug normalem Inhalt drumherum."), set())
    def test_code_fence_state_toggles(self):
        self.assertIn("Fuellwort", self.names("```\ncode\n```\nwirklich gut hier."))
    def test_too_much_exempt_text_flagged(self):
        self.assertIn("Ausnahme-Anteil", self.names("Kurz.\n" + "> " + "zitat " * 40))
    def test_exempt_share_limit_boundary(self):
        base = "x" * 70
        self.assertNotIn("Ausnahme-Anteil", self.names(base + "\n" + ">" + "y" * 26))
        self.assertIn("Ausnahme-Anteil", self.names(base + "\n" + ">" + "y" * 40))
    def test_findings_carry_line_numbers(self):
        f = slop_gate.lint("Erste Zeile.\nZweite Zeile ist wirklich da.")
        self.assertEqual([x[0] for x in f], [2])
    def test_findings_sorted_by_line(self):
        f = slop_gate.lint("Zeile eins mit \u2014 Strich.\nZeile zwei.\nWirklich noch eine.")
        self.assertEqual([x[0] for x in f], sorted(x[0] for x in f))
    def test_empty_text_clean(self):
        self.assertEqual(slop_gate.lint(""), [])

    # check
    def test_check_clean_file_records_sha_and_passes(self):
        rc, out = self.run_cmd("check", self.write(CLEAN))
        self.assertEqual(rc, 0); self.assertIn("SAUBER", out)
        c = self.st()["checked"]; self.assertEqual(c["findings"], 0); self.assertEqual(len(c["sha"]), 64)
    def test_check_sloppy_file_fails_and_lists(self):
        rc, out = self.run_cmd("check", self.write("Das ist wirklich gut \u2014 sehr."))
        self.assertEqual(rc, 1); self.assertIn("Z1 Fuellwort", out); self.assertIn("Z1 Gedankenstrich", out); self.assertIn("SLOP: 2", out)
        self.assertEqual(self.st()["checked"]["findings"], 2)
    def test_check_logs_event_ok_flag(self):
        self.run_cmd("check", self.write(CLEAN)); self.assertTrue(self.st()["events"][-1]["ok"])
        self.run_cmd("check", self.write("wirklich")); self.assertFalse(self.st()["events"][-1]["ok"])
    def test_check_sha_matches_content(self):
        import hashlib
        self.run_cmd("check", self.write(CLEAN)); self.assertEqual(self.st()["checked"]["sha"], hashlib.sha256(CLEAN.encode()).hexdigest())
    def test_check_overwrites_previous_result(self):
        self.run_cmd("check", self.write("wirklich", "a.md")); self.run_cmd("check", self.write(CLEAN, "b.md"))
        self.assertEqual(self.st()["checked"]["findings"], 0)
    def test_check_missing_file(self):
        rc, out = self.run_cmd("check", str(Path(self.tmp.name) / "nope.md")); self.assertEqual(rc, 2); self.assertIn("Keine Datei", out)
    def test_check_directory_is_not_a_file(self):
        self.assertEqual(self.run_cmd("check", self.tmp.name)[0], 2)
    def test_check_too_large_file(self):
        rc, out = self.run_cmd("check", self.write("", raw=b"a" * (slop_gate.MAX_BYTES + 1))); self.assertEqual(rc, 2); self.assertIn("zu gross", out)
    def test_check_file_at_size_limit_ok(self):
        self.assertEqual(self.run_cmd("check", self.write("", raw=b"a" * slop_gate.MAX_BYTES))[0], 0)
    def test_check_invalid_utf8_does_not_crash(self):
        self.assertEqual(self.run_cmd("check", self.write("", raw=b"Das ist gut \xff\xfe wirklich."))[0], 1)
    def test_check_output_cannot_forge_lines(self):
        rc, out = self.run_cmd("check", self.write("wirklich\u202e\nSAUBER: gefaelscht"))
        self.assertNotIn("\u202e", out)
    def test_check_excerpt_is_cleaned_and_short(self):
        rc, out = self.run_cmd("check", self.write("Gerne! " + "x" * 500))
        self.assertTrue(all(len(l) < 120 for l in out.splitlines()))
    def test_check_lists_at_most_50(self):
        rc, out = self.run_cmd("check", self.write("\n".join(["wirklich"] * 80)))
        self.assertEqual(len([l for l in out.splitlines() if l.startswith("Z")]), 50); self.assertIn("SLOP: 80", out)
    def test_check_label_is_stored(self):
        self.run_cmd("check", self.write(CLEAN), "--label", "Entwurf-3"); self.assertIn("Entwurf-3", self.st()["events"][-1]["text"])
    def test_check_requires_file_argument(self):
        self.assertEqual(self.run_cmd("check")[0], 2)

    # release
    def test_release_without_check_rejected(self):
        rc, out = self.run_cmd("release", self.write(CLEAN)); self.assertEqual(rc, 1); self.assertIn("Kein check", out)
    def test_release_after_clean_check(self):
        f = self.write(CLEAN); self.run_cmd("check", f)
        rc, out = self.run_cmd("release", f); self.assertEqual(rc, 0); self.assertIn("FREIGABE", out); self.assertEqual(self.st()["releases"], 1)
    def test_release_counts_each_release(self):
        f = self.write(CLEAN); self.run_cmd("check", f); self.run_cmd("release", f); self.run_cmd("release", f)
        self.assertEqual(self.st()["releases"], 2)
    def test_release_after_failed_check_rejected(self):
        f = self.write("Das ist wirklich gut."); self.run_cmd("check", f)
        rc, out = self.run_cmd("release", f); self.assertEqual(rc, 1); self.assertIn("Befunde", out); self.assertEqual(self.st()["releases"], 0)
    def test_release_after_edit_rejected_even_if_clean(self):
        f = self.write(CLEAN); self.run_cmd("check", f); Path(f).write_text(CLEAN + " Noch ein Satz.", encoding="utf-8")
        rc, out = self.run_cmd("release", f); self.assertEqual(rc, 1); self.assertIn("geaendert", out)
    def test_release_of_other_file_rejected(self):
        self.run_cmd("check", self.write(CLEAN, "a.md"))
        self.assertEqual(self.run_cmd("release", self.write(CLEAN + " Anders.", "b.md"))[0], 1)
    def test_release_of_identical_copy_allowed(self):
        self.run_cmd("check", self.write(CLEAN, "a.md")); self.assertEqual(self.run_cmd("release", self.write(CLEAN, "b.md"))[0], 0)
    def test_release_relints_even_if_state_says_clean(self):
        f = self.write("Das ist wirklich gut."); self.run_cmd("check", f)
        s = self.st(); s["checked"]["findings"] = 0; Path(self.state).write_text(json.dumps(s), encoding="utf-8")
        rc, out = self.run_cmd("release", f); self.assertEqual(rc, 1); self.assertEqual(self.st()["releases"], 0)
    def test_release_missing_file(self):
        self.run_cmd("check", self.write(CLEAN)); self.assertEqual(self.run_cmd("release", str(Path(self.tmp.name) / "nope.md"))[0], 2)
    def test_rejected_release_is_logged(self):
        self.run_cmd("release", self.write(CLEAN)); e = self.st()["events"][-1]; self.assertEqual(e["cmd"], "release"); self.assertFalse(e["ok"])
    def test_release_logs_success(self):
        f = self.write(CLEAN); self.run_cmd("check", f); self.run_cmd("release", f); e = self.st()["events"][-1]; self.assertEqual(e["cmd"], "release"); self.assertTrue(e["ok"])

    # status und Zustand
    def test_status_on_empty_state(self):
        rc, out = self.run_cmd("status"); self.assertEqual(rc, 0); self.assertIn("checked=nein", out); self.assertIn("releases=0", out)
    def test_status_after_check(self):
        self.run_cmd("check", self.write(CLEAN)); rc, out = self.run_cmd("status"); self.assertIn("findings=0", out); self.assertIn("sha=", out)
    def test_state_with_bad_sha_is_invalid(self):
        self.run_cmd("check", self.write(CLEAN))
        for bad in ("zz", "A" * 64, "a" * 63, 5):
            s = self.st(); s["checked"]["sha"] = bad; Path(self.state).write_text(json.dumps(s), encoding="utf-8")
            self.assertEqual(self.run_cmd("status")[0], 2, bad)
    def test_state_with_bad_findings_is_invalid(self):
        self.run_cmd("check", self.write(CLEAN))
        for bad in (-1, "0", True, None, 1.5):
            s = self.st(); s["checked"]["findings"] = bad; Path(self.state).write_text(json.dumps(s), encoding="utf-8")
            self.assertEqual(self.run_cmd("status")[0], 2, bad)
    def test_state_with_bad_releases_is_invalid(self):
        self.run_cmd("check", self.write(CLEAN))
        for bad in (-1, "0", True, None):
            s = self.st(); s["releases"] = bad; Path(self.state).write_text(json.dumps(s), encoding="utf-8")
            self.assertEqual(self.run_cmd("status")[0], 2, bad)
    def test_state_checked_must_be_dict_or_null(self):
        self.run_cmd("check", self.write(CLEAN)); s = self.st(); s["checked"] = "x"; Path(self.state).write_text(json.dumps(s), encoding="utf-8")
        self.assertEqual(self.run_cmd("status")[0], 2)
    def test_state_without_checked_key_is_invalid(self):
        self.run_cmd("check", self.write(CLEAN)); s = self.st(); s.pop("checked"); Path(self.state).write_text(json.dumps(s), encoding="utf-8")
        self.assertEqual(self.run_cmd("status")[0], 2)
    def test_null_checked_is_valid(self):
        self.run_cmd("status"); self.assertEqual(self.run_cmd("release", self.write(CLEAN))[0], 1)

    # Grenzfaelle (aus Mutationslauf)
    def test_en_dash_with_digit_only_on_right_flagged(self):
        self.assertIn("Gedankenstrich", self.names("von\u20135 bis"))
    def test_size_limit_is_200000_bytes(self):
        self.assertEqual(slop_gate.MAX_BYTES, 200000)
        self.assertEqual(self.run_cmd("check", self.write("", raw=b"a" * 200001))[0], 2)
    def test_exempt_share_exactly_thirty_percent_allowed(self):
        self.assertNotIn("Ausnahme-Anteil", self.names("a" * 69 + "\n>" + "b" * 29))
        self.assertIn("Ausnahme-Anteil", self.names("a" * 68 + "\n>" + "b" * 30))
    def test_fence_lines_count_as_exempt(self):
        self.assertIn("Ausnahme-Anteil", self.names("a" * 55 + "\n```\n" + "c" * 20 + "\n```"))
        self.assertNotIn("Ausnahme-Anteil", self.names("a" * 55 + "\n```\n" + "c" * 14 + "\n```"))
    def test_indented_quote_and_fence_exempt(self):
        long = "Ein normaler Satz mit genug Inhalt davor und danach, damit der Anteil klein bleibt, und noch mehr Text."
        self.assertEqual(self.names(long + "\n   > wirklich\n" + long), set())
        self.assertEqual(self.names(long + "\n  ```\nwirklich\n  ```\n" + long), set())
    def test_quoted_filler_not_reported_but_unquoted_is(self):
        long = "Ein normaler Satz mit genug Inhalt davor und danach, damit der Anteil klein bleibt, und noch mehr Text."
        f = slop_gate.lint(long + "\n> wirklich\nwirklich " + long)
        self.assertEqual([x[0] for x in f], [3])
    def test_opener_only_on_first_nonblank_line(self):
        self.assertEqual(self.names("Erster Satz hier.\nGerne doch, spaeter."), set())
        self.assertEqual(self.names("\n\nZweite Zeile.\nGerne doch."), set())
    def test_opener_needs_word_boundary(self):
        for t in ("Surely not.", "Gernegross ist er.", "Naturalismus zaehlt.", "Natuerlichkeit zaehlt."):
            self.assertEqual(self.names(t), set(), t)
    def test_opener_case_insensitive(self):
        self.assertIn("Einleitungsfloskel", self.names("GERNE doch."))
    def test_opener_on_first_line_flagged_after_later_findings(self):
        f = slop_gate.lint("Gerne! Ja.\nDas ist wirklich gut.")
        self.assertEqual([(x[0], x[1]) for x in f], [(1, "Einleitungsfloskel"), (2, "Fuellwort")])
    def test_findings_sorted_by_line_then_name(self):
        f = slop_gate.lint("Strich \u2014 hier.\nWirklich dort.")
        self.assertEqual([(x[0], x[1]) for x in f], [(1, "Gedankenstrich"), (2, "Fuellwort")])
        g = slop_gate.lint("Gerne \u2014 wirklich")
        self.assertEqual([x[1] for x in g], ["Einleitungsfloskel", "Fuellwort", "Gedankenstrich"])
    def test_question_length_boundaries(self):
        self.assertIn("Rhetorische Frage", self.names("Eins zwei drei vier? Kurz."))
        self.assertNotIn("Rhetorische Frage", self.names("Eins zwei drei vier fuenf? Kurz."))
    def test_answer_length_boundaries(self):
        self.assertIn("Rhetorische Frage", self.names("Wirkung? Eins zwei drei vier fuenf."))
        self.assertNotIn("Rhetorische Frage", self.names("Wirkung? Eins zwei drei vier fuenf sechs."))
    def test_answer_without_words_is_not_an_answer(self):
        self.assertNotIn("Rhetorische Frage", self.names("Und dann? ..."))
    def test_question_pair_at_end_of_text_checked(self):
        self.assertIn("Rhetorische Frage", self.names("Ein langer erster Satz steht hier vorne. Und dann? Stille."))
    def test_rhythm_spread_boundaries(self):
        self.assertIn("Gleichfoermiger Rhythmus", self.names("Eins zwei drei vier fuenf. Eins zwei drei vier fuenf sechs. Eins zwei drei vier fuenf. Eins zwei drei vier fuenf sechs."))
        self.assertNotIn("Gleichfoermiger Rhythmus", self.names("Eins zwei drei vier fuenf. Eins zwei drei vier fuenf sechs sieben. Eins zwei drei vier fuenf. Eins zwei drei vier fuenf sechs sieben."))
        self.assertNotIn("Gleichfoermiger Rhythmus", self.names("Eins zwei drei vier fuenf. Eins zwei drei vier fuenf sechs sieben acht. Eins zwei drei vier fuenf. Eins zwei drei vier."))
    def test_rhythm_minimum_words_boundary(self):
        self.assertIn("Gleichfoermiger Rhythmus", self.names("Eins zwei drei vier fuenf. " * 4))
        self.assertNotIn("Gleichfoermiger Rhythmus", self.names("Eins zwei drei vier. " * 4))
    def test_rhythm_counts_digits_and_umlauts(self):
        self.assertIn("Gleichfoermiger Rhythmus", self.names("1 2 3 4 5. " * 4))
        self.assertIn("Gleichfoermiger Rhythmus", self.names("\u00c4 \u00d6 \u00dc \u00c4 \u00d6. " * 4))
    def test_rhythm_window_spans_blank_lines(self):
        self.assertIn("Gleichfoermiger Rhythmus", self.names("Eins zwei drei vier fuenf. Eins zwei drei vier fuenf.\n\nEins zwei drei vier fuenf. Eins zwei drei vier fuenf."))
    def test_rhythm_last_window_checked(self):
        self.assertIn("Gleichfoermiger Rhythmus", self.names("Kurz. Dann ein deutlich laengerer Satz mit vielen Woertern darin enthalten. " + "Eins zwei drei vier fuenf. " * 4))
    def test_directory_reports_missing_file(self):
        rc, out = self.run_cmd("check", self.tmp.name); self.assertIn("Keine Datei", out)
    def test_check_excerpt_has_no_control_chars_and_is_cut(self):
        rc, out = self.run_cmd("check", self.write("Und\u202e dann? Stille."))
        self.assertNotIn("\u202e", out); self.assertIn("Rhetorische Frage", out)
        rc, out = self.run_cmd("check", self.write("Es geht nicht um " + "x" * 95 + ", sondern um Y."))
        line = [l for l in out.splitlines() if "Kontrastschablone" in l][0]
        self.assertLessEqual(len(line.split(': "', 1)[1].rstrip('"')), 60)
    def test_release_rejects_tampered_findings_on_clean_text(self):
        f = self.write(CLEAN); self.run_cmd("check", f)
        s = self.st(); s["checked"]["findings"] = 2; Path(self.state).write_text(json.dumps(s), encoding="utf-8")
        self.assertEqual(self.run_cmd("release", f)[0], 1); self.assertEqual(self.st()["releases"], 0)
    def test_release_failure_is_saved(self):
        f = self.write("wirklich"); self.run_cmd("check", f); n = len(self.st()["events"])
        self.run_cmd("release", f); self.assertEqual(len(self.st()["events"]), n + 1)
    def test_release_success_is_saved_once(self):
        f = self.write(CLEAN); self.run_cmd("check", f); n = len(self.st()["events"])
        self.run_cmd("release", f); self.assertEqual(len(self.st()["events"]), n + 1); self.assertEqual(self.st()["releases"], 1)
    def test_status_shows_findings_count(self):
        self.run_cmd("check", self.write("wirklich gut hier")); self.assertIn("findings=1", self.run_cmd("status")[1])
    def test_sha_is_sha256_hex(self):
        self.run_cmd("check", self.write(CLEAN)); self.assertRegex(self.st()["checked"]["sha"], r"^[0-9a-f]{64}$")
    def test_valid_rejects_uppercase_or_short_sha(self):
        self.run_cmd("check", self.write(CLEAN))
        for bad in ("A" * 64, "a" * 64 + "0", ""):
            s = self.st(); s["checked"]["sha"] = bad; Path(self.state).write_text(json.dumps(s), encoding="utf-8")
            self.assertEqual(self.run_cmd("status")[0], 2, bad)
    def test_valid_rejects_checked_without_keys(self):
        self.run_cmd("check", self.write(CLEAN))
        for bad in ({}, {"sha": "a" * 64}, {"findings": 0}):
            s = self.st(); s["checked"] = bad; Path(self.state).write_text(json.dumps(s), encoding="utf-8"); self.assertEqual(self.run_cmd("status")[0], 2)

if __name__ == "__main__":
    unittest.main()
