#!/usr/bin/env python3
"""TDD-Zustandsautomat. Protokolliert gemeldete Exit-Codes und erzwingt die Reihenfolge
ROT -> GRUEN -> (REFACTOR) -> Suite. Kein Netz, keine Ausfuehrung von Testbefehlen.
"""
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


DEFAULT_STATE = ".tdd-state.json"
NOT_RUN = (126, 127)
PHASES = ("idle", "red", "green", "refactor")

def empty():
    return {"phase": "idle", "suite_ok": False, "failed": [], "cycles": 0, "events": []}

def valid(st):
    return (isinstance(st, dict) and set(empty()) <= set(st) and st["phase"] in PHASES
            and isinstance(st["failed"], list) and all(isinstance(x, str) for x in st["failed"])
            and isinstance(st["suite_ok"], bool) and isint(st["cycles"]) and st["cycles"] >= 0)

def entry(code, label="", note=""):
    return clean(f"exit={code} label={label} note={note}")

def cmd_red(st, a, path):
    label = clean(a.label)
    if a.code == 0:
        return reject(st, path, "red", "Test besteht sofort: er prueft Bestehendes. Test korrigieren. " + entry(a.code, label))
    if a.code < 0 or a.code in NOT_RUN:
        return reject(st, path, "red", "Exit-Code zeigt Befehl nicht gefunden oder nicht ausfuehrbar, kein Testfehlschlag. Testbefehl pruefen. " + entry(a.code, label))
    if a.kind == "error":
        return reject(st, path, "red", "Test wirft Fehler statt zu scheitern. Fehler beheben, wiederholen, bis er richtig scheitert. " + entry(a.code, label))
    st["phase"], st["suite_ok"], st["failed"] = "red", False, []
    log(st, "red", True, entry(a.code, label))
    save(path, st)
    print(f"ROT bestaetigt: {label or '(ohne Label)'}. Jetzt minimalen Code schreiben.")
    return 0

def cmd_green(st, a, path):
    if st["phase"] != "red":
        return reject(st, path, "green", "GRUEN ohne bestaetigtes ROT. Erst 'red' aufzeichnen.")
    if a.code != 0:
        return reject(st, path, "green", "Test scheitert noch. Code korrigieren, nie den Test.")
    st["phase"] = "green"
    st["cycles"] += 1
    log(st, "green", True, entry(a.code))
    save(path, st)
    print("GRUEN bestaetigt. Als Naechstes die gesamte Projekt-Suite ausfuehren und 'suite' aufzeichnen.")
    return 0

def cmd_refactor(st, a, path):
    if st["phase"] not in ("green", "refactor"):
        return reject(st, path, "refactor", "REFACTOR nur nach GRUEN.")
    if a.code != 0:
        st["suite_ok"] = False
        return reject(st, path, "refactor", "Refactoring hat Tests gebrochen. Rueckgaengig machen, gruen bleiben.")
    st["phase"], st["suite_ok"] = "refactor", False
    log(st, "refactor", True, entry(a.code))
    save(path, st)
    print("REFACTOR gruen. Suite erneut ausfuehren und 'suite' aufzeichnen.")
    return 0

def cmd_suite(st, a, path):
    if st["phase"] not in ("green", "refactor"):
        return reject(st, path, "suite", "Suite erst nach GRUEN oder REFACTOR aufzeichnen.")
    failed = [n for n in (clean(x) for x in a.failed) if n]
    st["suite_ok"] = a.code == 0
    st["failed"] = [] if a.code == 0 else failed
    log(st, "suite", a.code == 0, entry(a.code, note=",".join(st["failed"])))
    save(path, st)
    if a.code == 0:
        print("Suite gruen.")
        return 0
    print("Suite ROT. Jeder Fehlschlag kommt namentlich in den Bericht: " + (", ".join(failed) or "(Namen fehlen: mit --failed nennen)"))
    return 1

def cmd_check(st, a, path):
    problems = []
    if st["cycles"] == 0:
        problems.append("Kein abgeschlossener Zyklus aufgezeichnet.")
    if st["phase"] == "red":
        problems.append("Offener Zyklus: ROT ohne GRUEN.")
    if st["phase"] in ("green", "refactor") and not st["suite_ok"]:
        problems.append("Suite nicht gruen aufgezeichnet (gesamte Projekt-Suite ausfuehren).")
    if st["failed"]:
        problems.append("BERICHTEN, namentlich: " + ", ".join(st["failed"]))
    if problems:
        print("CHECK FAIL")
        for p in problems:
            print("  - " + p)
        return 1
    print(f"CHECK PASS: {st['cycles']} Zyklus/Zyklen, Suite gruen.")
    return 0

def cmd_status(st, a, path):
    print(f"phase={st['phase']} cycles={st['cycles']} suite_ok={st['suite_ok']} events={len(st['events'])}")
    return 0

def commands(sub):
    r = sub.add_parser("red"); r.add_argument("code", type=num)
    r.add_argument("--kind", choices=["fail", "error"], required=True); r.add_argument("--label", default="")
    for name in ("green", "refactor"):
        sub.add_parser(name).add_argument("code", type=num)
    s = sub.add_parser("suite"); s.add_argument("code", type=num); s.add_argument("--failed", nargs="+", action="extend", default=[])
    for name in ("check", "status"):
        sub.add_parser(name)

HANDLERS = {"red": cmd_red, "green": cmd_green, "refactor": cmd_refactor,
            "suite": cmd_suite, "check": cmd_check, "status": cmd_status}

def main(argv=None):
    return run_gate(argv, "tdd_gate.py", DEFAULT_STATE, commands, HANDLERS, empty, valid)

if __name__ == "__main__":
    sys.exit(main())
