"""Prueft Text- und Verdrahtungsregeln des Apex-Upgrades (Spec docs/specs/2026-12-24-apex-upgrade.md)."""
import contextlib, hashlib, io, sys, unittest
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

    def test_routing(self):
        text = read("CLAUDE.md")
        self.assertIn("<model_routing>", text)
        block = text.split("<model_routing>", 1)[1].split("</model_routing>", 1)[0]
        for token in ("Opus", "`model: sonnet`", "`model: haiku`", "DESIGN_SPEC.md", "`god-plan`", "`god-debug`", "`god-tdd`",
                      "`god-verify`", "`god-worktree`", "`god-branch-finish`", "Sir's decision"):
            self.assertIn(token, block)
        self.assertLess(text.index("</core_directives>"), text.index("<model_routing>"))

    def test_wiring(self):
        core = read(".claude/skills/ui-ux-core/SKILL.md")
        for token in ("model: opus", "effort: high", "@font-face", "next/font/local", *NEW_SKILLS, "100–160 ms", "280–400 ms",
                      "30 %", "40–60 ms", "500 ms", "cubic-bezier(0.22, 1, 0.36, 1)", "prefers-reduced-motion"):
            self.assertIn(token, core)
        for stale in ("150–250", "300–500", "30–60"):
            self.assertNotIn(stale, core)
        ios = read(".claude/skills/ios-pwa-design/SKILL.md")
        for token in ("cubic-bezier(0.22, 1, 0.36, 1)", "100–160 ms", "280–400 ms", "30 %"):
            self.assertIn(token, ios)
        for stale in ("0.32, 0.72", "200 bis 350"):
            self.assertNotIn(stale, ios)
        verify = read(".claude/skills/god-verify/SKILL.md")
        for token in ("design_gate.py check", "god-visual-qa", "visual_check.js"):
            self.assertIn(token, verify)
        for name in ("ui-ux-core", "ios-pwa-design", "god-verify"):
            assert_skill(self, name, ())

    def test_docs(self):
        for path in ("god-tier-skills/README.md", "god-tier-skills/NOTICE.md", ".claude/skills/NOTICE.md"):
            text = read(path)
            for name in NEW_SKILLS:
                self.assertIn(name, text, path)
        count = len(list(ACTIVE.glob("*/SKILL.md")))
        for path in (".claude-plugin/plugin.json", ".claude-plugin/marketplace.json"):
            self.assertIn(f"{count} Skills", read(path), path)
        self.assertIn(f"{count} Stück", read("god-tier-skills/README.md"))
        for path in ("god-tier-skills/NOTICE.md", ".claude/skills/NOTICE.md"):
            for script in ("god-design-system/scripts/design_gate.py", "god-design-system/scripts/test_design_gate.py",
                           "god-visual-qa/scripts/visual_check.js", "god-visual-qa/scripts/test_visual_check.js"):
                digest = hashlib.sha256((ACTIVE / script).read_bytes()).hexdigest()
                self.assertIn(digest, read(path), path + ": " + script)


if __name__ == "__main__":
    unittest.main()
