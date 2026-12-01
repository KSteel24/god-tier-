#!/usr/bin/env python3
"""TDD-Zustandsautomat. Protokolliert gemeldete Exit-Codes und erzwingt die Reihenfolge
ROT -> GRUEN -> (REFACTOR) -> Suite. Kein Netz, keine Ausfuehrung von Testbefehlen."""
import argparse, json, os, sys, threading, time
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

DEFAULT_STATE = ".tdd-state.json"
LOCK_TRIES = 400
STALE_SECONDS = 5
EMPTY = {"phase": "idle", "suite_ok": False, "failed": [], "cycles": 0, "events": []}

class StateError(Exception):
    pass

def clean(text):
    return "".join(" " if ord(c) < 32 or ord(c) == 127 else c for c in str(text))

def valid(st):
    return (isinstance(st, dict) and isinstance(st.get("phase"), str)
            and isinstance(st.get("events"), list) and isinstance(st.get("failed"), list)
            and isinstance(st.get("suite_ok"), bool)
            and isinstance(st.get("cycles"), int) and not isinstance(st.get("cycles"), bool))

@contextmanager
def locked(path):
    lock = str(path) + ".lock"
    Path(lock).parent.mkdir(parents=True, exist_ok=True)
    for _ in range(LOCK_TRIES):
        try:
            fd = os.open(lock, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
            os.close(fd)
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
        yield
    finally:
        try:
            os.unlink(lock)
        except OSError:
            pass

def load(path):
    p = Path(path)
    if not p.exists():
        return json.loads(json.dumps(EMPTY))
    try:
        st = json.loads(p.read_text(encoding="utf-8"))
        if not valid(st):
            raise ValueError("Struktur oder Typen")
        return st
    except (ValueError, OSError) as e:
        raise StateError(f"Zustandsdatei defekt ({e}). Mit 'reset' neu beginnen.")

def save(path, st):
    tmp = f"{path}.{os.getpid()}.{threading.get_ident()}.tmp"
    Path(tmp).write_text(json.dumps(st, indent=1, ensure_ascii=False), encoding="utf-8")
    os.replace(tmp, path)

def log(st, cmd, code, ok, label="", note=""):
    st["events"].append({"t": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                         "cmd": cmd, "exit": code, "ok": ok, "label": label, "note": note})

def reject(st, path, cmd, code, msg, label=""):
    log(st, cmd, code, False, label, msg)
    save(path, st)
    print("REGELVERSTOSS: " + msg)
    return 1

def cmd_red(st, a, path):
    if a.code == 0:
        return reject(st, path, "red", a.code, "Test besteht sofort: er prueft Bestehendes. Test korrigieren.", clean(a.label))
    if a.code < 0 or a.code in (126, 127):
        return reject(st, path, "red", a.code, "Exit-Code zeigt Befehl nicht gefunden oder nicht ausfuehrbar, kein Testfehlschlag. Testbefehl pruefen.", clean(a.label))
    if a.kind == "error":
        return reject(st, path, "red", a.code, "Test wirft Fehler statt zu scheitern. Fehler beheben, wiederholen, bis er richtig scheitert.", clean(a.label))
    st["phase"], st["suite_ok"], st["failed"] = "red", False, []
    label = clean(a.label)
    log(st, "red", a.code, True, label)
    save(path, st)
    print(f"ROT bestaetigt: {label or '(ohne Label)'}. Jetzt minimalen Code schreiben.")
    return 0

def cmd_green(st, a, path):
    if st["phase"] not in ("red",):
        return reject(st, path, "green", a.code, "GRUEN ohne bestaetigtes ROT. Erst 'red' aufzeichnen.")
    if a.code != 0:
        return reject(st, path, "green", a.code, "Test scheitert noch. Code korrigieren, nie den Test.")
    st["phase"] = "green"
    st["cycles"] += 1
    log(st, "green", a.code, True)
    save(path, st)
    print("GRUEN bestaetigt. Als Naechstes die gesamte Projekt-Suite ausfuehren und 'suite' aufzeichnen.")
    return 0

def cmd_refactor(st, a, path):
    if st["phase"] not in ("green", "refactor"):
        return reject(st, path, "refactor", a.code, "REFACTOR nur nach GRUEN.")
    if a.code != 0:
        st["suite_ok"] = False
        return reject(st, path, "refactor", a.code, "Refactoring hat Tests gebrochen. Rueckgaengig machen, gruen bleiben.")
    st["phase"], st["suite_ok"] = "refactor", False
    log(st, "refactor", a.code, True)
    save(path, st)
    print("REFACTOR gruen. Suite erneut ausfuehren und 'suite' aufzeichnen.")
    return 0

def cmd_suite(st, a, path):
    if st["phase"] not in ("green", "refactor"):
        return reject(st, path, "suite", a.code, "Suite erst nach GRUEN oder REFACTOR aufzeichnen.")
    failed = [n for n in (clean(x).strip() for x in a.failed) if n]
    st["suite_ok"] = a.code == 0
    st["failed"] = [] if a.code == 0 else failed
    log(st, "suite", a.code, a.code == 0, note=",".join(st["failed"]))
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

def build_parser():
    ap = argparse.ArgumentParser(prog="tdd_gate.py")
    ap.add_argument("--state", default=DEFAULT_STATE)
    sub = ap.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("red"); r.add_argument("code", type=int)
    r.add_argument("--kind", choices=["fail", "error"], required=True); r.add_argument("--label", default="")
    for name in ("green", "refactor"):
        sub.add_parser(name).add_argument("code", type=int)
    s = sub.add_parser("suite"); s.add_argument("code", type=int); s.add_argument("--failed", nargs="+", action="extend", default=[])
    for name in ("check", "status", "reset"):
        sub.add_parser(name)
    return ap

HANDLERS = {"red": cmd_red, "green": cmd_green, "refactor": cmd_refactor,
            "suite": cmd_suite, "check": cmd_check, "status": cmd_status}

def main(argv=None):
    try:
        a = build_parser().parse_args(argv)
    except SystemExit as e:
        return e.code if isinstance(e.code, int) else 2
    path = a.state
    if a.cmd == "reset":
        try:
            Path(path).unlink(missing_ok=True)
        except OSError as e:
            print("FEHLER: " + str(e), file=sys.stderr)
            return 2
        print("Zustand geloescht.")
        return 0
    try:
        with locked(path):
            st = load(path)
            return HANDLERS[a.cmd](st, a, path)
    except StateError as e:
        print("FEHLER: " + str(e), file=sys.stderr)
        return 2

if __name__ == "__main__":
    sys.exit(main())
