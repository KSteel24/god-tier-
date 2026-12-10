#!/usr/bin/env python3
"""PreToolUse-Waechter fuer Claude Code. Lokal, ohne Netz, schreibt nichts.
Sperrt (Exit 2, Begruendung auf stderr): Umgehung von Git-Hooks (--no-verify, -n, core.hooksPath) bei commit/merge/push/am/rebase/
cherry-pick; Schreiben, Loeschen, Verschieben oder Inline-Code auf Gate-Zustandsdateien (.<name>-state.json); Aenderungen unter .git/hooks.
Fragt nach (Exit 0 mit JSON): Aenderungen am Waechter und an den Claude-Einstellungen selbst.
Grenzen: Erkennt direkte Befehle und sh/bash -c/eval-Huellen. Verschleierte Namen, eigene Skriptdateien und fremde Programme sieht er nicht.
Es ist ein Schutz gegen Versehen und Gewohnheit, kein Sandkasten."""
import json, re, shlex, sys

STATE_RX = re.compile(r"(?:^|/)\.(?:tdd|debug|verify|worktree|dispatch|review|branchfinish|slop)-state\.json(?:\.lock)?$")
STATE_IN_TEXT = re.compile(r"\.(?:tdd|debug|verify|worktree|dispatch|review|branchfinish|slop)-state\.json")
HOOK_DIR_RX = re.compile(r"(?:^|/)\.git/hooks(?:/|$)")
HOOKED = {"commit", "merge", "push", "am", "rebase", "cherry-pick"}
VALUE_FLAGS = {"commit": "mFCctSu", "merge": "mFsXS"}
VALUE_LONG = {"--message", "--file", "--reuse-message", "--reedit-message", "--author", "--date", "--cleanup", "--template", "--fixup", "--squash"}
WRITERS = {"rm", "mv", "cp", "truncate", "tee", "dd", "ln", "shred", "install", "unlink", "rmdir", "chmod", "chown", "touch"}
INTERPRETERS = {"python", "python3", "node", "ruby", "perl", "php", "bash", "sh", "zsh", "dash", "awk", "lua"}
SELF_RX = re.compile(r"(?:^|/)\.claude/(?:hooks/[^/]+|settings(?:\.local)?\.json)$")
WRAPPERS = {"sh", "bash", "zsh", "dash"}

def segments(cmd):
    """Zerlegt an Operatoren ausserhalb von Anfuehrungszeichen; $( und Backticks oeffnen auch in doppelten Anfuehrungszeichen ein neues Segment."""
    out, cur, i, sq, dq = [], [], 0, False, False
    while i < len(cmd):
        c = cmd[i]
        if c == "\\" and not sq and i + 1 < len(cmd):
            cur.append(cmd[i:i + 2]); i += 2; continue
        if c == "'" and not dq:
            sq = not sq
        elif c == '"' and not sq:
            dq = not dq
        elif not sq and (cmd.startswith("$(", i) or c == "`"):
            out.append("".join(cur)); cur = []; i += 2 if c == "$" else 1; continue
        elif not sq and not dq and (c in ";\n|&()"):
            out.append("".join(cur)); cur = []; i += 1; continue
        cur.append(c); i += 1
    out.append("".join(cur))
    return [s for s in out if s.strip()]

def tokens(seg):
    try:
        return shlex.split(seg, posix=True)
    except ValueError:
        return seg.split()

def program(toks):
    i = 0
    while i < len(toks) and (re.fullmatch(r"\w+=\S*", toks[i]) or toks[i] in ("sudo", "env", "command", "exec", "nohup", "time")):
        i += 1
    return (toks[i].rsplit("/", 1)[-1] if i < len(toks) else ""), i

def git_findings(toks):
    out = []
    if "git" not in [t.rsplit("/", 1)[-1] for t in toks[:6]]:
        return out
    i = next(k for k, t in enumerate(toks) if t.rsplit("/", 1)[-1] == "git") + 1
    while i < len(toks) and toks[i].startswith("-"):
        t = toks[i]
        if t in ("-c", "--config-env"):
            if i + 1 < len(toks) and re.match(r"core\.hookspath", toks[i + 1], re.I):
                out.append("git -c core.hooksPath umgeht die Hooks.")
            i += 2
            continue
        if t == "-C" or t in ("--git-dir", "--work-tree", "--namespace"):
            i += 2
            continue
        if re.match(r"-c.*core\.hookspath", t, re.I):
            out.append("git -c core.hooksPath umgeht die Hooks.")
        i += 1
    if i >= len(toks):
        return out
    sub, rest = toks[i], toks[i + 1:]
    if sub == "config" and any(re.search(r"core\.hookspath", t, re.I) for t in rest):
        out.append("core.hooksPath darf nicht veraendert werden.")
    if sub in HOOKED:
        skip = False
        for t in rest:
            if skip:
                skip = False
                continue
            if t == "--":
                break
            if t == "--no-verify" or t.startswith("--no-verify="):
                out.append(f"git {sub} --no-verify umgeht die Hooks.")
            elif t in VALUE_LONG:
                skip = True
            elif sub in VALUE_FLAGS and re.fullmatch(r"-[A-Za-z]+", t):
                for pos, ch in enumerate(t[1:], 1):
                    if ch in VALUE_FLAGS[sub]:
                        skip = pos == len(t) - 1
                        break
                    if ch == "n":
                        out.append(f"git {sub} -n ist --no-verify und umgeht die Hooks.")
                        break
    return out

def state_findings(toks, seg):
    prog, i = program(toks)
    if any(t.endswith("_gate.py") for t in toks):
        return []
    mentions = STATE_IN_TEXT.search(seg) is not None
    out = []
    if mentions and prog in WRITERS:
        out.append(f"{prog} auf eine Gate-Zustandsdatei: Zustand nur ueber das Gate aendern.")
    if mentions and prog in ("sed", "perl", "awk", "gawk") and any(re.fullmatch(r"-[A-Za-z]*i[A-Za-z]*(?:\S*)", t) or t.startswith("--in-place") for t in toks[i + 1:]):
        out.append("In-place-Bearbeitung einer Gate-Zustandsdatei.")
    if mentions and prog in INTERPRETERS and any(re.fullmatch(r"-[A-Za-z]*[ceEr]|--eval", t) for t in toks[i + 1:]):
        out.append("Inline-Code mit Gate-Zustandsdatei: Zustand nur ueber das Gate aendern.")
    if re.search(r">>?\s*['\"]?[^\s'\"<>|;&]*" + STATE_IN_TEXT.pattern, seg):
        out.append("Umleitung in eine Gate-Zustandsdatei.")
    return out

def hook_dir_findings(toks, seg):
    prog, i = program(toks)
    out = []
    if HOOK_DIR_RX.search(seg.replace("\\", "/")) or ".git/hooks" in seg:
        if prog in WRITERS or (prog in ("sed", "perl") and any(t.startswith("-") and "i" in t for t in toks[i + 1:])):
            out.append(f"{prog} unter .git/hooks: Hooks nur ueber scripts/install-hooks.sh aendern.")
        if re.search(r">>?\s*['\"]?[^\s'\"<>|;&]*\.git/hooks", seg):
            out.append("Umleitung nach .git/hooks.")
    return out

HEREDOC_RX = re.compile(r"<<-?\s*(['\"]?)(\w+)\1")

def split_heredocs(cmd):
    """Entfernt Heredoc-Koerper aus dem Befehl. Gibt (Befehl ohne Koerper, [(Programm der Zeile, Koerper)]) zurueck."""
    lines, kept, bodies, i = cmd.split("\n"), [], [], 0
    while i < len(lines):
        line = lines[i]; kept.append(line); i += 1
        m = HEREDOC_RX.search(line)
        if not m:
            continue
        toks = tokens(segments(line[:m.start()])[-1]) if segments(line[:m.start()]) else []
        body = []
        while i < len(lines) and lines[i].strip() != m.group(2):
            body.append(lines[i]); i += 1
        i += 1
        bodies.append((program(toks)[0] if toks else "", "\n".join(body)))
    return "\n".join(kept), bodies

def bash_findings(cmd, depth=0):
    out = []
    cmd, bodies = split_heredocs(cmd)
    for prog, body in bodies:
        if prog in WRAPPERS and depth < 3:
            out += bash_findings(body, depth + 1)
        elif prog in INTERPRETERS and STATE_IN_TEXT.search(body):
            out.append("Inline-Code (Heredoc) mit Gate-Zustandsdatei: Zustand nur ueber das Gate aendern.")
    for seg in segments(cmd):
        toks = tokens(seg)
        if not toks:
            continue
        out += git_findings(toks)
        out += state_findings(toks, seg)
        out += hook_dir_findings(toks, seg)
        prog, i = program(toks)
        if depth < 3 and prog in WRAPPERS and "-c" in toks[i + 1:]:
            j = toks.index("-c", i + 1)
            if j + 1 < len(toks):
                out += bash_findings(toks[j + 1], depth + 1)
        if depth < 3 and prog == "eval" and len(toks) > i + 1:
            out += bash_findings(" ".join(toks[i + 1:]), depth + 1)
    return list(dict.fromkeys(out))

def file_findings(path):
    p = str(path).replace("\\", "/")
    out = []
    if STATE_RX.search(p):
        out.append("Gate-Zustandsdateien nur ueber das jeweilige Gate aendern.")
    if HOOK_DIR_RX.search(p):
        out.append("Dateien unter .git/hooks nur ueber scripts/install-hooks.sh aendern.")
    return out

def decide(event):
    tool = event.get("tool_name", ""); inp = event.get("tool_input") or {}
    if not isinstance(inp, dict):
        return "allow", []
    if tool == "Bash":
        f = bash_findings(str(inp.get("command", "")))
        return ("deny", f) if f else ("allow", [])
    if tool in ("Edit", "Write", "MultiEdit", "NotebookEdit"):
        path = inp.get("file_path") or inp.get("notebook_path") or ""
        f = file_findings(path)
        if f:
            return "deny", f
        if SELF_RX.search(str(path).replace("\\", "/")):
            return "ask", ["Aenderung am Waechter oder an den Claude-Einstellungen: Sir bestaetigt."]
    return "allow", []

def main(stdin=None):
    try:
        event = json.loads((stdin if stdin is not None else sys.stdin).read())
        if not isinstance(event, dict):
            raise ValueError("kein Objekt")
    except (ValueError, RecursionError, OSError) as e:
        print("pretool_guard: Eingabe nicht lesbar, nicht blockiert: " + str(e)[:80], file=sys.stderr)
        return 1
    verdict, reasons = decide(event)
    if verdict == "deny":
        print("BLOCKIERT (pretool_guard): " + " ".join(reasons), file=sys.stderr)
        return 2
    if verdict == "ask":
        print(json.dumps({"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": "ask", "permissionDecisionReason": " ".join(reasons)}}))
    return 0

if __name__ == "__main__":
    sys.exit(main())
