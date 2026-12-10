#!/usr/bin/env python3
"""Gate fuer god-dispatch: erzwingt Reihenfolge und Regeln der parallelen Beauftragung aus Angaben des Agents, fuehrt selbst nichts aus."""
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

DEFAULT_STATE = ".dispatch-state.json"
NOT_RUN = (126, 127)
MODES = ("parallel", "sequential", "single")
STR_KEYS = ("name", "scope", "goal", "constraints", "output")

def empty():
    return {"assess": None, "mode": None, "domains": [], "dispatch": None, "returned": [], "integration": None,
            "outcome": None, "events": []}

def valid(st):
    if not isinstance(st, dict) or not set(empty()) <= set(st):
        return False
    a, d, i = st["assess"], st["dispatch"], st["integration"]
    ok = a is None or (isinstance(a, dict) and isint(a.get("tasks")) and all(isinstance(a.get(k), bool) for k in ("independent", "shared", "exploratory", "full_context")))
    ok = ok and (st["mode"] is None or st["mode"] in MODES)
    ok = ok and isinstance(st["domains"], list) and all(isinstance(x, dict) and all(isinstance(x.get(k), str) for k in STR_KEYS) for x in st["domains"])
    ok = ok and (d is None or (isinstance(d, dict) and isint(d.get("count")) and isinstance(d.get("one_response"), bool)))
    ok = ok and isinstance(st["returned"], list) and all(isinstance(x, dict) and isinstance(x.get("name"), str) and isinstance(x.get("summary"), str) for x in st["returned"])
    ok = ok and (i is None or (isinstance(i, dict) and isinstance(i.get("ok"), bool) and isinstance(i.get("conflicts"), bool) and isinstance(i.get("spot"), bool)
                               and all(isint(i.get(k)) for k in ("exit", "tests", "failures"))))
    ok = ok and st["outcome"] in (None, "reported", "aborted")
    return ok and consistent(st)

def consistent(st):
    a, d, i = st["assess"], st["dispatch"], st["integration"]
    names = [x["name"] for x in st["domains"]]
    got = [x["name"] for x in st["returned"]]
    if (a is None) != (st["mode"] is None) or (st["domains"] and a is None):
        return False
    if d is not None and (d["count"] != len(st["domains"]) or not st["domains"]):
        return False
    if st["returned"] and d is None or len(got) != len(set(got)) or not set(got) <= set(names):
        return False
    if i is not None:
        if d is None or len(got) != len(names):
            return False
        if i["ok"] != ((not i["conflicts"]) and i["exit"] == 0 and i["failures"] == 0 and i["spot"]):
            return False
    return st["outcome"] != "reported" or (i is not None and i["ok"])

def before(st, a):
    if a.command in ("check", "status"):
        return None
    if st["outcome"] is not None:
        return "Ablauf abgeschlossen (" + st["outcome"] + "). Mit 'reset' neu beginnen."
    return None

def norm(text):
    t = " ".join(text.lower().replace("\\", "/").split())
    t = re.sub(r"/+", "/", t)
    while t.startswith("./"):
        t = t[2:]
    return t.rstrip("/")

def cmd_assess(st, a, path):
    if st["dispatch"] is not None:
        return reject(st, path, "assess", "Agents sind schon beauftragt: neue Bewertung nur nach 'reset'.")
    if a.tasks < 2:
        return reject(st, path, "assess", "Weniger als 2 Aufgaben: kein Parallelfall, selbst bearbeiten.")
    yes = lambda v: v == "yes"
    ind, sh, ex, fc = yes(a.independent), yes(a.shared_state), yes(a.exploratory), yes(a.full_context)
    if ex or fc or not ind:
        mode = "single"
        why = "verwandte, explorative oder kontextabhaengige Probleme: ein Agent bearbeitet alles"
    elif sh:
        mode = "sequential"
        why = "geteilter Zustand: Agents wuerden sich stoeren, nacheinander beauftragen"
    else:
        mode = "parallel"
        why = "unabhaengige Domaenen ohne geteilten Zustand: ein Agent je Domaene, gleichzeitig"
    st["assess"] = {"tasks": a.tasks, "independent": ind, "shared": sh, "exploratory": ex, "full_context": fc}
    st["mode"], st["domains"] = mode, []
    log(st, "assess", True, f"{a.tasks} Aufgaben: {mode}")
    save(path, st)
    print(f"Modus {mode}: {why}.")
    return 0

def cmd_domain(st, a, path):
    if st["mode"] is None:
        return reject(st, path, "domain", "Bewertung fehlt: erst 'assess'.")
    if st["dispatch"] is not None:
        return reject(st, path, "domain", "Agents sind schon beauftragt: keine weiteren Domaenen.")
    vals = {"name": clean(a.name), "scope": join(a.scope), "goal": join(a.goal), "constraints": join(a.constraints), "output": join(a.output)}
    empties = [k for k, v in vals.items() if not v]
    if empties:
        return reject(st, path, "domain", "Leere Angaben: " + ", ".join(empties) + ". Jeder Agent braucht Umfang, Ziel, Grenzen und erwartete Ausgabe.")
    limit = 1 if st["mode"] == "single" else st["assess"]["tasks"]
    if len(st["domains"]) >= limit:
        return reject(st, path, "domain", f"Genug Domaenen ({limit}): " + ("ein einziger Agent bearbeitet alles." if limit == 1 else "mehr Domaenen als Aufgaben."))
    for d in st["domains"]:
        if norm(d["name"]) == norm(vals["name"]):
            return reject(st, path, "domain", f"Domaene '{vals['name']}' gibt es schon.")
        if norm(d["scope"]) == norm(vals["scope"]):
            return reject(st, path, "domain", f"Umfang deckt sich mit Domaene '{d['name']}': Agents wuerden sich ueberschneiden.")
    st["domains"].append(vals)
    log(st, "domain", True, vals["name"])
    save(path, st)
    print(f"Domaene {len(st['domains'])}/{limit} aufgenommen: {vals['name']}.")
    return 0

def cmd_dispatch(st, a, path):
    if st["mode"] is None:
        return reject(st, path, "dispatch", "Bewertung fehlt: erst 'assess'.")
    if st["dispatch"] is not None:
        return reject(st, path, "dispatch", "Schon beauftragt.")
    n, tasks, one = len(st["domains"]), st["assess"]["tasks"], a.one_response == "yes"
    if st["mode"] == "single":
        if n != 1:
            return reject(st, path, "dispatch", "Modus single braucht genau eine Domaene.")
    else:
        if n < 2 or n != tasks:
            return reject(st, path, "dispatch", f"Domaenen unvollstaendig: {n} von {tasks} beschrieben (mindestens 2).")
        if st["mode"] == "parallel" and not one:
            return reject(st, path, "dispatch", "Parallel heisst: alle Beauftragungen in EINER Antwort. Eine je Antwort ist sequentiell.")
        if st["mode"] == "sequential" and one:
            return reject(st, path, "dispatch", "Geteilter Zustand: nicht gleichzeitig beauftragen, eine Beauftragung je Antwort.")
    st["dispatch"] = {"count": n, "one_response": one}
    log(st, "dispatch", True, f"{n} Agents, {st['mode']}")
    save(path, st)
    print(f"{n} Agent(s) beauftragt ({st['mode']}). Jeder bekommt nur seinen Prompt, nie den Sitzungsverlauf. Ergebnisse mit 'returned' melden.")
    return 0

def cmd_returned(st, a, path):
    if st["dispatch"] is None:
        return reject(st, path, "returned", "Nichts beauftragt: erst 'dispatch'.")
    name = clean(a.name)
    match = [d for d in st["domains"] if norm(d["name"]) == norm(name)]
    if not match:
        return reject(st, path, "returned", f"Unbekannte Domaene '{name}'.")
    if any(norm(r["name"]) == norm(name) for r in st["returned"]):
        return reject(st, path, "returned", f"Ergebnis von '{match[0]['name']}' schon gemeldet.")
    summary = join(a.summary)
    if not summary:
        return reject(st, path, "returned", "Zusammenfassung des Agents lesen und benennen (--summary): Ursache und Aenderungen.")
    st["returned"].append({"name": match[0]["name"], "summary": summary})
    log(st, "returned", True, match[0]["name"] + ": " + summary)
    save(path, st)
    print(f"Ergebnis {len(st['returned'])}/{len(st['domains'])} gelesen: {match[0]['name']}.")
    return 0

def cmd_integrate(st, a, path):
    if st["dispatch"] is None or len(st["returned"]) < len(st["domains"]):
        return reject(st, path, "integrate", "Nicht alle Agents haben geliefert: erst alle Ergebnisse lesen ('returned').")
    if a.exit < 0 or a.exit in NOT_RUN:
        return reject(st, path, "integrate", f"Testbefehl nicht ausgefuehrt (Exit {a.exit}): kein Beleg, die ganze Suite laufen lassen.")
    if a.tests < 0 or a.failures < 0:
        return reject(st, path, "integrate", "Zaehlungen duerfen nicht negativ sein.")
    if a.tests == 0 and a.exit == 0:
        return reject(st, path, "integrate", "Keine Tests gelaufen: kein Beleg.")
    conflicts, spot = a.conflicts == "yes", a.spot_check == "yes"
    ok = (not conflicts) and a.exit == 0 and a.failures == 0 and spot
    st["integration"] = {"ok": ok, "conflicts": conflicts, "exit": a.exit, "tests": a.tests, "failures": a.failures, "spot": spot}
    log(st, "integrate", ok, f"Konflikte={a.conflicts} Exit={a.exit} {a.tests} Tests {a.failures} Fehlschlaege Stichprobe={a.spot_check}")
    save(path, st)
    if ok:
        print(f"Integration sauber ({a.tests} Tests, 0 Fehlschlaege, keine Konflikte, Stichprobe erledigt).")
        return 0
    why = []
    if conflicts:
        why.append("Konflikte zwischen den Agents aufloesen")
    if a.exit != 0 or a.failures != 0:
        why.append("Suite ist rot: Ursache klaeren")
    if not spot:
        why.append("Stichprobe fehlt: Agents machen systematische Fehler")
    print("Integration offen: " + "; ".join(why) + ". Danach 'integrate' erneut.")
    return 1

def cmd_report(st, a, path):
    i = st["integration"]
    if i is None or not i["ok"]:
        return reject(st, path, "report", "Integration fehlt oder ist nicht sauber: Bericht gesperrt.")
    summary = join(a.summary)
    if not summary:
        return reject(st, path, "report", "Ergebnis benennen (--summary): was gefunden und geaendert wurde.")
    st["outcome"] = "reported"
    log(st, "report", True, summary)
    save(path, st)
    print(f"{len(st['domains'])} Domaene(n) bearbeitet ({st['mode']}), keine Konflikte, Suite gruen ({i['tests']} Tests): {summary}")
    return 0

def cmd_abort(st, a, path):
    reason = join(a.reason)
    if not reason:
        return reject(st, path, "abort", "Grund benennen (--reason).")
    open_n = len(st["domains"]) - len(st["returned"]) if st["dispatch"] is not None else 0
    st["outcome"] = "aborted"
    log(st, "abort", True, reason)
    save(path, st)
    print("Abgebrochen: " + reason + (f". {open_n} Agent(s) ohne gelesenes Ergebnis, nichts integriert." if open_n else ". Nichts integriert."))
    return 0

def cmd_check(st, a, path):
    problems = []
    if st["mode"] is None:
        problems.append("Bewertung (assess) fehlt.")
    else:
        if not st["domains"]:
            problems.append("Keine Domaene beschrieben.")
        if st["dispatch"] is None:
            problems.append("Nicht beauftragt (dispatch).")
        elif len(st["returned"]) < len(st["domains"]):
            problems.append(f"Ergebnisse fehlen: {len(st['returned'])} von {len(st['domains'])} gelesen.")
        elif st["integration"] is None or not st["integration"]["ok"]:
            problems.append("Integration fehlt oder ist nicht sauber.")
        if st["outcome"] == "aborted":
            problems.append("Ablauf abgebrochen, nichts integriert.")
        elif st["outcome"] is None:
            problems.append("Bericht (report) noch nicht abgegeben.")
    if problems:
        print("CHECK FAIL")
        for p in problems:
            print("  - " + p)
        return 1
    print("CHECK PASS: Agents beauftragt, alle Ergebnisse gelesen, Integration sauber, Bericht abgegeben.")
    return 0

def cmd_status(st, a, path):
    i = st["integration"]
    print(f"mode={st['mode']} domains={len(st['domains'])} dispatched={st['dispatch'] is not None} returned={len(st['returned'])} "
          f"integration={'-' if i is None else ('ok' if i['ok'] else 'offen')} outcome={st['outcome']}")
    return 0

def commands(sub):
    s = sub.add_parser("assess")
    s.add_argument("--tasks", type=num, required=True)
    for f in ("--independent", "--shared-state", "--exploratory", "--full-context"):
        s.add_argument(f, choices=["yes", "no"], required=True)
    d = sub.add_parser("domain")
    d.add_argument("name")
    for f in ("--scope", "--goal", "--constraints", "--output"):
        d.add_argument(f, nargs="+", required=True)
    sub.add_parser("dispatch").add_argument("--one-response", choices=["yes", "no"], required=True)
    r = sub.add_parser("returned")
    r.add_argument("name"); r.add_argument("--summary", nargs="+", required=True)
    i = sub.add_parser("integrate")
    i.add_argument("--conflicts", choices=["yes", "no"], required=True); i.add_argument("--exit", type=num, required=True)
    i.add_argument("--tests", type=num, required=True); i.add_argument("--failures", type=num, required=True)
    i.add_argument("--spot-check", choices=["yes", "no"], required=True)
    sub.add_parser("report").add_argument("--summary", nargs="+", required=True)
    sub.add_parser("abort").add_argument("--reason", nargs="+", required=True)
    for n in ("check", "status"):
        sub.add_parser(n)

HANDLERS = {"assess": cmd_assess, "domain": cmd_domain, "dispatch": cmd_dispatch, "returned": cmd_returned,
            "integrate": cmd_integrate, "report": cmd_report, "abort": cmd_abort, "check": cmd_check, "status": cmd_status}

def main(argv=None):
    return run_gate(argv, "dispatch_gate.py", DEFAULT_STATE, commands, HANDLERS, empty, valid, before=before)

if __name__ == "__main__":
    sys.exit(main())
