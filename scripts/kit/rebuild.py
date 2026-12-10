"""Baut Gate und Tests eines Skills aus scripts/kit/skills/<kit> in beide Skillordner (aktiv und Quelle).
Aufruf: python3 rebuild.py <kit-name> <skill-ordner> <skript-name> <test-name>   Beispiel: rebuild.py tdd god-tdd tdd_gate.py test_tdd_gate.py"""
import sys
from pathlib import Path
from assemble import assemble, assemble_tests
K = Path(__file__).resolve().parent; R = K.parent.parent
def main(kit, skill, script, tests):
    S = K / "skills" / kit; doc = (S / "doc.txt").read_text(encoding="utf-8")
    for base in (R / ".claude/skills", R / "god-tier-skills"):
        d = base / skill / "scripts"; d.mkdir(parents=True, exist_ok=True)
        assemble(doc, S / "domain.txt", d / script); assemble_tests(S / "test_header.txt", S / "test_body.txt", d / tests)
        (d / script).chmod(0o755)
if __name__ == "__main__":
    main(*sys.argv[1:5])
