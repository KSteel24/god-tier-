#!/usr/bin/env python3
"""Installiert den PreToolUse-Waechter global nach <home>/.claude (Cloud-Sitzungen, die ausserhalb des Repos starten, und Linux/macOS).
Kopiert .claude/hooks/pretool_guard.py nach <home>/.claude/hooks/ und traegt die PreToolUse-Hooks in <home>/.claude/settings.json ein.
Idempotent, gemergt (fremde Einstellungen und fremde Hooks bleiben), atomar geschrieben. Defekte settings.json wird nie ueberschrieben.
Aufruf: install-global-guard.py [--home DIR] [--uninstall] [--check] [--quiet]   Lokal, kein Netz."""
import argparse, json, os, shutil, sys, tempfile
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
MARK = "pretool_guard.py"
CMD = 'f="$HOME/.claude/hooks/pretool_guard.py"; [ -f "$f" ] || exit 0; exec python3 -B -I "$f"'
MATCHERS = ("Bash", "Edit|Write|MultiEdit|NotebookEdit")

def ours(entry):
    return isinstance(entry, dict) and any(isinstance(h, dict) and MARK in str(h.get("command", "")) for h in (entry.get("hooks") or []) if isinstance(h, dict))

def merge(settings, uninstall=False):
    hooks = settings.get("hooks")
    if hooks is None:
        hooks = {}
    if not isinstance(hooks, dict):
        raise ValueError("hooks ist kein Objekt")
    pre = hooks.get("PreToolUse", [])
    if not isinstance(pre, list):
        raise ValueError("hooks.PreToolUse ist keine Liste")
    pre = [e for e in pre if not ours(e)]
    if not uninstall:
        pre += [{"matcher": m, "hooks": [{"type": "command", "command": CMD}]} for m in MATCHERS]
    if pre:
        hooks["PreToolUse"] = pre
    else:
        hooks.pop("PreToolUse", None)
    if hooks:
        settings["hooks"] = hooks
    else:
        settings.pop("hooks", None)
    return settings

def write_atomic(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=str(path.parent), prefix=path.name + ".", suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            fh.write(text)
        os.replace(tmp, path)
    except BaseException:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        raise

def load_settings(path):
    if not path.exists():
        return {}
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise ValueError("settings.json ist kein Objekt")
    return data

def status(home):
    g = home / ".claude" / "hooks" / MARK
    try:
        pre = (load_settings(home / ".claude" / "settings.json").get("hooks") or {}).get("PreToolUse") or []
    except (ValueError, OSError, AttributeError):
        return False
    return g.is_file() and sum(1 for e in pre if ours(e)) == len(MATCHERS) and g.read_bytes() == (REPO / ".claude/hooks" / MARK).read_bytes()

def main(argv=None):
    ap = argparse.ArgumentParser(prog="install-global-guard.py")
    ap.add_argument("--home", default=str(Path.home()))
    ap.add_argument("--uninstall", action="store_true"); ap.add_argument("--check", action="store_true"); ap.add_argument("--quiet", action="store_true")
    a = ap.parse_args(argv)
    say = (lambda *_: None) if a.quiet else print
    home = Path(a.home)
    if a.check:
        ok = status(home); say("aktiv" if ok else "nicht aktiv oder veraltet"); return 0 if ok else 1
    src = REPO / ".claude" / "hooks" / MARK
    dst_dir = home / ".claude" / "hooks"; spath = home / ".claude" / "settings.json"
    try:
        settings = merge(load_settings(spath), a.uninstall)
    except (ValueError, OSError) as e:
        print("FEHLER: " + str(spath) + " nicht lesbar oder unerwartet (" + str(e)[:80] + "). Nichts geaendert.", file=sys.stderr); return 2
    try:
        if a.uninstall:
            (dst_dir / MARK).unlink(missing_ok=True)
        else:
            if not src.is_file():
                print("FEHLER: Quelle fehlt: " + str(src), file=sys.stderr); return 2
            dst_dir.mkdir(parents=True, exist_ok=True)
            tmp = dst_dir / (MARK + ".tmp"); shutil.copyfile(src, tmp); os.replace(tmp, dst_dir / MARK)
        write_atomic(spath, json.dumps(settings, indent=2, ensure_ascii=False) + "\n")
    except OSError as e:
        print("FEHLER: " + str(e)[:120], file=sys.stderr); return 2
    say("Waechter global entfernt." if a.uninstall else "Waechter global installiert: " + str(dst_dir / MARK))
    return 0

if __name__ == "__main__":
    sys.exit(main())
