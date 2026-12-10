#!/usr/bin/env python3
"""Gate fuer god-review-receive: erzwingt Reihenfolge und Regeln beim Umgang mit Review-Rueckmeldung aus Angaben des Agents, fuehrt selbst nichts aus."""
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

import re, unicodedata

DEFAULT_STATE = ".review-state.json"
NOT_RUN = (126, 127)
SOURCES = ("partner", "external")
RESULTS = ("correct", "wrong", "unverifiable", "unused", "conflict")
KINDS = ("blocking", "simple", "complex")
STATES = ("new", "unclear", "understood", "implement", "pushback", "asked", "fixed", "pushed", "dropped")
TERMINAL = ("fixed", "pushed", "dropped")
MAX_ITEMS = 99
CORRECTION_MAX = 300
ALLOWED = {None: ("implement", "ask"), "correct": ("implement", "ask"), "wrong": ("pushback", "ask"),
           "unverifiable": ("ask",), "unused": ("ask",), "conflict": ("ask",)}
FORBIDDEN = [r"\byou'?re right\b", r"\byou are right\b", r"absolutely right", r"dankesch(oe|o\w?)n", r"great point", r"excellent feedback", r"let me implement that now",
             r"\bthanks?\b", r"\bthx\b", r"voellig recht", r"v.llig recht", r"absolut recht", r"guter punkt", r"toller punkt",
             r"super feedback", r"\bdanke\b", r"\bvielen dank\b"]
APOLOGY = [r"\bsorry\b", r"apolog", r"entschuldig", r"tut mir leid"]
RE_FORBIDDEN = re.compile("|".join(FORBIDDEN))
RE_APOLOGY = re.compile("|".join(APOLOGY))

def empty():
    return {"source": None, "items": [], "regression": None, "outcome": None, "events": []}

def valid_item(x):
    if not (isinstance(x, dict) and isint(x.get("id")) and x.get("state") in STATES):
        return False
    if not all(isinstance(x.get(k), str) for k in ("restated", "question", "text", "evidence")):
        return False
    if not (x.get("kind") in (None, *KINDS) and x.get("result") in (None, *RESULTS)):
        return False
    f = x.get("fix")
    ok = f is None or (isinstance(f, dict) and all(isint(f.get(k)) for k in ("exit", "tests", "failures")))
    return ok and all(isinstance(x.get(k), bool) for k in ("reversed", "replied", "five"))

def valid(st):
    if not isinstance(st, dict) or not set(empty()) <= set(st):
        return False
    r = st["regression"]
    ok = st["source"] in (None, *SOURCES) and st["outcome"] in (None, "reported", "aborted")
    ok = ok and isinstance(st["items"], list) and all(valid_item(x) for x in st["items"])
    ok = ok and [x["id"] for x in st["items"]] == list(range(1, len(st["items"]) + 1))
    ok = ok and (r is None or (isinstance(r, dict) and isinstance(r.get("ok"), bool) and all(isint(r.get(k)) for k in ("exit", "tests", "failures"))))
    return ok and consistent(st)

def consistent(st):
    if (st["source"] is None) != (not st["items"]):
        return False
    for x in st["items"]:
        s = x["state"]
        if s == "unclear" and not x["question"]:
            return False
        if s not in ("new", "unclear") and not x["restated"]:
            return False
        if s in ("implement", "fixed") and x["kind"] is None:
            return False
        if s == "fixed" and not (x["fix"] and x["fix"]["exit"] == 0 and x["fix"]["failures"] == 0 and x["fix"]["tests"] > 0):
            return False
        if s == "pushed" and not (x["replied"] and x["evidence"]):
            return False
        if s == "pushback" and not x["evidence"]:
            return False
        if st["source"] == "external" and s in ("implement", "pushback", "asked", "fixed", "pushed", "dropped") and not (x["result"] and x["five"]):
            return False
    r = st["regression"]
    if r is not None and r["ok"] != (r["exit"] == 0 and r["failures"] == 0 and r["tests"] > 0):
        return False
    if r is not None and (any(x["state"] in ("new", "unclear", "understood", "implement") for x in st["items"]) or not any(x["state"] == "fixed" for x in st["items"])):
        return False
    return st["outcome"] != "reported" or not blockers(st)

def before(st, a):
    if a.command in ("check", "status"):
        return None
    if st["outcome"] is not None:
        return "Ablauf abgeschlossen (" + st["outcome"] + "). Mit 'reset' neu beginnen."
    if a.command not in ("intake", "abort") and not st["items"]:
        return "Schritt 1 fehlt: erst 'intake' (die gesamte Rueckmeldung lesen)."
    return None

def squash(text):
    t = unicodedata.normalize("NFKD", text).replace(chr(0x2019), "'").replace(chr(0x2018), "'")
    t = "".join(c for c in t if unicodedata.category(c) not in ("Cf", "Mn"))
    return " ".join(t.lower().split())

def lint(text, apology=False):
    t = squash(text)
    m = RE_FORBIDDEN.search(t) or (RE_APOLOGY.search(t) if apology else None)
    return m.group(0) if m else None

def find(st, path, cmd, ident):
    for x in st["items"]:
        if x["id"] == ident:
            return x, None
    return None, reject(st, path, cmd, f"Punkt {ident} gibt es nicht (1 bis {len(st['items'])}).")

def undecided(st):
    return [x["id"] for x in st["items"] if x["state"] in ("new", "unclear", "understood")]

def cmd_intake(st, a, path):
    if st["items"]:
        return reject(st, path, "intake", "Rueckmeldung schon aufgenommen: neue nur nach 'reset'.")
    if a.items < 1 or a.items > MAX_ITEMS:
        return reject(st, path, "intake", f"Anzahl der Punkte muss zwischen 1 und {MAX_ITEMS} liegen.")
    st["source"] = a.source
    st["items"] = [{"id": i, "state": "new", "restated": "", "question": "", "text": "", "evidence": "", "kind": None, "result": None,
                    "fix": None, "reversed": False, "replied": False, "five": False} for i in range(1, a.items + 1)]
    log(st, "intake", True, f"{a.items} Punkte von {a.source}")
    save(path, st)
    print(f"{a.items} Punkt(e) aufgenommen ({a.source}). Jeden Punkt in eigenen Worten wiedergeben ('understand') oder als unklar melden ('unclear').")
    return 0

def cmd_understand(st, a, path):
    x, err = find(st, path, "understand", a.id)
    if err:
        return err
    if x["state"] not in ("new", "unclear"):
        return reject(st, path, "understand", f"Punkt {x['id']} ist schon '{x['state']}'.")
    restated = join(a.restated)
    if not restated:
        return reject(st, path, "understand", "Anforderung in eigenen Worten wiedergeben (--restated).")
    x["restated"], x["state"] = restated, "understood"
    log(st, "understand", True, f"{x['id']}: {restated}")
    save(path, st)
    print(f"Punkt {x['id']} verstanden." + (f" Noch unklar: {', '.join(map(str, [u['id'] for u in st['items'] if u['state'] == 'unclear']))}." if any(u["state"] == "unclear" for u in st["items"]) else ""))
    return 0

def cmd_unclear(st, a, path):
    x, err = find(st, path, "unclear", a.id)
    if err:
        return err
    if x["state"] not in ("new", "understood"):
        return reject(st, path, "unclear", f"Punkt {x['id']} ist schon '{x['state']}'.")
    question = join(a.question)
    if not question:
        return reject(st, path, "unclear", "Rueckfrage benennen (--question).")
    x["question"], x["state"] = question, "unclear"
    log(st, "unclear", True, f"{x['id']}: {question}")
    save(path, st)
    print(f"Punkt {x['id']} unklar: NICHTS umsetzen, erst nachfragen, denn Punkte haengen oft zusammen.")
    return 0

def cmd_verify(st, a, path):
    x, err = find(st, path, "verify", a.id)
    if err:
        return err
    if x["state"] != "understood":
        return reject(st, path, "verify", f"Punkt {x['id']} ist '{x['state']}': Pruefen nur nach 'understand' und vor 'decide'.")
    check = join(a.check)
    if not check:
        return reject(st, path, "verify", "Pruefung am Code benennen (--check), etwa Suche nach Verwendungen.")
    five = a.five == "yes"
    if st["source"] == "external" and not five:
        return reject(st, path, "verify", "Externe Rueckmeldung braucht alle fuenf Pruefungen (--five yes): richtig fuer DIESE Codebasis, bricht nichts, Grund der heutigen Umsetzung, alle Plattformen und Versionen, Kontext des Reviewers.")
    x["result"], x["five"], x["text"] = a.result, five, check
    log(st, "verify", True, f"{x['id']}: {a.result}: {check}")
    save(path, st)
    print(f"Punkt {x['id']} geprueft: {a.result}.")
    return 0

def cmd_decide(st, a, path):
    x, err = find(st, path, "decide", a.id)
    if err:
        return err
    if x["state"] != "understood":
        return reject(st, path, "decide", f"Punkt {x['id']} ist '{x['state']}': entscheiden nur nach 'understand'.")
    if st["source"] == "external" and x["result"] is None:
        return reject(st, path, "decide", "Externe Rueckmeldung: erst am Code pruefen ('verify').")
    if a.decision not in ALLOWED[x["result"]]:
        return reject(st, path, "decide", f"Pruefergebnis '{x['result'] or 'ohne Pruefung (verify fehlt)'}' erlaubt nur: {', '.join(ALLOWED[x['result']])}.")
    text = join(a.text)
    if not text:
        return reject(st, path, "decide", "Begruendung nennen (--text).")
    if a.decision == "implement":
        if any(u["state"] == "unclear" for u in st["items"]):
            return reject(st, path, "decide", "Unklare Punkte zuerst klaeren: nichts umsetzen, bevor alles verstanden ist.")
        if a.kind is None:
            return reject(st, path, "decide", "Art nennen (--kind blocking|simple|complex) fuer die Reihenfolge.")
        x["kind"] = a.kind
    if a.decision == "pushback":
        evidence = join(a.evidence or [])
        if not evidence:
            return reject(st, path, "decide", "Widerspruch braucht technische Begruendung mit Beleg (--evidence): Test, Code, Fundstelle.")
        x["evidence"] = evidence
    x["state"], x["text"] = {"implement": "implement", "pushback": "pushback", "ask": "asked"}[a.decision], text
    log(st, "decide", True, f"{x['id']}: {a.decision}: {text}")
    save(path, st)
    print(f"Punkt {x['id']}: {a.decision}." + (" Sir fragen, bevor gehandelt wird." if a.decision == "ask" else ""))
    return 0

def order_problem(st, kind):
    later = KINDS[KINDS.index(kind) + 1:]
    done = [u["id"] for u in st["items"] if u["state"] == "fixed" and u["kind"] in later]
    if done:
        return f"Reihenfolge: Punkt {', '.join(map(str, done))} ist schon behoben, die Art '{kind}' kaeme zu spaet (blocking, simple, complex)."
    return None

def cmd_answer(st, a, path):
    x, err = find(st, path, "answer", a.id)
    if err:
        return err
    if x["state"] != "asked":
        return reject(st, path, "answer", f"Punkt {x['id']} ist '{x['state']}': Antwort nur auf eine gestellte Frage.")
    text = join(a.text)
    if not text:
        return reject(st, path, "answer", "Antwort von Sir im Wortlaut nennen (--text).")
    if a.then == "implement":
        if any(u["state"] == "unclear" for u in st["items"]):
            return reject(st, path, "answer", "Unklare Punkte zuerst klaeren.")
        if a.kind is None:
            return reject(st, path, "answer", "Art nennen (--kind blocking|simple|complex).")
        late = order_problem(st, a.kind)
        if late:
            return reject(st, path, "answer", late)
        x["kind"], x["state"], st["regression"] = a.kind, "implement", None
    else:
        x["state"] = "dropped"
    log(st, "answer", True, f"{x['id']}: {a.then}: {text}")
    save(path, st)
    print(f"Punkt {x['id']}: {a.then}.")
    return 0

def cmd_reverse(st, a, path):
    x, err = find(st, path, "reverse", a.id)
    if err:
        return err
    if x["state"] not in ("pushback", "pushed"):
        return reject(st, path, "reverse", f"Punkt {x['id']} ist '{x['state']}': Korrektur nur nach einem Widerspruch.")
    if any(u["state"] == "unclear" for u in st["items"]):
        return reject(st, path, "reverse", "Unklare Punkte zuerst klaeren.")
    text = join(a.text)
    if not text:
        return reject(st, path, "reverse", "Faktische Korrektur nennen (--text): was geprueft wurde und was gilt.")
    bad = lint(" ".join(a.text), apology=True)
    if bad or len(text) > CORRECTION_MAX:
        return reject(st, path, "reverse", "Korrektur sachlich und knapp: " + (f"verbotene Wendung '{bad}'." if bad else f"hoechstens {CORRECTION_MAX} Zeichen."))
    late = order_problem(st, a.kind)
    if late:
        return reject(st, path, "reverse", late)
    x["state"], x["kind"], x["reversed"], x["replied"], x["text"] = "implement", a.kind, True, False, text
    st["regression"] = None
    log(st, "reverse", True, f"{x['id']}: {text}")
    save(path, st)
    print(f"Punkt {x['id']}: Widerspruch zurueckgenommen, wird umgesetzt ({a.kind}).")
    return 0

def cmd_reply(st, a, path):
    x, err = find(st, path, "reply", a.id)
    if err:
        return err
    text = join(a.text)
    if not text:
        return reject(st, path, "reply", "Antworttext nennen (--text).")
    bad = lint(" ".join(a.text), apology=(a.kind == "correction"))
    if bad:
        return reject(st, path, "reply", f"Verbotene Wendung '{bad}': Anforderung nennen, Fix zeigen, sachlich widersprechen, keine Dankes- oder Zustimmungsfloskeln.")
    if a.inline == "yes" and a.target == "top-level":
        return reject(st, path, "reply", "Inline-Kommentare werden im Kommentar-Thread beantwortet, nicht als allgemeiner PR-Kommentar.")
    if a.kind == "fix" and x["state"] != "fixed":
        return reject(st, path, "reply", f"Punkt {x['id']} ist nicht behoben ('{x['state']}').")
    if a.kind == "pushback" and x["state"] != "pushback":
        return reject(st, path, "reply", f"Punkt {x['id']} ist kein Widerspruch ('{x['state']}').")
    if a.kind == "correction":
        if not x["reversed"]:
            return reject(st, path, "reply", f"Punkt {x['id']} wurde nicht zurueckgenommen ('reverse').")
        if len(text) > CORRECTION_MAX:
            return reject(st, path, "reply", f"Korrektur hoechstens {CORRECTION_MAX} Zeichen: kein langes Erklaeren.")
    if a.kind == "clarify" and x["state"] not in ("unclear", "asked"):
        return reject(st, path, "reply", f"Punkt {x['id']} hat keine offene Frage ('{x['state']}').")
    if a.kind == "pushback":
        x["state"] = "pushed"
    x["replied"] = True
    log(st, "reply", True, f"{x['id']} {a.kind} ({a.target}): {text}")
    save(path, st)
    print(f"Antwort zu Punkt {x['id']} aufgezeichnet ({a.kind}).")
    return 0

def tests_problem(a):
    if a.exit < 0 or a.exit in NOT_RUN:
        return f"Testbefehl nicht ausgefuehrt (Exit {a.exit}): kein Beleg."
    if a.tests < 0 or a.failures < 0:
        return "Zaehlungen duerfen nicht negativ sein."
    if a.tests == 0 and a.exit == 0:
        return "Keine Tests gelaufen: kein Beleg."
    return None

def cmd_fixed(st, a, path):
    x, err = find(st, path, "fixed", a.id)
    if err:
        return err
    if x["state"] != "implement":
        return reject(st, path, "fixed", f"Punkt {x['id']} ist '{x['state']}': nur beschlossene Umsetzungen koennen behoben werden.")
    if undecided(st):
        return reject(st, path, "fixed", "Erst alle Punkte klaeren und entscheiden (offen: " + ", ".join(map(str, undecided(st))) + "): Teilumsetzung fuehrt zu falscher Umsetzung.")
    for k in KINDS:
        if k == x["kind"]:
            break
        open_ids = [u["id"] for u in st["items"] if u["state"] == "implement" and u["kind"] == k]
        if open_ids:
            return reject(st, path, "fixed", f"Reihenfolge: erst '{k}' (offen: {', '.join(map(str, open_ids))}), dann '{x['kind']}'.")
    problem = tests_problem(a)
    if problem:
        return reject(st, path, "fixed", problem + " Jede Behebung einzeln testen.")
    ok = a.exit == 0 and a.failures == 0
    log(st, "fixed", ok, f"{x['id']}: Exit {a.exit}, {a.tests} Tests, {a.failures} Fehlschlaege")
    x["fix"] = {"exit": a.exit, "tests": a.tests, "failures": a.failures}
    if ok:
        x["state"] = "fixed"
    save(path, st)
    if ok:
        print(f"Punkt {x['id']} behoben und getestet ({a.tests} Tests).")
        return 0
    print(f"Punkt {x['id']} bleibt offen: Test rot (Exit {a.exit}, {a.failures} Fehlschlaege). Beheben, dann 'fixed' erneut.")
    return 1

def cmd_regression(st, a, path):
    if undecided(st):
        return reject(st, path, "regression", "Offene Punkte: erst alles klaeren und entscheiden.")
    pending = [x["id"] for x in st["items"] if x["state"] == "implement"]
    if pending:
        return reject(st, path, "regression", "Noch nicht behoben: " + ", ".join(map(str, pending)) + ". Regressionslauf erst nach allen Behebungen.")
    if not any(x["state"] == "fixed" for x in st["items"]):
        return reject(st, path, "regression", "Nichts behoben: kein Regressionslauf noetig.")
    problem = tests_problem(a)
    if problem:
        return reject(st, path, "regression", problem)
    ok = a.exit == 0 and a.failures == 0
    st["regression"] = {"ok": ok, "exit": a.exit, "tests": a.tests, "failures": a.failures}
    log(st, "regression", ok, f"Exit {a.exit}, {a.tests} Tests, {a.failures} Fehlschlaege")
    save(path, st)
    if ok:
        print(f"Keine Regression ({a.tests} Tests, 0 Fehlschlaege).")
        return 0
    print(f"Regression: Suite rot (Exit {a.exit}, {a.failures} Fehlschlaege). Ursache klaeren, dann 'regression' erneut.")
    return 1

def blockers(st):
    problems = []
    if not st["items"]:
        return ["Rueckmeldung nicht aufgenommen (intake)."]
    for x in st["items"]:
        if x["state"] in ("new", "unclear", "understood"):
            problems.append(f"Punkt {x['id']} nicht entschieden ('{x['state']}').")
        elif x["state"] == "asked":
            problems.append(f"Punkt {x['id']}: Antwort von Sir fehlt.")
        elif x["state"] == "implement":
            problems.append(f"Punkt {x['id']} nicht behoben.")
        elif x["state"] == "pushback":
            problems.append(f"Punkt {x['id']}: Widerspruch nicht beantwortet (reply).")
    if not problems and any(x["state"] == "fixed" for x in st["items"]):
        r = st["regression"]
        if r is None:
            problems.append("Regressionslauf fehlt.")
        elif not r["ok"]:
            problems.append("Regressionslauf rot.")
    return problems

def cmd_report(st, a, path):
    problems = blockers(st)
    if problems:
        return reject(st, path, "report", "Bericht gesperrt: " + " ".join(problems))
    st["outcome"] = "reported"
    counts = {s: sum(1 for x in st["items"] if x["state"] == s) for s in TERMINAL}
    log(st, "report", True, f"{counts['fixed']} behoben, {counts['pushed']} widersprochen, {counts['dropped']} verworfen")
    save(path, st)
    print(f"{len(st['items'])} Punkt(e): {counts['fixed']} behoben, {counts['pushed']} mit Gegenargument beantwortet, {counts['dropped']} nach Entscheidung von Sir verworfen.")
    return 0

def cmd_abort(st, a, path):
    reason = join(a.reason)
    if not reason:
        return reject(st, path, "abort", "Grund benennen (--reason).")
    st["outcome"] = "aborted"
    log(st, "abort", True, reason)
    save(path, st)
    print("Abgebrochen: " + reason)
    return 0

def cmd_check(st, a, path):
    problems = blockers(st)
    if st["outcome"] == "aborted":
        problems.append("Ablauf abgebrochen.")
    elif not problems and st["outcome"] is None:
        problems.append("Bericht (report) noch nicht abgegeben.")
    if problems:
        print("CHECK FAIL")
        for p in problems:
            print("  - " + p)
        return 1
    print("CHECK PASS: alle Punkte entschieden und erledigt, Regressionslauf sauber, Bericht abgegeben.")
    return 0

def cmd_status(st, a, path):
    r = st["regression"]
    states = " ".join(f"{x['id']}:{x['state']}" for x in st["items"]) or "-"
    print(f"source={st['source']} items={states} regression={'-' if r is None else ('ok' if r['ok'] else 'rot')} outcome={st['outcome']}")
    return 0

def commands(sub):
    i = sub.add_parser("intake")
    i.add_argument("--items", type=num, required=True); i.add_argument("--source", choices=SOURCES, required=True)
    u = sub.add_parser("understand"); u.add_argument("id", type=num); u.add_argument("--restated", nargs="+", required=True)
    n = sub.add_parser("unclear"); n.add_argument("id", type=num); n.add_argument("--question", nargs="+", required=True)
    v = sub.add_parser("verify"); v.add_argument("id", type=num); v.add_argument("--result", choices=RESULTS, required=True)
    v.add_argument("--check", nargs="+", required=True); v.add_argument("--five", choices=["yes", "no"], default="no")
    d = sub.add_parser("decide"); d.add_argument("id", type=num); d.add_argument("decision", choices=["implement", "pushback", "ask"])
    d.add_argument("--text", nargs="+", required=True); d.add_argument("--kind", choices=KINDS); d.add_argument("--evidence", nargs="+")
    an = sub.add_parser("answer"); an.add_argument("id", type=num); an.add_argument("--then", choices=["implement", "drop"], required=True)
    an.add_argument("--text", nargs="+", required=True); an.add_argument("--kind", choices=KINDS)
    rv = sub.add_parser("reverse"); rv.add_argument("id", type=num); rv.add_argument("--kind", choices=KINDS, required=True); rv.add_argument("--text", nargs="+", required=True)
    rp = sub.add_parser("reply"); rp.add_argument("id", type=num); rp.add_argument("--kind", choices=["fix", "pushback", "clarify", "correction"], required=True)
    rp.add_argument("--target", choices=["thread", "top-level", "chat"], required=True); rp.add_argument("--inline", choices=["yes", "no"], required=True)
    rp.add_argument("--text", nargs="+", required=True)
    for name in ("fixed", "regression"):
        f = sub.add_parser(name)
        if name == "fixed":
            f.add_argument("id", type=num)
        f.add_argument("--exit", type=num, required=True); f.add_argument("--tests", type=num, required=True); f.add_argument("--failures", type=num, required=True)
    sub.add_parser("report")
    sub.add_parser("abort").add_argument("--reason", nargs="+", required=True)
    for k in ("check", "status"):
        sub.add_parser(k)

HANDLERS = {"intake": cmd_intake, "understand": cmd_understand, "unclear": cmd_unclear, "verify": cmd_verify, "decide": cmd_decide,
            "answer": cmd_answer, "reverse": cmd_reverse, "reply": cmd_reply, "fixed": cmd_fixed, "regression": cmd_regression,
            "report": cmd_report, "abort": cmd_abort, "check": cmd_check, "status": cmd_status}

def main(argv=None):
    return run_gate(argv, "review_gate.py", DEFAULT_STATE, commands, HANDLERS, empty, valid, before=before)

if __name__ == "__main__":
    sys.exit(main())
