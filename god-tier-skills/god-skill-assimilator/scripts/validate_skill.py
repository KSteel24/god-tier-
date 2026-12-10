#!/usr/bin/env python3
"""Deterministischer Gatekeeper: Form- und Muster-Lint fuer Skill-Ordner. Nur lesend, kein Netz."""
import sys, re
from pathlib import Path

MAX_LINES = 100
FORBIDDEN_PATTERNS = [
    r"\bgmail\b", r"\bslack\b", r"webhook", r"http://", r"https://api\.",
    r"finance.*cloud", r"\beval\s*\(", r"\bexec\s*\(", r"os\.system\s*\(",
    r"subprocess\.", r"base64\.b64decode", r"\bcurl\b", r"\bwget\b",
    r"rm\s+-rf", r"[​-‏‪-‮﻿]",
]
SUFFIXES = {".md", ".py", ".sh", ".json", ".yaml", ".yml"}

def validate_tree(skill_dir: str) -> int:
    root = Path(skill_dir).expanduser()
    errors = []
    skill_md = root / "SKILL.md"
    if not skill_md.is_file():
        print("FAIL: SKILL.md fehlt.", file=sys.stderr)
        return 1
    text = skill_md.read_text(encoding="utf-8", errors="replace")
    n = len(text.splitlines())
    if n > MAX_LINES:
        errors.append(f"SKILL.md hat {n}/{MAX_LINES} Zeilen. In references/ auslagern.")
    head = text[:600]
    if not text.startswith("---") or "description:" not in head:
        errors.append("YAML-Frontmatter oder description fehlt.")
    m = re.search(r"^name:\s*(\S+)", head, re.M)
    if not m or m.group(1) != root.resolve().name:
        errors.append("name im Frontmatter fehlt oder weicht vom Ordnernamen ab.")
    for p in sorted(root.rglob("*")):
        if not p.is_file() or p.suffix not in SUFFIXES or p.name == "validate_skill.py":
            continue
        if "__pycache__" in p.parts:
            continue
        body = p.read_text(encoding="utf-8", errors="ignore")
        for pat in FORBIDDEN_PATTERNS:
            if re.search(pat, body, re.IGNORECASE):
                errors.append(f"SECOPS: '{pat}' in {p.relative_to(root)}")
    if errors:
        print("FAIL: " + root.name, file=sys.stderr)
        for e in errors:
            print("  - " + e, file=sys.stderr)
        return 1
    print(f"PASS: {root.name} | {n} Zeilen | 0 SecOps-Verstoesse | APEX-ZERO Verified.")
    return 0

if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit("USAGE: python3 validate_skill.py <path_to_skill_dir>")
    sys.exit(validate_tree(sys.argv[1]))
