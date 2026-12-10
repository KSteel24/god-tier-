import contextlib, io, os, re, tempfile, unittest
from pathlib import Path
import os as _os, sys as _sys
_sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
import plan_gate

GOOD = '''# Rabatt-Rechner Umsetzungsplan

> **Für ausführende Agenten:** Diesen Plan Aufgabe für Aufgabe umsetzen, jede vor der nächsten verifizieren. Schritte nutzen Checkboxen (`- [ ]`) zur Nachverfolgung.

**Ziel:** Berechnet Rabatte für Warenkörbe.

**Architektur:** Eine reine Funktion berechnet den Rabatt. Eine zweite Funktion wendet ihn auf den Warenkorb an.

**Technik:** Python 3.11, pytest.

**Spezifikation:** docs/spec.md

## Globale Vorgaben

- Beträge in Cent als ganze Zahlen (R1).

## Prüffokus

- Leerer Warenkorb ergibt 0 Cent (Aufgabe 2).

---

### Aufgabe 1: Rabattfunktion

**Dateien:**
- Neu: `src/rabatt.py`
- Test: `tests/test_rabatt.py`

**Schnittstellen:**
- Nutzt: keine
- Liefert: `berechne_rabatt(betrag_cent: int, prozent: int) -> int`

- [ ] **Schritt 1: Scheiternden Test schreiben**

```python
def test_zehn_prozent():
    assert berechne_rabatt(1000, 10) == 100
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `pytest tests/test_rabatt.py -v`
Erwartet: FAIL mit "berechne_rabatt not defined"

- [ ] **Schritt 3: `berechne_rabatt(betrag_cent: int, prozent: int) -> int` in `src/rabatt.py` implementieren**

Ganzzahlige Division, abrunden (R1).

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `pytest tests/test_rabatt.py -v`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add tests/test_rabatt.py src/rabatt.py
git commit -m "feat: berechne_rabatt"
```

### Aufgabe 2: Warenkorb-Rabatt

**Dateien:**
- Neu: `src/warenkorb.py`
- Test: `tests/test_warenkorb.py`

**Schnittstellen:**
- Nutzt: `berechne_rabatt(betrag_cent: int, prozent: int) -> int` aus Aufgabe 1
- Liefert: `rabatt_fuer_warenkorb(positionen: list[int], prozent: int) -> int`

- [ ] **Schritt 1: Scheiternden Test schreiben**

```python
def test_leerer_warenkorb():
    assert rabatt_fuer_warenkorb([], 10) == 0
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `pytest tests/test_warenkorb.py -v`
Erwartet: FAIL mit "rabatt_fuer_warenkorb not defined"

- [ ] **Schritt 3: `rabatt_fuer_warenkorb(positionen: list[int], prozent: int) -> int` in `src/warenkorb.py` implementieren**

Summe der Positionen, darauf `berechne_rabatt` anwenden (R2).

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `pytest tests/test_warenkorb.py -v`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add tests/test_warenkorb.py src/warenkorb.py
git commit -m "feat: rabatt_fuer_warenkorb"
```
'''
SPEC = "# Spezifikation\n" + "".join(f"Anforderungstext Zeile {i}\n" for i in range(24)) + "- R1: Beträge in Cent.\n- R2: Leerer Warenkorb ergibt 0.\n"

def block(n, prev=None, extra_consumes=None):
    """Generische, gültige Aufgabe n; liefert liefere_wert_<n>."""
    nutzt = "keine" if prev is None else f"`liefere_wert_{prev}(x: int) -> int`"
    return f'''### Aufgabe {n}: Teil {n}

**Dateien:**
- Neu: `src/teil{n}.py`
- Test: `tests/test_teil{n}.py`

**Schnittstellen:**
- Nutzt: {nutzt}
- Liefert: `liefere_wert_{n}(x: int) -> int`

- [ ] **Schritt 1: Scheiternden Test schreiben**

```python
def test_teil{n}():
    assert liefere_wert_{n}(1) == {n}
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `pytest tests/test_teil{n}.py -v`
Erwartet: FAIL mit "nicht definiert"

- [ ] **Schritt 3: `liefere_wert_{n}(x: int) -> int` in `src/teil{n}.py` implementieren**

Gibt {n} zurück.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `pytest tests/test_teil{n}.py -v`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add tests/test_teil{n}.py src/teil{n}.py
git commit -m "feat: teil {n}"
```
'''

def to_english(t):
    for a, b in [("Umsetzungsplan", "Implementation Plan"), ("Für ausführende Agenten", "For agentic workers"),
                 ("**Ziel:**", "**Goal:**"), ("**Architektur:**", "**Architecture:**"), ("**Technik:**", "**Tech Stack:**"),
                 ("**Spezifikation:**", "**Spec:**"), ("Globale Vorgaben", "Global Constraints"), ("Prüffokus", "Review Focus"),
                 ("(Aufgabe 2)", "(Task 2)"), ("### Aufgabe", "### Task"), ("**Dateien:**", "**Files:**"), ("- Neu:", "- Create:"),
                 ("**Schnittstellen:**", "**Interfaces:**"), ("- Nutzt:", "- Consumes:"), ("- Liefert:", "- Produces:"),
                 ("**Schritt ", "**Step "), ("Ausführen:", "Run:"), ("Erwartet:", "Expected:"), ("aus Aufgabe 1", "from Task 1"),
                 ("Scheiternden Test schreiben", "Write the failing test")]:
        t = t.replace(a, b)
    return t

class Plan(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name)
        self.path = self.dir / "2026-12-01-rabatt.md"
    def tearDown(self):
        self.tmp.cleanup()
    def run_main(self, *argv):
        out = io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
            rc = plan_gate.main(list(argv))
        return rc, out.getvalue()
    def check(self, text=GOOD, *extra, spec=None, name=None):
        p = self.dir / name if name else self.path
        p.write_text(text, encoding="utf-8")
        args = ["check", str(p), *extra]
        if spec is not None:
            sp = self.dir / "spec.md"; sp.write_text(spec, encoding="utf-8"); args += ["--spec", str(sp)]
        return self.run_main(*args)
    @staticmethod
    def codes(out):
        return set(re.findall(r"(?:FEHLER|WARNUNG) ([A-Z]\d\d)", out))
    def mut(self, old, new, count=1):
        assert old in GOOD, old
        return GOOD.replace(old, new, count)
    def expect(self, text, code, *extra, spec=None, rc=1):
        r, out = self.check(text, *extra, spec=spec)
        self.assertEqual(r, rc, out); self.assertIn(code, self.codes(out), out)
        return out

    # Grundfälle
    def test_good_plan_passes(self):
        rc, out = self.check(); self.assertEqual(rc, 0, out); self.assertIn("PLAN PASS", out); self.assertIn("2 Aufgaben", out); self.assertIn("10 Schritte", out)
    def test_good_plan_has_no_findings(self):
        rc, out = self.check(); self.assertEqual(self.codes(out), set(), out)
    def test_english_aliases_accepted(self):
        rc, out = self.check(to_english(GOOD)); self.assertEqual(rc, 0, out)
    def test_plan_with_spec_passes(self):
        rc, out = self.check(GOOD, spec=SPEC); self.assertEqual(rc, 0, out)
    # Kopf
    def test_missing_title(self): self.expect(self.mut("# Rabatt-Rechner Umsetzungsplan\n", ""), "H01")
    def test_title_without_plan_word(self): self.expect(self.mut("Umsetzungsplan", "Notizen"), "H01")
    def test_missing_agent_note(self): self.expect(self.mut("> **Für ausführende Agenten:**", "> Hinweis:"), "H02")
    def test_agent_note_without_checkbox_hint(self): self.expect(self.mut("Checkboxen (`- [ ]`) ", "Listen "), "H02")
    def test_missing_fields(self):
        for f in ("**Ziel:** Berechnet Rabatte für Warenkörbe.\n\n", "**Architektur:**", "**Technik:** Python 3.11, pytest.\n\n", "**Spezifikation:** docs/spec.md\n\n"):
            t = GOOD.replace(f, "XX " if f.startswith("**Architektur") else "", 1)
            self.expect(t, "H03")
    def test_missing_constraints_section(self): self.expect(self.mut("## Globale Vorgaben", "## Etwas"), "H04")
    def test_empty_constraints_section(self): self.expect(self.mut("- Beträge in Cent als ganze Zahlen (R1).\n", ""), "H04")
    def test_missing_review_focus_section(self): self.expect(self.mut("## Prüffokus", "## Etwas"), "H05")
    def test_empty_review_focus_section(self): self.expect(self.mut("- Leerer Warenkorb ergibt 0 Cent (Aufgabe 2).\n", ""), "H05")
    def test_missing_header_rule(self): self.expect(self.mut("---\n\n### Aufgabe 1", "### Aufgabe 1"), "H06")
    def test_review_focus_max_five(self):
        t = self.mut("- Leerer Warenkorb ergibt 0 Cent (Aufgabe 2).\n", "".join(f"- Fall {i} (Aufgabe 2).\n" for i in range(6)))
        self.expect(t, "H07")
    def test_review_focus_item_needs_task_reference(self): self.expect(self.mut("0 Cent (Aufgabe 2)", "0 Cent"), "H09")
    def test_review_focus_reference_must_exist(self): self.expect(self.mut("(Aufgabe 2)", "(Aufgabe 7)"), "H09")
    def test_goal_two_sentences_warns(self):
        t = self.mut("Berechnet Rabatte für Warenkörbe.", "Berechnet Rabatte. Und noch mehr.")
        rc, out = self.check(t); self.assertEqual(rc, 0, out); self.assertIn("H08", self.codes(out))
        rc, out = self.check(t, "--strict"); self.assertEqual(rc, 1)
    # Aufgaben
    def test_no_tasks(self): self.expect(GOOD[:GOOD.index("### Aufgabe 1")], "T01")
    def test_task_numbering_gap(self): self.expect(self.mut("### Aufgabe 2:", "### Aufgabe 3:"), "T02")
    def test_task_numbering_duplicate(self): self.expect(self.mut("### Aufgabe 2:", "### Aufgabe 1:"), "T02")
    def test_many_tasks_warn_about_scope(self):
        head = GOOD[:GOOD.index("### Aufgabe 1")].replace("(Aufgabe 2)", "(Aufgabe 2)")
        body = block(1) + "\n" + "\n".join(block(i, i - 1) for i in range(2, 27))
        rc, out = self.check(head + body); self.assertEqual(rc, 0, out); self.assertIn("T03", self.codes(out))
    def test_missing_files_block(self): self.expect(self.mut("**Dateien:**\n- Neu: `src/rabatt.py`\n- Test: `tests/test_rabatt.py`\n", ""), "T04")
    def test_no_file_entries(self): self.expect(self.mut("- Neu: `src/rabatt.py`\n- Test: `tests/test_rabatt.py`\n", ""), "T05")
    def test_missing_test_file(self): self.expect(self.mut("- Test: `tests/test_rabatt.py`\n", ""), "T06")
    def test_placeholder_path_rejected(self): self.expect(self.mut("`src/rabatt.py`\n- Test", "`pfad/datei.py`\n- Test"), "T07")
    def test_path_with_space_rejected(self): self.expect(self.mut("`src/rabatt.py`\n- Test", "`src/mein rabatt.py`\n- Test"), "T07")
    def test_path_without_backticks_rejected(self): self.expect(self.mut("- Neu: `src/rabatt.py`", "- Neu: src/rabatt.py"), "T07")
    def test_modify_with_line_range_accepted(self):
        rc, out = self.check(self.mut("- Test: `tests/test_rabatt.py`\n", "- Ändern: `src/alt.py:12-30`\n- Test: `tests/test_rabatt.py`\n")); self.assertEqual(rc, 0, out)
    def test_missing_interfaces_block(self):
        self.expect(self.mut("**Schnittstellen:**\n- Nutzt: keine\n- Liefert: `berechne_rabatt(betrag_cent: int, prozent: int) -> int`\n", ""), "T08")
    def test_missing_consumes_line(self): self.expect(self.mut("- Nutzt: keine\n", ""), "T09")
    def test_missing_produces_line(self): self.expect(self.mut("- Liefert: `berechne_rabatt(betrag_cent: int, prozent: int) -> int`\n", ""), "T09")
    # Schritte
    def test_task_without_steps(self):
        i = GOOD.index("- [ ] **Schritt 1", GOOD.index("### Aufgabe 2")); self.expect(GOOD[:i], "S01")
    def test_step_numbering_gap(self): self.expect(self.mut("**Schritt 4:", "**Schritt 6:"), "S02")
    def test_too_many_steps(self): self.expect(GOOD, "S03", "--max-steps", "4")
    def test_multi_action_title_warns(self):
        t = self.mut("Scheiternden Test schreiben**", "Test schreiben und benennen**")
        rc, out = self.check(t); self.assertIn("S04", self.codes(out)); self.assertEqual(rc, 0, out)
        self.assertEqual(self.check(t, "--strict")[0], 1)
    def test_run_step_without_expected(self): self.expect(self.mut("Erwartet: FAIL mit \"berechne_rabatt not defined\"\n", ""), "S05")
    def test_run_step_command_needs_backticks(self): self.expect(self.mut("Ausführen: `pytest tests/test_rabatt.py -v`\nErwartet: FAIL", "Ausführen: pytest tests/test_rabatt.py -v\nErwartet: FAIL"), "S11")
    def test_run_title_without_run_line(self): self.expect(self.mut("Ausführen: `pytest tests/test_rabatt.py -v`\nErwartet: FAIL mit \"berechne_rabatt not defined\"", "Danach weiter."), "S11")
    def test_first_run_must_expect_failure(self): self.expect(self.mut("Erwartet: FAIL mit \"berechne_rabatt not defined\"", "Erwartet: PASS"), "S06")
    def test_last_run_must_expect_pass(self): self.expect(self.mut("Erwartet: PASS\n\n- [ ] **Schritt 5: Commit**\n\n```bash\ngit add tests/test_rabatt.py", "Erwartet: FAIL\n\n- [ ] **Schritt 5: Commit**\n\n```bash\ngit add tests/test_rabatt.py"), "S07")
    def test_german_failure_words_accepted(self):
        rc, out = self.check(self.mut("Erwartet: FAIL mit \"berechne_rabatt not defined\"", "Erwartet: scheitert mit Meldung")); self.assertEqual(rc, 0, out)
    def test_last_step_must_be_commit(self): self.expect(self.mut("**Schritt 5: Commit**", "**Schritt 5: Aufräumen**"), "S08")
    def test_commit_step_needs_git_commit(self): self.expect(self.mut("git commit -m \"feat: berechne_rabatt\"", "echo fertig"), "S08")
    def test_first_step_must_be_about_a_test(self): self.expect(self.mut("Scheiternden Test schreiben**\n\n```python\ndef test_zehn", "Datei anlegen**\n\n```python\ndef test_zehn"), "S09")
    def test_empty_step_body(self): self.expect(self.mut("Ganzzahlige Division, abrunden (R1).\n\n", ""), "S10")
    # Platzhalter
    def test_placeholder_phrases(self):
        for ph in ("TBD", "TODO", "FIXME", "später ergänzen", "Randfälle behandeln", "angemessene Validierung", "Tests für das Obige",
                   "ähnlich wie Aufgabe 1", "analog zu Aufgabe 1", "noch festzulegen", "implement later", "handle edge cases",
                   "add appropriate error handling", "write tests for the above", "similar to Task 1"):
            self.expect(self.mut("Ganzzahlige Division, abrunden (R1).", f"Ganzzahlige Division. {ph}."), "P01")
    def test_placeholder_phrase_names_the_line(self):
        out = self.expect(self.mut("Ganzzahlige Division, abrunden (R1).", "TBD"), "P01"); self.assertRegex(out, r"P01 Zeile \d+")
    def test_ellipsis_only_code_lines(self):
        for ell in ("...", "# ...", "// ..."):
            self.expect(self.mut("    assert berechne_rabatt(1000, 10) == 100", f"    assert berechne_rabatt(1000, 10) == 100\n{ell}"), "P02")
    def test_ellipsis_inside_prose_or_expression_is_fine(self):
        rc, out = self.check(self.mut("Ganzzahlige Division, abrunden (R1).", "Ganzzahlige Division, abrunden (R1)... und weiter.")); self.assertEqual(rc, 0, out)
        rc, out = self.check(self.mut("    assert berechne_rabatt(1000, 10) == 100", "    werte = [1, ...]\n    assert berechne_rabatt(1000, 10) == 100")); self.assertEqual(rc, 0, out)
    def test_template_placeholders_left_in_header(self):
        for ph in ("[Funktionsname]", "[Feature Name]", "[Ein Satz, was gebaut wird]", "[Pfad zum Spezifikationsdokument]"):
            self.expect(self.mut("Rabatt-Rechner", ph), "P03")
    # Schnittstellen
    def test_consumed_function_must_be_produced_earlier(self): self.expect(self.mut("- Nutzt: `berechne_rabatt(betrag_cent: int, prozent: int) -> int` aus Aufgabe 1", "- Nutzt: `gibt_es_nicht(x: int) -> int`"), "I01")
    def test_consumed_from_later_task_is_error(self):
        self.expect(self.mut("- Nutzt: keine", "- Nutzt: `rabatt_fuer_warenkorb(positionen: list[int], prozent: int) -> int`"), "I01")
    def test_existing_marker_exempts_consumption(self):
        rc, out = self.check(self.mut("- Nutzt: keine", "- Nutzt: `lade_konfig(pfad: str) -> dict` (bestehend)")); self.assertEqual(rc, 0, out)
    def test_near_name_suggestion(self):
        out = self.expect(self.mut("- Nutzt: `berechne_rabatt(betrag_cent: int, prozent: int) -> int` aus Aufgabe 1", "- Nutzt: `berechneRabatt(betrag_cent: int, prozent: int) -> int` aus Aufgabe 1"), "I01")
        self.assertIn("berechne_rabatt", out)
    def test_close_but_different_name_suggestion(self):
        out = self.expect(self.mut("- Nutzt: `berechne_rabatt(betrag_cent: int, prozent: int) -> int` aus Aufgabe 1", "- Nutzt: `berechne_voll_rabatt(betrag_cent: int, prozent: int) -> int` aus Aufgabe 1"), "I01")
        self.assertIn("meinten Sie", out)
    def test_consumed_type_must_be_produced(self):
        t = self.mut("- Liefert: `berechne_rabatt(betrag_cent: int, prozent: int) -> int`", "- Liefert: `berechne_rabatt(betrag_cent: int, prozent: int) -> Rabatt`")
        t = t.replace("- Nutzt: `berechne_rabatt(betrag_cent: int, prozent: int) -> int` aus Aufgabe 1", "- Nutzt: `berechne_rabatt(betrag_cent: int, prozent: int) -> Rabatt` aus Aufgabe 1")
        rc, out = self.check(t); self.assertEqual(rc, 0, out)
        t2 = t.replace("-> Rabatt` aus Aufgabe 1", "-> Gutschein` aus Aufgabe 1"); rc2, out2 = self.check(t2); self.assertEqual(rc2, 0, out2)  # unbekannter Typ gilt als extern
    def test_spelling_variants_across_plan(self):
        t = self.mut("rabatt_fuer_warenkorb([], 10) == 0", "rabattFuerWarenkorb([], 10) == 0"); self.expect(t, "I03")
    def test_case_variant_detected(self):
        t = self.mut("assert berechne_rabatt(1000, 10)", "assert Berechne_Rabatt(1000, 10)"); self.expect(t, "I03")
    def test_short_and_test_names_not_compared(self):
        t = self.mut("def test_zehn_prozent():", "def test_zehn_prozent():\n    x = max(1, 2)\n    y = Max(1, 2)")
        rc, out = self.check(t); self.assertEqual(rc, 0, out)
    # Spec
    def test_spec_requirement_missing_in_plan(self): self.expect(GOOD, "C01", spec=SPEC + "- R3: Rundung.\n")
    def test_spec_without_ids_warns(self):
        rc, out = self.check(GOOD, spec="# Spec\n" + "Text\n" * 30); self.assertEqual(rc, 0, out); self.assertIn("C02", self.codes(out))
    def test_spec_file_missing_is_usage_error(self):
        self.path.write_text(GOOD, encoding="utf-8"); self.assertEqual(self.run_main("check", str(self.path), "--spec", str(self.dir / "nix.md"))[0], 2)
    def test_spec_ids_with_dash_and_prefix_variants(self):
        spec = "# Spec\n" + "Zeile\n" * 24 + "- REQ-1: a\n- ANF2: b\n"
        t = GOOD.replace("(R1)", "(REQ-1)").replace("(R2)", "(ANF2)")
        rc, out = self.check(t, spec=spec); self.assertEqual(rc, 0, out)
    def test_plan_too_long_for_spec(self): self.expect(GOOD, "R01", spec="# Spec\n- R1: a\n- R2: b\n")
    def test_ratio_limit_configurable(self):
        rc, out = self.check(GOOD, "--max-ratio", "100", spec="# Spec\n- R1: a\n- R2: b\n"); self.assertEqual(rc, 0, out)
    def test_code_share_over_half(self):
        big = "```python\n" + "x = 1\n" * 200 + "```\n"
        self.expect(self.mut("Ganzzahlige Division, abrunden (R1).\n", "Ganzzahlige Division, abrunden (R1).\n\n" + big), "R02")
    # Dateiname, Robustheit
    def test_filename_pattern_warns(self):
        rc, out = self.check(GOOD, name="plan.md"); self.assertEqual(rc, 0, out); self.assertIn("F01", self.codes(out))
    def test_missing_plan_file(self): self.assertEqual(self.run_main("check", str(self.dir / "nix.md"))[0], 2)
    def test_directory_as_plan(self): self.assertEqual(self.run_main("check", str(self.dir))[0], 2)
    def test_oversized_plan_is_usage_error(self):
        old = plan_gate.MAX_BYTES; plan_gate.MAX_BYTES = 100
        try: rc, out = self.check()
        finally: plan_gate.MAX_BYTES = old
        self.assertEqual(rc, 2); self.assertIn("zu gross", out)
    def test_invalid_utf8_does_not_crash(self):
        self.path.write_bytes(GOOD.encode("utf-8").replace(b"Rabatt-Rechner", b"Rabatt-\xffRechner"))
        self.assertIn(self.run_main("check", str(self.path))[0], (0, 1))
    def test_control_characters_cannot_forge_output(self):
        t = self.mut("Ganzzahlige Division, abrunden (R1).", "TBD \x1b[31m\rPLAN PASS: gefaelscht")
        rc, out = self.check(t); self.assertEqual(rc, 1); self.assertNotIn("\x1b", out); self.assertNotIn("\r", out)
        self.assertEqual(sum(1 for l in out.splitlines() if l.startswith("PLAN PASS")), 0)
    def test_fenced_headings_are_not_structure(self):
        t = self.mut("```python\ndef test_zehn_prozent():", "```python\n### Aufgabe 9: gefaelscht\n- [ ] **Schritt 9: x**\ndef test_zehn_prozent():")
        rc, out = self.check(t); self.assertEqual(rc, 0, out)
    def test_four_backtick_fence_with_nested_fence(self):
        t = self.mut("```bash\ngit add tests/test_rabatt.py src/rabatt.py\ngit commit -m \"feat: berechne_rabatt\"\n```",
                     "````markdown\n```bash\ngit add tests/test_rabatt.py src/rabatt.py\ngit commit -m \"feat: berechne_rabatt\"\n```\n````")
        rc, out = self.check(t); self.assertEqual(rc, 0, out)
    def test_unknown_command_is_usage_error(self): self.assertEqual(self.run_main("zaubern")[0], 2)
    def test_check_needs_plan_argument(self): self.assertEqual(self.run_main("check")[0], 2)
    def test_max_steps_must_be_positive(self):
        self.path.write_text(GOOD, encoding="utf-8"); self.assertEqual(self.run_main("check", str(self.path), "--max-steps", "0")[0], 2)
    # Zusatzfaelle
    def test_empty_field_value_is_missing(self): self.expect(self.mut("**Technik:** Python 3.11, pytest.", "**Technik:**"), "H03")
    def test_empty_consumes_value(self): self.expect(self.mut("- Nutzt: keine\n", "- Nutzt:\n"), "T09")
    def test_empty_expected_value(self): self.expect(self.mut("Erwartet: PASS\n\n- [ ] **Schritt 5: Commit**\n\n```bash\ngit add tests/test_rabatt.py", "Erwartet:\n\n- [ ] **Schritt 5: Commit**\n\n```bash\ngit add tests/test_rabatt.py"), "S05")
    def test_multiline_interface_continuation(self):
        t = self.mut("- Liefert: `berechne_rabatt(betrag_cent: int, prozent: int) -> int`\n", "- Liefert: `berechne_rabatt(betrag_cent: int, prozent: int) -> int`\n  und `hilfswert_bilden(x: int) -> int`\n")
        t = t.replace("- Nutzt: `berechne_rabatt(betrag_cent: int, prozent: int) -> int` aus Aufgabe 1", "- Nutzt: `berechne_rabatt(betrag_cent: int, prozent: int) -> int` und `hilfswert_bilden(x: int) -> int` aus Aufgabe 1")
        rc, out = self.check(t); self.assertEqual(rc, 0, out)
    def test_prose_line_of_only_ellipsis_outside_code_is_fine(self):
        rc, out = self.check(self.mut("Ganzzahlige Division, abrunden (R1).", "Ganzzahlige Division, abrunden (R1).\n\n...")); self.assertEqual(rc, 0, out)
    def test_template_placeholder_inside_code_is_ignored(self):
        rc, out = self.check(self.mut("    assert berechne_rabatt(1000, 10) == 100", "    werte = {'a': [Komponente]}\n    assert berechne_rabatt(1000, 10) == 100")); self.assertEqual(rc, 0, out)
    def test_later_definition_hint_names_the_task(self):
        out = self.expect(self.mut("- Nutzt: keine", "- Nutzt: `rabatt_fuer_warenkorb(positionen: list[int], prozent: int) -> int`"), "I01"); self.assertIn("Erst in Aufgabe 2", out)
    def test_test_prefixed_names_are_not_compared(self):
        t = self.mut("def test_zehn_prozent():", "class TestZehnProzent:\n    pass\n\ndef test_zehn_prozent():")
        rc, out = self.check(t); self.assertEqual(rc, 0, out)
    def test_spelling_variants_in_interface_lines(self):
        self.expect(self.mut("- Liefert: `rabatt_fuer_warenkorb(positionen: list[int], prozent: int) -> int`", "- Liefert: `rabattFuerWarenkorb(positionen: list[int], prozent: int) -> int`"), "I03")
    def test_spec_id_boundaries(self):
        t = GOOD.replace("(R1)", "(R10)").replace("(R2)", "(R2)")
        self.expect(t, "C01", spec=SPEC)
    def test_max_ratio_must_be_positive(self):
        self.path.write_text(GOOD, encoding="utf-8"); self.assertEqual(self.run_main("check", str(self.path), "--max-ratio", "0")[0], 2)
    def test_strict_flag_only_affects_warnings(self):
        self.assertEqual(self.check(GOOD, "--strict")[0], 0)
    # Nachgeschaerfte Faelle aus der Mutationspruefung
    def test_fence_with_info_string_does_not_close_a_fence(self):
        t = self.mut("```python\ndef test_zehn_prozent():", "```python\n```python\n### Aufgabe 9: gefaelscht\ndef test_zehn_prozent():")
        rc, out = self.check(t); self.assertEqual(rc, 0, out)
    def test_task_without_verification_steps(self):
        t = self.mut("- [ ] **Schritt 2: Test ausführen, er muss scheitern**\n\nAusführen: `pytest tests/test_rabatt.py -v`\nErwartet: FAIL mit \"berechne_rabatt not defined\"\n",
                     "- [ ] **Schritt 2: Test ansehen**\n\nDer Test ist rot.\n")
        t = t.replace("- [ ] **Schritt 4: Test ausführen, er muss bestehen**\n\nAusführen: `pytest tests/test_rabatt.py -v`\nErwartet: PASS\n",
                      "- [ ] **Schritt 4: Test ansehen**\n\nDer Test ist grün.\n")
        rc, out = self.check(t); self.assertEqual(rc, 1, out); self.assertIn("S06", self.codes(out)); self.assertIn("S07", self.codes(out))
    def test_placeholder_in_fence_info_string_is_flagged(self):
        self.expect(self.mut("```python\ndef test_zehn_prozent():", "```python TBD\ndef test_zehn_prozent():"), "P01")
    def test_same_name_other_spelling_gets_suggestion_even_when_dissimilar(self):
        t = self.mut("- Liefert: `berechne_rabatt(betrag_cent: int, prozent: int) -> int`", "- Liefert: `xml_http_request_handler(x: int) -> int`")
        t = t.replace("- Nutzt: `berechne_rabatt(betrag_cent: int, prozent: int) -> int` aus Aufgabe 1", "- Nutzt: `XMLHttpRequestHandler(x: int) -> int` aus Aufgabe 1")
        out = self.expect(t, "I01"); self.assertIn("meinten Sie 'xml_http_request_handler'", out)
    def test_unreadable_plan_messages_name_the_reason(self):
        rc, out = self.run_main("check", str(self.dir / "nix.md")); self.assertEqual(rc, 2); self.assertIn("keine Datei", out)
        rc, out = self.run_main("check", str(self.dir)); self.assertEqual(rc, 2); self.assertIn("keine Datei", out)
    def test_echoed_plan_content_is_sanitised(self):
        t = self.mut("- Neu: `src/rabatt.py`", "- Neu: `pfad/\x1bdatei.py`")
        rc, out = self.check(t); self.assertEqual(rc, 1); self.assertIn("T07", self.codes(out)); self.assertNotIn("\x1b", out)
    # Audit 2026-12-02: Falsch-Positive und Luecken
    def test_html_comment_does_not_fill_a_section(self): self.expect(self.mut("- Beträge in Cent als ganze Zahlen (R1).\n", "<!-- nichts -->\n"), "H04")
    def test_none_with_reason_fills_review_focus(self):
        rc, out = self.check(self.mut("- Leerer Warenkorb ergibt 0 Cent (Aufgabe 2).\n", "keine: geprüft, alle Eingaben der Spezifikation sind durch Tests abgedeckt\n")); self.assertEqual(rc, 0, out)
    def test_none_list_item_needs_no_task_reference(self):
        rc, out = self.check(self.mut("- Leerer Warenkorb ergibt 0 Cent (Aufgabe 2).\n", "- keine, geprüft: alle Eingaben abgedeckt\n")); self.assertEqual(rc, 0, out)
    def test_none_without_reason_is_empty(self): self.expect(self.mut("- Leerer Warenkorb ergibt 0 Cent (Aufgabe 2).\n", "keine\n"), "H05")
    def test_review_focus_prose_lines_count_toward_limit(self):
        self.expect(self.mut("- Leerer Warenkorb ergibt 0 Cent (Aufgabe 2).\n", "".join(f"Fall {i} (Aufgabe 2).\n" for i in range(7))), "H07")
    def test_review_focus_prose_line_needs_task_reference(self): self.expect(self.mut("- Leerer Warenkorb ergibt 0 Cent (Aufgabe 2).\n", "Leerer Warenkorb ergibt 0 Cent.\n"), "H09")
    def test_goal_dash_is_empty(self): self.expect(self.mut("Berechnet Rabatte für Warenkörbe.", "-"), "H03")
    def test_wrapped_agent_note_accepted(self):
        t = self.mut("jede vor der nächsten verifizieren. Schritte nutzen", "jede vor der nächsten verifizieren.\n> Schritte nutzen")
        rc, out = self.check(t); self.assertEqual(rc, 0, out)
    def test_agent_note_checkbox_alone_is_not_enough(self): self.expect(self.mut("Diesen Plan Aufgabe für Aufgabe umsetzen, jede vor der nächsten verifizieren. Schritte nutzen Checkboxen (`- [ ]`) zur Nachverfolgung.", "`- [ ]`"), "H02")
    def test_field_value_on_following_line_accepted(self):
        rc, out = self.check(self.mut("**Architektur:** Eine reine", "**Architektur:**\nEine reine")); self.assertEqual(rc, 0, out)
    def test_bom_is_ignored(self):
        self.path.write_bytes(b"\xef\xbb\xbf" + GOOD.encode("utf-8")); rc, out = self.run_main("check", str(self.path)); self.assertEqual(rc, 0, out)
    def test_todo_inside_a_word_is_not_a_placeholder(self):
        rc, out = self.check(self.mut("Berechnet Rabatte für Warenkörbe.", "Baut eine TODO-App.")); self.assertEqual(rc, 0, out)
        self.expect(self.mut("Ganzzahlige Division, abrunden (R1).", "TODO: später."), "P01")
    def test_placeholder_variants(self):
        for ph in ("T.B.D.", "ＴＢＤ", "implement\nlater", "handle edge-cases", "Randfälle bitte behandeln", "Details werden noch ergänzt", "will be added later"):
            self.expect(self.mut("Ganzzahlige Division, abrunden (R1).", f"Ganzzahlige Division. {ph}."), "P01")
    def test_ellipsis_variants(self):
        for ell in ("…", "/* ... */", "# ... (Rest)"):
            self.expect(self.mut("    assert berechne_rabatt(1000, 10) == 100", f"    assert berechne_rabatt(1000, 10) == 100\n{ell}"), "P02")
    def test_generic_template_placeholder(self): self.expect(self.mut("Python 3.11, pytest.", "[Technologien]"), "P03")
    def test_markdown_link_is_not_a_template_placeholder(self):
        rc, out = self.check(self.mut("Python 3.11, pytest.", "Python 3.11, [pytest](docs/pytest.md).")); self.assertEqual(rc, 0, out)
    def test_directories_named_path_or_exact_are_fine(self):
        rc, out = self.check(self.mut("- Neu: `src/rabatt.py`", "- Neu: `src/path/rabatt.py`\n- Neu: `lib/exact/hilfe.py`")); self.assertEqual(rc, 0, out)
    def test_non_path_placeholders_rejected(self):
        for bad in ("src/", "<datei>", "...", "ht" + "tp://x", "[datei]"):
            self.expect(self.mut("- Neu: `src/rabatt.py`", f"- Neu: `{bad}`"), "T07")
    def test_backticked_run_call_in_title_is_not_verification(self):
        rc, out = self.check(self.mut("**Schritt 3: `berechne_rabatt(", "**Schritt 3: `run(x)` nutzen und `berechne_rabatt(")); self.assertEqual(rc, 0, out)
    def test_noun_ausfuehrung_is_not_verification(self):
        rc, out = self.check(self.mut("in `src/rabatt.py` implementieren**", "in `src/rabatt.py` implementieren (Ausführung ohne Nebenwirkung)**")); self.assertEqual(rc, 0, out)
    def test_common_result_words(self):
        red = self.mut("FAIL mit \"berechne_rabatt not defined\"", "{}"); green = "Erwartet: PASS\n\n- [ ] **Schritt 5: Commit**\n\n```bash\ngit add tests/test_rabatt.py"
        for e in ("Fehler: berechne_rabatt fehlt", "AssertionError", "ModuleNotFoundError", "NameError: name 'x' is not defined", "Red, Test scheitert"):
            rc, out = self.check(red.replace("{}", e)); self.assertEqual(rc, 0, (e, out))
        for e in ("OK", "alle Tests laufen durch", "0 failed", "1 passed", "0 Fehler"):
            rc, out = self.check(self.mut(green, green.replace("PASS", e))); self.assertEqual(rc, 0, (e, out))
    def test_negated_failure_words_are_not_red(self):
        for e in ("kein Fehler", "0 failed", "no error"): self.expect(self.mut("FAIL mit \"berechne_rabatt not defined\"", e), "S06")
    def test_hyphenated_and_is_not_multi_action(self):
        t = self.mut("Scheiternden Test schreiben**", "Test für Ein- und Ausgabe schreiben**"); rc, out = self.check(t, "--strict"); self.assertEqual(rc, 0, out)
    def test_implementation_before_red_run_rejected(self):
        t = GOOD.replace("- [ ] **Schritt 2: Test ausführen, er muss scheitern**", "- [ ] **Schritt 2: `berechne_rabatt(betrag_cent: int, prozent: int) -> int` in `src/rabatt.py` implementieren**\n\nGanzzahlige Division.\n\n- [ ] **Schritt 3: Test ausführen, er muss scheitern**", 1)
        i = t.index("- [ ] **Schritt 3: `berechne_rabatt(betrag_cent"); j = t.index("- [ ] **Schritt 4: Test ausführen, er muss bestehen**", i)
        t = t[:i] + t[j:]; t = t.replace("**Schritt 4: Test ausführen, er muss bestehen**", "**Schritt 4: Test ausführen, er muss bestehen**", 1)
        self.expect(t, "S12")
    def test_missing_implementation_step_warns(self):
        t = self.mut("**Schritt 3: `berechne_rabatt(betrag_cent: int, prozent: int) -> int` in `src/rabatt.py` implementieren**", "**Schritt 3: Code schreiben**")
        rc, out = self.check(t); self.assertEqual(rc, 0, out); self.assertIn("S13", self.codes(out))
    def test_commit_must_be_a_command_not_a_comment(self):
        self.expect(self.mut("git commit -m \"feat: berechne_rabatt\"", "# git commit später"), "S08")
        self.expect(self.mut("git commit -m \"feat: berechne_rabatt\"", "echo \"git commit\""), "S08")
    def test_none_word_elsewhere_in_consumes_line_is_no_backdoor(self):
        self.expect(self.mut("- Nutzt: keine", "- Nutzt: `ghost(x: Foo) -> Bar`, sonst keine"), "I01")
    def test_marker_applies_per_item_in_parentheses(self):
        t = self.mut("- Nutzt: `berechne_rabatt(betrag_cent: int, prozent: int) -> int` aus Aufgabe 1", "- Nutzt: `lade_datei(pfad: str) -> str` (extern), `berechne_rabatt(betrag_cent: int, prozent: int) -> int` aus Aufgabe 1")
        rc, out = self.check(t); self.assertEqual(rc, 0, out)
    def test_unknown_library_types_are_ignored_but_ordering_is_checked(self):
        t = self.mut("- Nutzt: `berechne_rabatt(betrag_cent: int, prozent: int) -> int` aus Aufgabe 1", "- Nutzt: `berechne_rabatt(betrag_cent: int, prozent: int) -> int` aus Aufgabe 1, `Path`, `UTF8`")
        rc, out = self.check(t); self.assertEqual(rc, 0, out)
        t2 = self.mut("- Nutzt: keine", "- Nutzt: `Rabatt`").replace("- Liefert: `rabatt_fuer_warenkorb(positionen: list[int], prozent: int) -> int`", "- Liefert: `rabatt_fuer_warenkorb(positionen: list[int], prozent: int) -> Rabatt`")
        self.expect(t2, "I01")
    def test_self_consumption_message(self):
        out = self.expect(self.mut("- Nutzt: keine", "- Nutzt: `berechne_rabatt(betrag_cent: int, prozent: int) -> int`"), "I01")
        self.assertIn("selben Aufgabe", out); self.assertNotIn("meinten Sie 'berechne_rabatt'", out)
    def test_name_variants_in_different_languages_are_fine(self):
        t = self.mut("Ganzzahlige Division, abrunden (R1).", "Ganzzahlige Division, abrunden (R1).\n\n```javascript\nreadFile(x)\n```\n\n```python\nread_file(x)\n```")
        rc, out = self.check(t); self.assertEqual(rc, 0, out)
    def test_name_variants_in_same_language_still_fail(self):
        self.expect(self.mut("Ganzzahlige Division, abrunden (R1).", "Ganzzahlige Division, abrunden (R1).\n\n```python\nclear_layers(x)\nclearLayers(x)\n```"), "I03")
    def test_first_letter_case_pairs_only_warn(self):
        t = self.mut("Ganzzahlige Division, abrunden (R1).", "Ganzzahlige Division, abrunden (R1).\n\n```go\nParse(x)\nparse(x)\n```")
        rc, out = self.check(t); self.assertEqual(rc, 0, out); self.assertIn("I03", self.codes(out)); self.assertEqual(self.check(t, "--strict")[0], 1)
    def test_spec_id_only_in_comment_or_goal_does_not_count(self):
        spec = SPEC + "- R3: Rundung.\n"
        self.expect(self.mut("Berechnet Rabatte für Warenkörbe.", "Berechnet Rabatte für Warenkörbe (R3)."), "C01", spec=spec)
        self.expect(self.mut("Ganzzahlige Division, abrunden (R1).", "Ganzzahlige Division, abrunden (R1).\n\n<!-- R3 -->"), "C01", spec=spec)
    def test_spec_id_in_a_task_counts(self):
        spec = SPEC + "- R3: Rundung.\n"; t = self.mut("Ganzzahlige Division, abrunden (R1).", "Ganzzahlige Division, abrunden (R1, R3).")
        rc, out = self.check(t, spec=spec); self.assertEqual(rc, 0, out)
    def test_more_id_schemes_recognised(self):
        self.expect(GOOD, "C01", spec=SPEC + "- FR-4: x\n- AC6: y\n- US5: z\n")
    def test_large_spec_id_list_is_fast_and_output_is_capped(self):
        import time
        spec = "# Spec\n" + "".join(f"- R{i}: x\n" for i in range(1000, 21000))
        t0 = time.time(); rc, out = self.check(GOOD, "--max-ratio", "100000", spec=spec); dt = time.time() - t0
        self.assertEqual(rc, 1); self.assertLess(dt, 5, dt); self.assertLess(len(out.splitlines()), 260); self.assertIn("weitere", out)
    def test_many_names_are_fast(self):
        import time
        defs = ", ".join(f"`def_{i:05d}(x: int) -> int`" for i in range(2500)); uses = ", ".join(f"`use_{i:05d}(x: int) -> int`" for i in range(2500))
        t = self.mut("- Liefert: `berechne_rabatt(betrag_cent: int, prozent: int) -> int`", "- Liefert: `berechne_rabatt(betrag_cent: int, prozent: int) -> int`, " + defs)
        t = t.replace("- Nutzt: `berechne_rabatt(betrag_cent: int, prozent: int) -> int` aus Aufgabe 1", "- Nutzt: `berechne_rabatt(betrag_cent: int, prozent: int) -> int` aus Aufgabe 1, " + uses)
        t0 = time.time(); rc, out = self.check(t); dt = time.time() - t0
        self.assertLess(dt, 8, dt); self.assertIn("I01", self.codes(out))
    def test_c1_and_bidi_controls_are_sanitised(self):
        t = self.mut("- Neu: `src/rabatt.py`", "- Neu: `pfad/" + chr(0x9B) + "31m" + chr(0x202E) + "datei.py`")
        rc, out = self.check(t); self.assertIn("T07", self.codes(out)); self.assertNotIn(chr(0x9B), out); self.assertNotIn(chr(0x202E), out)
    def test_mixed_failure_and_success_words_do_not_count_as_green(self):
        green = "Erwartet: PASS\n\n- [ ] **Schritt 5: Commit**\n\n```bash\ngit add tests/test_rabatt.py"
        self.expect(self.mut(green, green.replace("PASS", "Error beim Import, danach OK")), "S07")
    def test_link_text_equal_to_a_placeholder_word_is_fine(self):
        rc, out = self.check(self.mut("Python 3.11, pytest.", "Python 3.11, [Technologien](docs/technik.md).")); self.assertEqual(rc, 0, out)
    def test_names_shorter_than_five_characters_are_not_compared(self):
        t = self.mut("def test_zehn_prozent():", "def test_zehn_prozent():\n    a_b(1)\n    ab(1)")
        rc, out = self.check(t, "--strict"); self.assertEqual(rc, 0, out)
    def test_numeric_options_reject_unicode_digits_nan_inf_and_huge_values(self):
        self.path.write_text(GOOD, encoding="utf-8")
        for opt, bad in (("--max-steps", "1_0"), ("--max-steps", chr(0x663)), ("--max-steps", "+3"), ("--max-steps", "1" * 10), ("--max-steps", "0"),
                         ("--max-ratio", "nan"), ("--max-ratio", "inf"), ("--max-ratio", "1e3"), ("--max-ratio", "-1"), ("--max-ratio", chr(0x663)), ("--max-ratio", "0")):
            self.assertEqual(self.run_main("check", str(self.path), opt, bad)[0], 2, (opt, bad))
        self.assertEqual(self.run_main("check", str(self.path), "--max-steps", "8", "--max-ratio", "4.5")[0], 0)
    def test_line_and_paragraph_separators_and_long_text_are_sanitised(self):
        self.assertEqual(plan_gate.clean("a" + chr(0x2028) + "b" + chr(0x2029) + "c" + chr(0x200B) + "d"), "a b c d")
        self.assertLessEqual(len(plan_gate.clean("x" * 10000)), plan_gate.MAX_TEXT)
        self.assertEqual(plan_gate.clean("x \udcff y").count("\udcff"), 0)
    # Vorlage
    def test_template_prints_all_structure(self):
        rc, out = self.run_main("template"); self.assertEqual(rc, 0)
        for m in ("Umsetzungsplan", "**Ziel:**", "**Architektur:**", "**Technik:**", "**Spezifikation:**", "## Globale Vorgaben",
                  "## Prüffokus", "---", "### Aufgabe 1:", "**Dateien:**", "**Schnittstellen:**", "- [ ] **Schritt 1:", "Ausführen:", "Erwartet:", "git commit"):
            self.assertIn(m, out, m)
    def test_template_fails_check_only_because_of_placeholders(self):
        rc, tpl = self.run_main("template"); r, out = self.check(tpl)
        self.assertEqual(r, 1)
        bad = {c for c in self.codes(out) if c[0] in "HS" or c in ("T01", "T02", "T04", "T05", "T06", "T08", "T09")}
        self.assertEqual(bad, set(), out); self.assertIn("P03", self.codes(out))

if __name__ == "__main__":
    unittest.main()
