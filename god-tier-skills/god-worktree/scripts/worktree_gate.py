#!/usr/bin/env python3
"""Worktree-Gate: erzwingt die Schritte der Worktree-Einrichtung (Isolation erkennen, Einwilligung, nativ vor Git, Verzeichniswahl, Ignorier-Pruefung, Setup, Baseline, Bericht). Protokolliert Angaben des Agenten. Kein Netz, fuehrt nichts aus."""
import argparse, json, os, re, sys, threading, time, unicodedata
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

LOCK_TRIES = 400
STALE_SECONDS = 5
MAX_TEXT = 2000

class StateError(Exception):
    pass

def clean(text):
    safe = str(text).encode("utf-8", "replace").decode("utf-8")
    return "".join(" " if unicodedata.category(c) in ("Cc", "Cf", "Zl", "Zp") else c for c in safe).strip()[:MAX_TEXT]

def num(text):
    if not re.fullmatch(r"-?[0-9]{1,9}", text):
        raise argparse.ArgumentTypeError("ganze Zahl aus ASCII-Ziffern erwartet (hoechstens 9 Stellen): " + clean(text)[:40])
    return int(text)

def looks_like_state(path):
    try:
        text = Path(path).read_text(encoding="utf-8", errors="replace")
    except OSError:
        return True
    try:
        data = json.loads(text)
    except (ValueError, RecursionError):
        return False
    return isinstance(data, dict) and isinstance(data.get("events"), list)

def join(parts):
    return clean(" ".join(parts))

def isint(v):
    return isinstance(v, int) and not isinstance(v, bool)

@contextmanager
def locked(path):
    lock = str(path) + ".lock"
    Path(lock).parent.mkdir(parents=True, exist_ok=True)
    for _ in range(LOCK_TRIES):
        try:
            os.close(os.open(lock, os.O_CREAT | os.O_EXCL | os.O_WRONLY))
            break
        except FileExistsError:
            try:
                if time.time() - os.stat(lock).st_mtime > STALE_SECONDS:
                    os.unlink(lock)
            except OSError:
                pass
            time.sleep(0.025)
    else:
        raise StateError("Sperrdatei belegt. Parallelen Aufruf abwarten oder " + lock + " loeschen.")
    try:
        yield lock
    finally:
        try:
            os.unlink(lock)
        except OSError:
            pass

def load(path, empty, valid):
    p = Path(path)
    if not p.exists():
        return empty()
    try:
        st = json.loads(p.read_text(encoding="utf-8"))
        if not (valid(st) and isinstance(st.get("events"), list)):
            raise ValueError("Struktur oder Typen")
        return st
    except (ValueError, OSError, RecursionError) as e:
        raise StateError(f"Zustandsdatei defekt ({e}). Mit 'reset' neu beginnen.")

def save(path, st):
    tmp = f"{path}.{os.getpid()}.{threading.get_ident()}.tmp"
    try:
        Path(tmp).write_text(json.dumps(st, indent=1, ensure_ascii=False), encoding="utf-8")
        os.replace(tmp, path)
    except BaseException:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        raise

def log(st, cmd, ok, text=""):
    st["events"].append({"t": datetime.now(timezone.utc).isoformat(timespec="seconds"), "cmd": cmd, "ok": ok, "text": text})

def reject(st, path, cmd, msg):
    log(st, cmd, False, msg)
    save(path, st)
    print("REGELVERSTOSS: " + msg)
    return 1

def run_gate(argv, prog, default_state, commands, handlers, empty, valid, before=None, reset_guard=None, post_parse=None, globals_=None, extra=None):
    ap = argparse.ArgumentParser(prog=prog)
    ap.add_argument("--state", default=default_state)
    if globals_:
        globals_(ap)
    sub = ap.add_subparsers(dest="command", required=True)
    commands(sub)
    sub.add_parser("reset").add_argument("--force", action="store_true")
    try:
        a = ap.parse_args(argv)
        if post_parse:
            post_parse(ap, a)
    except SystemExit as e:
        return e.code if isinstance(e.code, int) else 2
    path = a.state
    try:
        with locked(path) as lock:
            if a.command == "reset":
                try:
                    cur = load(path, empty, valid)
                except StateError:
                    cur = None
                if cur is None and Path(path).is_file() and not looks_like_state(path) and not a.force:
                    print("REGELVERSTOSS: " + path + " sieht nicht wie eine Zustandsdatei aus: nur mit 'reset --force' loeschen.")
                    return 1
                msg = reset_guard(cur) if (reset_guard and cur is not None) else None
                if msg and not a.force:
                    return reject(cur, path, "reset", msg)
                Path(path).unlink(missing_ok=True)
                print("Zustand geloescht.")
                return 0
            st = load(path, empty, valid)
            msg = before(st, a) if before else None
            if msg:
                return reject(st, path, a.command, msg)
            return handlers[a.command](st, a, path, *([extra(a, path, lock)] if extra else []))
    except (StateError, OSError) as e:
        print("FEHLER: " + str(e), file=sys.stderr)
        return 2

import re

DEFAULT_STATE = ".worktree-state.json"
RE_BRANCH_BAD = re.compile(r"[\s~^:?*\[\\]|\.\.|//|@\{")
NOT_RUN = (126, 127)

def empty():
    return {"detect": None, "consent": None, "dir": None, "ignore": None, "isolation": None, "mechanism": None,
            "path": "", "setup": False, "baseline": None, "ready": False, "events": []}

def valid(st):
    if not isinstance(st, dict) or not set(empty()) <= set(st):
        return False
    d, dr, bl = st["detect"], st["dir"], st["baseline"]
    ok = d is None or (isinstance(d, dict) and all(isinstance(d.get(k), str) for k in ("kind", "branch")))
    ok = ok and (dr is None or (isinstance(dr, dict) and isinstance(dr.get("path"), str)
                                and isinstance(dr.get("reason"), str) and isinstance(dr.get("outside"), bool)))
    ok = ok and (bl is None or (isinstance(bl, dict) and isinstance(bl.get("ok"), bool) and isinstance(bl.get("decision"), str)
                                and isinstance(bl.get("none"), str) and all(isint(bl.get(k)) for k in ("exit", "tests", "failures"))))
    for k in ("consent", "ignore", "isolation", "mechanism"):
        ok = ok and (st[k] is None or isinstance(st[k], str))
    return ok and isinstance(st["path"], str) and isinstance(st["setup"], bool) and isinstance(st["ready"], bool)

def branch_problem(b):
    """Branchnamen nach git check-ref-format, soweit sie Pfad und Optionen betreffen. Steuerzeichen sind vorher durch clean() zu Leerzeichen geworden."""
    if RE_BRANCH_BAD.search(b) or b == "@" or b.startswith(("-", "/")) or b.endswith(("/", ".")):
        return True
    return any(seg.startswith(".") or seg.endswith(".lock") for seg in b.split("/"))

def norm(p):
    return os.path.normcase(os.path.normpath(p))

def before(st, a):
    if a.command in ("check", "status"):
        return None
    if st["ready"]:
        return "Ablauf abgeschlossen (bereit gemeldet). Mit 'reset' neu beginnen."
    if a.command != "detect" and st["detect"] is None:
        return "Schritt 0 fehlt: erst 'detect' mit der Ausgabe von git rev-parse."
    return None

def cmd_detect(st, a, path):
    if st["isolation"] is not None:
        return reject(st, path, "detect", "Isolation bereits entschieden: ein neuer Ablauf braucht 'reset', sonst liesse sich ein zweiter Worktree anlegen.")
    gd, gc = clean(a.git_dir), clean(a.git_common_dir)
    if not gd or not gc:
        return reject(st, path, "detect", "git-Befehle nicht ausgefuehrt: --git-dir und --git-common-dir nennen (Ausgabe von git rev-parse).")
    sub = clean(a.superproject or "")
    kind = "submodule" if sub else ("linked-worktree" if norm(gd) != norm(gc) else "normal-repo")
    events = st["events"]
    st.clear()
    st.update(empty())
    st["events"] = events
    branch = clean(a.branch or "")
    wtpath = clean(a.path or "")
    where = f" unter {wtpath}" if wtpath else ""
    st["detect"] = {"kind": kind, "branch": branch}
    if kind == "linked-worktree":
        st["isolation"] = "existing"
        msg = (f"Bereits isoliert{where} auf Branch {branch}: kein weiterer Worktree, weiter mit Setup." if branch else
               f"Bereits isoliert{where} (Detached HEAD, extern verwaltet): kein weiterer Worktree, Branch-Erstellung beim Abschluss noetig (god-branch-finish).")
    elif kind == "submodule":
        msg = "Submodul erkannt: wie ein normales Repository behandeln, Einwilligung fuer einen Worktree einholen (consent)."
    else:
        msg = "Normales Repository: Einwilligung fuer einen isolierten Worktree einholen (consent), sofern Sir sie nicht schon erklaert hat."
    log(st, "detect", True, f"{kind} {branch}".strip())
    save(path, st)
    print(msg)
    return 0

def cmd_consent(st, a, path):
    if st["isolation"] == "existing":
        return reject(st, path, "consent", "Bereits isoliert: keine Einwilligung noetig, kein weiterer Worktree.")
    if st["isolation"] in ("created", "in_place"):
        return reject(st, path, "consent", "Isolation bereits entschieden.")
    st["consent"] = a.value
    if a.value == "declined":
        st["isolation"], st["mechanism"] = "in_place", None
        msg = "Einwilligung abgelehnt: in diesem Verzeichnis arbeiten, weiter mit Setup."
    else:
        msg = "Einwilligung liegt vor: natives Worktree-Werkzeug suchen und nutzen (create native), sonst Git-Fallback (dir, ignored, create git)."
    log(st, "consent", True, a.value)
    save(path, st)
    print(msg)
    return 0

def need_consent(st, path, cmd):
    if st["isolation"] == "existing":
        return reject(st, path, cmd, "Bereits in einem Worktree: kein weiterer Worktree (Schritt 0).")
    if st["isolation"] in ("created", "in_place"):
        return reject(st, path, cmd, "Isolation bereits entschieden: kein weiterer Worktree.")
    if st["consent"] not in ("granted", "declared"):
        return reject(st, path, cmd, "Einwilligung fehlt: erst 'consent granted' oder 'consent declared'.")
    return None

def cmd_dir(st, a, path):
    r = need_consent(st, path, "dir")
    if r:
        return r
    declared = clean(a.declared or "")
    if a.outside_repo and not os.path.isabs(declared):
        return reject(st, path, "dir", "--outside-repo gilt nur mit absolutem Pfad: relative Pfade liegen im Projekt und brauchen die Ignorier-Pruefung.")
    if declared:
        chosen, reason = declared, "von Sir deklariert"
    elif a.dot is None or a.plain is None:
        return reject(st, path, "dir", "Ergebnisse von ls fuer .worktrees und worktrees nennen (--dot, --plain) oder --declared.")
    elif a.dot == "yes":
        chosen, reason = ".worktrees", "vorhanden (.worktrees gewinnt, auch wenn beide existieren)"
    elif a.plain == "yes":
        chosen, reason = "worktrees", "vorhanden"
    else:
        chosen, reason = ".worktrees", "Standard"
    st["dir"] = {"path": chosen, "reason": reason, "outside": bool(a.outside_repo)}
    st["ignore"] = "unneeded" if a.outside_repo else None
    log(st, "dir", True, chosen)
    save(path, st)
    print(f"Verzeichnis: {chosen} ({reason})." + ("" if a.outside_repo else " Jetzt Ignorierung pruefen (git check-ignore), dann 'ignored yes|no'."))
    return 0

def cmd_ignored(st, a, path):
    if st["dir"] is None:
        return reject(st, path, "ignored", "Verzeichnis fehlt: erst 'dir'.")
    if st["dir"]["outside"]:
        return reject(st, path, "ignored", "Verzeichnis liegt ausserhalb des Projekts: keine Ignorier-Pruefung noetig.")
    st["ignore"] = "ignored" if a.value == "yes" else "missing"
    log(st, "ignored", True, a.value)
    save(path, st)
    print("Verzeichnis ist ignoriert." if a.value == "yes" else "Nicht ignoriert: .gitignore ergaenzen, committen, dann 'ignore-fixed --committed'.")
    return 0

def cmd_ignore_fixed(st, a, path):
    if st["ignore"] != "missing":
        return reject(st, path, "ignore-fixed", "Nur nach 'ignored no' sinnvoll.")
    st["ignore"] = "fixed"
    log(st, "ignore-fixed", True)
    save(path, st)
    print(".gitignore ergaenzt und committet.")
    return 0

def cmd_create(st, a, path):
    r = need_consent(st, path, "create")
    if r:
        return r
    wt = clean(a.path)
    if not wt:
        return reject(st, path, "create", "Pfad des Worktrees benennen.")
    if a.kind == "native":
        if not clean(a.tool or ""):
            return reject(st, path, "create", "Name des nativen Werkzeugs nennen (--tool).")
        how = "native"
    else:
        if not a.no_native_tool:
            return reject(st, path, "create", "Git-Fallback nur, wenn kein natives Worktree-Werkzeug verfuegbar ist: --no-native-tool bestaetigt das.")
        if st["dir"] is None:
            return reject(st, path, "create", "Verzeichnis fehlt: erst 'dir'.")
        if st["ignore"] is None:
            return reject(st, path, "create", "Erst pruefen, ob das Verzeichnis ignoriert ist ('ignored yes|no').")
        if st["ignore"] == "missing":
            return reject(st, path, "create", "Verzeichnis ist nicht ignoriert: .gitignore ergaenzen und committen ('ignore-fixed'), sonst landet der Worktree im Repository.")
        branch = clean(a.branch or "")
        if not branch:
            return reject(st, path, "create", "Branchname benennen (--branch).")
        if branch_problem(branch):
            return reject(st, path, "create", f"Ungueltiger Branchname '{branch}': keine '..', Leerzeichen, fuehrendes '-' oder '.', kein Sonderzeichen aus git check-ref-format.")
        if norm(wt) != norm(os.path.join(st["dir"]["path"], branch)):
            return reject(st, path, "create", f"Pfad muss '<Verzeichnis>/<Branch>' sein: erwartet {os.path.join(st['dir']['path'], branch)}.")
        how = "git"
    st["isolation"], st["mechanism"], st["path"] = "created", how, wt
    log(st, "create", True, f"{how}: {wt}")
    save(path, st)
    print(f"Worktree angelegt ({how}): {wt}. Weiter mit Setup.")
    return 0

def cmd_sandbox_denied(st, a, path):
    r = need_consent(st, path, "sandbox-denied")
    if r:
        return r
    if st["dir"] is None or st["ignore"] not in ("ignored", "fixed", "unneeded"):
        return reject(st, path, "sandbox-denied", "Sandbox-Fallback gilt nur nach einem Git-Versuch (dir und Ignorier-Pruefung zuvor).")
    st["isolation"], st["mechanism"] = "in_place", "sandbox"
    log(st, "sandbox-denied", True)
    save(path, st)
    print("Sandbox verhinderte die Worktree-Erstellung: Sir mitteilen, im aktuellen Verzeichnis weiterarbeiten, Setup und Baseline dort.")
    return 0

def cmd_setup(st, a, path):
    if st["isolation"] is None:
        return reject(st, path, "setup", "Isolation nicht entschieden (Erkennung, Einwilligung, Erstellung): Setup erst danach.")
    ran = join(a.ran or [])
    if a.none == bool(a.ran) or (a.ran and not ran):
        return reject(st, path, "setup", "Entweder --ran <Befehle> (ausgefuehrtes Setup) oder --none (keine Manifestdatei), nicht beides, nicht leer.")
    st["setup"] = True
    log(st, "setup", True, ran or "keines")
    save(path, st)
    print("Setup aufgezeichnet. Jetzt die saubere Baseline pruefen (Tests ausfuehren, 'baseline').")
    return 0

def cmd_baseline(st, a, path):
    if not st["setup"]:
        return reject(st, path, "baseline", "Setup fehlt: erst 'setup'.")
    if a.none is not None:
        if st["baseline"] is not None and not st["baseline"]["ok"]:
            return reject(st, path, "baseline", "Baseline ist rot aufgezeichnet: kein --none. Entscheidung von Sir ('decision') oder echte Testlaeufe.")
        reason = join(a.none)
        if not reason:
            return reject(st, path, "baseline", "Grund nennen, warum es keine Tests gibt.")
        st["baseline"] = {"ok": True, "exit": 0, "tests": 0, "failures": 0, "decision": "", "none": reason}
        log(st, "baseline", True, "keine Tests: " + reason)
        save(path, st)
        print("Baseline ohne Testsuite aufgezeichnet.")
        return 0
    if a.exit < 0 or a.exit in NOT_RUN:
        return reject(st, path, "baseline", f"Testbefehl nicht ausgefuehrt (Exit {a.exit}): kein Beleg.")
    if a.tests < 0 or a.failures < 0:
        return reject(st, path, "baseline", "Zaehlungen duerfen nicht negativ sein.")
    if a.tests == 0 and a.exit == 0:
        return reject(st, path, "baseline", "Keine Tests gelaufen: kein Beleg (hat das Projekt keine, 'baseline --none <Grund>').")
    ok = a.exit == 0 and a.failures == 0
    st["baseline"] = {"ok": ok, "exit": a.exit, "tests": a.tests, "failures": a.failures, "decision": "", "none": ""}
    log(st, "baseline", ok, f"{a.tests} Tests, {a.failures} Fehlschlaege")
    save(path, st)
    if ok:
        print(f"Baseline sauber ({a.tests} Tests, 0 Fehlschlaege).")
        return 0
    why = "keine Tests gelaufen, etwa Build- oder Importfehler" if a.tests == 0 else f"{a.failures} Fehlschlaege"
    print(f"Baseline rot (Exit {a.exit}, {why}): berichten, Sir fragen, ob weitergemacht oder untersucht wird ('decision').")
    return 1

def cmd_decision(st, a, path):
    if st["baseline"] is None or st["baseline"]["ok"]:
        return reject(st, path, "decision", "Nur bei roter Baseline: es gibt nichts zu entscheiden.")
    text = join(a.text)
    if not text:
        return reject(st, path, "decision", "Entscheidung von Sir benennen (Wortlaut).")
    st["baseline"]["decision"] = a.value
    log(st, "decision", True, f"{a.value}: {text}")
    save(path, st)
    print("Entscheidung aufgezeichnet: " + a.value + ("." if a.value == "proceed" else ". Ursache untersuchen, dann neue Baseline."))
    return 0

def cmd_report(st, a, path):
    wt, feature = clean(a.path), join(a.feature)
    bl = st["baseline"]
    if st["isolation"] is None:
        return reject(st, path, "report", "Isolation nicht entschieden.")
    if not st["setup"]:
        return reject(st, path, "report", "Setup fehlt.")
    if bl is None:
        return reject(st, path, "report", "Baseline fehlt.")
    if not bl["ok"] and bl["decision"] != "proceed":
        return reject(st, path, "report", "Baseline rot ohne Entscheidung von Sir (weiter): Bericht gesperrt.")
    if not wt or not feature:
        return reject(st, path, "report", "Pfad (--path) und Funktionsname (--feature) benennen.")
    if st["isolation"] == "created" and norm(wt) != norm(st["path"]):
        return reject(st, path, "report", f"Pfad weicht vom erstellten Worktree ab: erwartet {st['path']}.")
    if st["isolation"] == "in_place":
        why = "Einwilligung abgelehnt" if st["consent"] == "declined" else "Sandbox verhinderte die Erstellung"
        lines = [f"Arbeit im aktuellen Verzeichnis {wt} (kein Worktree: {why})"]
    else:
        lines = [f"Worktree bereit unter {wt}"]
    if bl["none"]:
        lines.append(f"Keine Tests vorhanden ({bl['none']})")
    elif bl["ok"]:
        lines.append(f"Tests bestehen ({bl['tests']} Tests, 0 Fehlschlaege)")
    elif bl["tests"] == 0:
        lines.append(f"Testlauf scheitert (Exit {bl['exit']}, keine Tests gelaufen), Sir entschied: weiter")
    else:
        lines.append(f"Tests scheitern ({bl['tests']} Tests, {bl['failures']} Fehlschlaege), Sir entschied: weiter")
    det = st["detect"]
    if det["kind"] == "linked-worktree" and not det["branch"]:
        lines.append("Detached HEAD (extern verwaltet): Branch-Erstellung beim Abschluss noetig (god-branch-finish).")
    lines.append(f"Bereit, {feature} umzusetzen")
    st["ready"] = True
    log(st, "report", True, feature)
    save(path, st)
    print("\n".join(lines))
    return 0

def cmd_check(st, a, path):
    problems = []
    if st["detect"] is None:
        problems.append("Schritt 0 (detect) fehlt.")
    else:
        if st["isolation"] is None:
            problems.append("Isolation nicht entschieden (consent, create).")
        if not st["setup"]:
            problems.append("Setup fehlt.")
        bl = st["baseline"]
        if bl is None:
            problems.append("Baseline fehlt.")
        elif not bl["ok"] and bl["decision"] != "proceed":
            problems.append("Baseline rot ohne Entscheidung von Sir.")
        if not st["ready"]:
            problems.append("Bericht (report) noch nicht abgegeben.")
    if problems:
        print("CHECK FAIL")
        for p in problems:
            print("  - " + p)
        return 1
    print("CHECK PASS: Isolation entschieden, Setup und Baseline belegt, Bericht abgegeben.")
    return 0

def cmd_status(st, a, path):
    bl = st["baseline"]
    print(f"isolation={st['isolation']} mechanism={st['mechanism']} consent={st['consent']} setup={st['setup']} "
          f"baseline={'-' if bl is None else ('ok' if bl['ok'] else 'rot')} ready={st['ready']}")
    return 0

def commands(sub):
    d = sub.add_parser("detect")
    d.add_argument("--git-dir", required=True); d.add_argument("--git-common-dir", required=True)
    d.add_argument("--superproject", default=""); d.add_argument("--branch", default=""); d.add_argument("--path", default="")
    sub.add_parser("consent").add_argument("value", choices=["granted", "declared", "declined"])
    r = sub.add_parser("dir")
    r.add_argument("--declared"); r.add_argument("--dot", choices=["yes", "no"]); r.add_argument("--plain", choices=["yes", "no"])
    r.add_argument("--outside-repo", action="store_true")
    sub.add_parser("ignored").add_argument("value", choices=["yes", "no"])
    sub.add_parser("ignore-fixed").add_argument("--committed", action="store_true")
    c = sub.add_parser("create")
    c.add_argument("kind", choices=["native", "git"]); c.add_argument("path")
    c.add_argument("--tool"); c.add_argument("--branch"); c.add_argument("--no-native-tool", action="store_true")
    sub.add_parser("sandbox-denied").add_argument("--no-native-tool", action="store_true")
    s = sub.add_parser("setup")
    s.add_argument("--none", action="store_true"); s.add_argument("--ran", nargs="+")
    b = sub.add_parser("baseline")
    b.add_argument("exit", nargs="?", type=int); b.add_argument("--tests", type=int); b.add_argument("--failures", type=int)
    b.add_argument("--none", nargs="+")
    dc = sub.add_parser("decision")
    dc.add_argument("value", choices=["proceed", "investigate"]); dc.add_argument("text", nargs="+")
    rp = sub.add_parser("report")
    rp.add_argument("--path", required=True); rp.add_argument("--feature", nargs="+", required=True)
    for n in ("check", "status"):
        sub.add_parser(n)

HANDLERS = {"detect": cmd_detect, "consent": cmd_consent, "dir": cmd_dir, "ignored": cmd_ignored, "ignore-fixed": cmd_ignore_fixed,
            "create": cmd_create, "sandbox-denied": cmd_sandbox_denied, "setup": cmd_setup, "baseline": cmd_baseline,
            "decision": cmd_decision, "report": cmd_report, "check": cmd_check, "status": cmd_status}

def post_parse(ap, a):
    c = a.command
    if c == "create" and a.kind == "native" and a.tool is None:
        ap.error("create native braucht --tool <Werkzeugname>")
    if c == "create" and a.kind == "git" and a.branch is None:
        ap.error("create git braucht --branch <Name>")
    if c == "ignore-fixed" and not a.committed:
        ap.error("ignore-fixed braucht --committed: die .gitignore-Aenderung muss committet sein")
    if c == "sandbox-denied" and not a.no_native_tool:
        ap.error("sandbox-denied braucht --no-native-tool: der Git-Fallback setzt voraus, dass kein natives Werkzeug existiert")
    if c == "baseline" and a.none is None and (a.exit is None or a.tests is None or a.failures is None):
        ap.error("baseline braucht <Exit> --tests N --failures F oder --none <Grund>")

def main(argv=None):
    return run_gate(argv, "worktree_gate.py", DEFAULT_STATE, commands, HANDLERS, empty, valid, before=before, post_parse=post_parse)

if __name__ == "__main__":
    sys.exit(main())
