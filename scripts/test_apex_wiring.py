"""Prueft Text- und Verdrahtungsregeln des Apex-Upgrades (Spec docs/specs/2026-12-24-apex-upgrade.md)."""
import contextlib, io, sys, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ACTIVE, SOURCE = ROOT / ".claude/skills", ROOT / "god-tier-skills"
sys.path.insert(0, str(ACTIVE / "god-skill-assimilator/scripts"))
from validate_skill import validate_tree

NEW_SKILLS = {
    "god-design-system": ("Agentur", "Layout-Hierarchie", "Typografie", "Farbsystem", "OKLCH", "HSL", "lila", "Glasmorphismus",
                          "3-Spalten", "CDN", "`default`", "`hover`", "`focus-visible`", "`active`", "`loading`", "Skeleton",
                          "`empty`", "`error`", "Phase 1", "Phase 2", "Phase 3", "Opus", "Sonnet", "Haiku", "DESIGN_SPEC.md",
                          "## Design-Tokens", "## Typo-Skala", "## Referenz-Komponente", "design_gate.py", "concept", "check",
                          "scan", "## Grenzen"),
    "god-motion": ("CSS", "motion/react", "GSAP", "ScrollTrigger", "WebGL", "Canvas", "`transform`", "`opacity`", "`clip-path`",
                   "`width`", "`height`", "`top`", "`left`", "`margin`", "linear", "Spring", "cubic-bezier(0.22, 1, 0.36, 1)",
                   "100–160 ms", "280–400 ms", "30 %", "0,7", "40–60 ms", "500 ms", "prefers-reduced-motion", "gsap.context()",
                   "revert()", "dispose()", "Three.js", "linear()", "## Grenzen"),
    "god-visual-qa": ("1440×900", "375×812", "scrollWidth > clientWidth", "Konsolen", "Seitenfehler", "Screenshots", "Haiku",
                      "visual_check.js", "--out", "localhost", "127.0.0.1", "Exit 0", "1 Befund", "2 Aufruffehler", "3 ",
                      "NICHT GEPRÜFT", "overflow-x: hidden", "## Grenzen"),
}


def read(path):
    return (ROOT / path).read_text(encoding="utf-8")


def tree(path):
    return {p.relative_to(path).as_posix(): p.read_bytes() for p in path.rglob("*")
            if p.is_file() and "__pycache__" not in p.parts}


def assert_skill(case, name, tokens):
    out = io.StringIO()
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
        code = validate_tree(str(ACTIVE / name))
    case.assertEqual(code, 0, out.getvalue())
    text = (ACTIVE / name / "SKILL.md").read_text(encoding="utf-8")
    case.assertLessEqual(len(text.splitlines()), 99, name)
    case.assertEqual(tree(ACTIVE / name), tree(SOURCE / name), name + ": Ordner nicht identisch")
    case.assertEqual([t for t in tokens if t not in text], [], name)


class Apex(unittest.TestCase):
    def test_skills(self):
        for name, tokens in NEW_SKILLS.items():
            with self.subTest(name):
                assert_skill(self, name, tokens)
        for skill in [*ACTIVE.glob("*/SKILL.md"), *SOURCE.glob("*/SKILL.md")]:
            self.assertLessEqual(len(skill.read_text(encoding="utf-8").splitlines()), 99, str(skill))


if __name__ == "__main__":
    unittest.main()
