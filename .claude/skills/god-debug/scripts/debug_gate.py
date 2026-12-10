#!/usr/bin/env python3
"""Debug-Protokoll als Zustandsautomat. Erzwingt: Beweise vor Hypothese, eine Hypothese zugleich,
bestaetigte Ursache und scheiternder Test vor dem Fix, Stopp nach 3 gescheiterten Fixes.
Protokolliert Angaben des Agenten. Kein Netz, fuehrt nichts aus.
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


DEFAULT_STATE = ".debug-state.json"
MAX_FIX_FAILURES = 3
NOT_RUN = (126, 127)
READONLY = ("check", "status")

def empty():
    return {"evidence": 0, "evidence_since_fix": 0, "reanalyze": False, "hyp": None, "repro": False,
            "fix_failures": 0, "arch_block": False, "fixed": False, "verified": False,
            "no_cause": None, "events": []}

def valid(st):
    if not isinstance(st, dict) or not set(empty()) <= set(st):
        return False
    ok = (isint(st["evidence"]) and isint(st["evidence_since_fix"]) and isint(st["fix_failures"])
          and st["evidence"] >= 0 and st["evidence_since_fix"] >= 0 and st["fix_failures"] >= 0
          and all(isinstance(st[k], bool) for k in ("reanalyze", "repro", "arch_block", "fixed", "verified")))
    h = st["hyp"]
    ok = ok and (h is None or (isinstance(h, dict) and h.get("status") in ("open", "confirmed", "refuted")
                               and all(isinstance(h.get(k), str) for k in ("text", "because"))))
    cause = st["no_cause"]
    return ok and (cause is None or (isinstance(cause, dict) and all(isinstance(cause.get(k), str) for k in ("summary", "handling", "monitoring"))))

def refuse(st, path, cmd, msg, text=""):
    """Wie kit.reject, aber das Ereignisprotokoll traegt die Eingabe des Agenten statt der Meldung."""
    log(st, cmd, False, text or msg)
    save(path, st)
    print("REGELVERSTOSS: " + msg)
    return 1

def before(st, a):
    if done(st) and a.command not in READONLY:
        return "Sitzung abgeschlossen. Mit 'reset' neuen Fehler beginnen."
    return None

def reset_guard(cur):
    if cur["arch_block"]:
        return "Architekturgespraech offen: erst mit Sir besprechen und 'discussed' aufzeichnen. Nur bewusst mit --force verwerfen."
    return None

def done(st):
    return st["verified"] or st["no_cause"] is not None

def join(parts):
    return clean(" ".join(parts))

def after_failed_fix(st):
    st["fix_failures"] += 1
    st["hyp"], st["repro"], st["fixed"] = None, False, False
    st["reanalyze"], st["evidence_since_fix"] = True, 0
    if st["fix_failures"] >= MAX_FIX_FAILURES:
        st["arch_block"] = True

def cmd_evidence(st, a, path):
    text = join(a.text)
    if not text:
        return refuse(st, path, "evidence", "Leerer Beweis. Beobachtung benennen (Fehlermeldung, Schritte, Aenderung, Messwert).")
    st["evidence"] += 1
    if st["reanalyze"]:
        st["evidence_since_fix"] += 1
    log(st, "evidence", True, text)
    save(path, st)
    print(f"Beweis {st['evidence']} aufgezeichnet.")
    return 0

def cmd_hypothesis(st, a, path):
    text, because = join(a.text), join(a.because)
    if st["evidence"] < 1:
        return refuse(st, path, "hypothesis", "Phase 1 zuerst: Beweise sammeln (evidence), bevor eine Hypothese gilt.", text)
    if st["hyp"] and st["hyp"]["status"] == "open":
        return refuse(st, path, "hypothesis", "Nur eine Hypothese gleichzeitig: erst das Ergebnis mit 'test' aufzeichnen.", text)
    if st["hyp"] and st["hyp"]["status"] == "confirmed":
        return refuse(st, path, "hypothesis", "Ursache ist bestaetigt: weiter mit repro und fix.", text)
    if st["reanalyze"] and st["evidence_since_fix"] < 1:
        return refuse(st, path, "hypothesis", "Nach gescheitertem Fix zurueck zu Phase 1: erst neue Beweise sammeln.", text)
    if not text or not because:
        return refuse(st, path, "hypothesis", "Hypothese und Begruendung (--because) muessen konkret sein, nicht leer.", text)
    st["hyp"] = {"text": text, "because": because, "status": "open"}
    st["reanalyze"], st["evidence_since_fix"] = False, 0
    log(st, "hypothesis", True, f"{text} | weil {because}")
    save(path, st)
    print("Hypothese offen. Kleinste Aenderung testen, eine Variable, dann 'test' aufzeichnen.")
    return 0

def cmd_test(st, a, path):
    if not st["hyp"] or st["hyp"]["status"] != "open":
        return refuse(st, path, "test", "Keine offene Hypothese zum Testen.")
    st["hyp"]["status"] = "confirmed" if a.result == "confirmed" else "refuted"
    log(st, "test", True, a.result)
    save(path, st)
    print("Ursache bestaetigt. Jetzt scheiternden Test schreiben (repro)." if a.result == "confirmed"
          else "Widerlegt. Neue Hypothese bilden, keine weiteren Fixes obendrauf.")
    return 0

def cmd_repro(st, a, path):
    if not st["hyp"] or st["hyp"]["status"] != "confirmed":
        return refuse(st, path, "repro", "Erst Ursache bestaetigen (hypothesis, test confirmed).")
    if a.code == 0 or a.code < 0 or a.code in NOT_RUN:
        return refuse(st, path, "repro", "Reproduktionstest muss scheitern (Exit ungleich 0, nicht 126/127/negativ). Test korrigieren.")
    st["repro"] = True
    log(st, "repro", True, f"exit={a.code}")
    save(path, st)
    print("Scheiternder Test aufgezeichnet. Genau eine Aenderung an der Ursache, dann 'fix'.")
    return 0

def cmd_fix(st, a, path):
    text = join(a.text)
    if st["arch_block"]:
        return refuse(st, path, "fix", "Architektur zuerst: 3 Fixes gescheitert. Mit Sir besprechen, dann 'discussed'.", text)
    if not st["hyp"] or st["hyp"]["status"] != "confirmed":
        return refuse(st, path, "fix", "Keine bestaetigte Ursache: Fix gesperrt.", text)
    if not st["repro"]:
        return refuse(st, path, "fix", "Erst scheiternden Test aufzeichnen (repro), dann fixen.", text)
    if a.result == "worked":
        st["fixed"] = True
        log(st, "fix", True, "worked: " + text)
        save(path, st)
        print("Fix wirkt laut Angabe. Jetzt mit der Projekt-Suite 'verify' aufzeichnen.")
        return 0
    after_failed_fix(st)
    log(st, "fix", True, "failed: " + text)
    save(path, st)
    if st["arch_block"]:
        print(f"STOPP: {st['fix_failures']} Fixes gescheitert. Architektur hinterfragen, mit Sir besprechen, "
              "kein vierter Fix ohne Gespraech ('discussed').")
    else:
        print(f"Fix {st['fix_failures']} gescheitert. Zurueck zu Phase 1: neue Beweise, neue Hypothese.")
    return 0

def cmd_verify(st, a, path):
    if not st["fixed"]:
        return refuse(st, path, "verify", "Kein wirkender Fix aufgezeichnet.")
    if a.code != 0:
        after_failed_fix(st)
        msg = "Verifikation gescheitert: zaehlt als gescheiterter Fix. Zurueck zu Phase 1."
        if st["arch_block"]:
            msg = (f"STOPP: {st['fix_failures']} Fixes gescheitert (Verifikation zaehlt als Fix). "
                   "Architektur hinterfragen, mit Sir besprechen, dann 'discussed'.")
        return refuse(st, path, "verify", msg)
    st["verified"] = True
    log(st, "verify", True, f"exit={a.code}")
    save(path, st)
    print("Verifiziert. Abschluss mit 'check', dann god-verify.")
    return 0

def cmd_discussed(st, a, path):
    text = join(a.text)
    if not st["arch_block"]:
        return refuse(st, path, "discussed", "Kein offenes Architekturgespraech.")
    if not text:
        return refuse(st, path, "discussed", "Ergebnis des Gespraechs mit Sir benennen.")
    st["arch_block"], st["fix_failures"] = False, 0
    log(st, "discussed", True, text)
    save(path, st)
    print("Architekturgespraech aufgezeichnet. Zaehler zurueckgesetzt.")
    return 0

def cmd_no_cause(st, a, path):
    summary, handling, monitoring = join(a.summary), join(a.handling), join(a.monitoring)
    if st["arch_block"]:
        return refuse(st, path, "no-cause", "Architektur zuerst: 3 Fixes gescheitert. Mit Sir besprechen, dann 'discussed'.")
    if st["fixed"]:
        return refuse(st, path, "no-cause", "Ein wirkender Fix ist noch nicht verifiziert: erst 'verify' aufzeichnen.")
    if st["evidence"] < 1:
        return refuse(st, path, "no-cause", "Ohne dokumentierte Untersuchung (evidence) kein Befund 'keine Ursache'.")
    if not (summary and handling and monitoring):
        return refuse(st, path, "no-cause", "Zusammenfassung, Behandlung und Ueberwachung muessen benannt sein.")
    st["no_cause"] = {"summary": summary, "handling": handling, "monitoring": monitoring}
    log(st, "no-cause", True, summary)
    save(path, st)
    print("Befund 'keine Ursache' aufgezeichnet. Behandlung und Ueberwachung umsetzen.")
    return 0

def cmd_check(st, a, path):
    if st["verified"]:
        print(f"CHECK PASS: Ursache bestaetigt, Test vor Fix, verifiziert ({st['evidence']} Beweise).")
        return 0
    if st["no_cause"] is not None:
        print("CHECK PASS (mit WARNUNG): Befund 'keine Ursache'. 95 % solcher Faelle sind unvollstaendige Untersuchung, "
              "Untersuchung nochmals gegenpruefen.")
        return 0
    problems = []
    if not st["events"]:
        problems.append("Keine Untersuchung aufgezeichnet.")
    if st["arch_block"]:
        problems.append("Architekturgespraech mit Sir ausstehend (3 gescheiterte Fixes).")
    if not st["hyp"] or st["hyp"]["status"] != "confirmed":
        problems.append("Keine bestaetigte Ursache.")
    if not st["repro"]:
        problems.append("Kein scheiternder Test vor dem Fix.")
    if st["fixed"] and not st["verified"]:
        problems.append("Fix nicht verifiziert (verify mit der Projekt-Suite).")
    if st["fix_failures"]:
        problems.append(f"Gescheiterte Fixes bisher: {st['fix_failures']}.")
    print("CHECK FAIL")
    for p in problems:
        print("  - " + p)
    return 1

def cmd_status(st, a, path):
    h = st["hyp"]["status"] if st["hyp"] else "-"
    print(f"evidence={st['evidence']} hypothesis={h} repro={st['repro']} fix_failures={st['fix_failures']} "
          f"arch_block={st['arch_block']} fixed={st['fixed']} verified={st['verified']}")
    return 0

def commands(sub):
    sub.add_parser("evidence").add_argument("text", nargs="+")
    h = sub.add_parser("hypothesis"); h.add_argument("text", nargs="+"); h.add_argument("--because", nargs="+", required=True)
    sub.add_parser("test").add_argument("result", choices=["confirmed", "refuted"])
    sub.add_parser("repro").add_argument("code", type=num)
    f = sub.add_parser("fix"); f.add_argument("result", choices=["worked", "failed"]); f.add_argument("text", nargs="*")
    sub.add_parser("verify").add_argument("code", type=num)
    sub.add_parser("discussed").add_argument("text", nargs="+")
    n = sub.add_parser("no-cause"); n.add_argument("summary", nargs="+")
    n.add_argument("--handling", nargs="+", required=True); n.add_argument("--monitoring", nargs="+", required=True)
    for name in ("check", "status"):
        sub.add_parser(name)

HANDLERS = {"evidence": cmd_evidence, "hypothesis": cmd_hypothesis, "test": cmd_test, "repro": cmd_repro,
            "fix": cmd_fix, "verify": cmd_verify, "discussed": cmd_discussed, "no-cause": cmd_no_cause,
            "check": cmd_check, "status": cmd_status}

def main(argv=None):
    return run_gate(argv, "debug_gate.py", DEFAULT_STATE, commands, HANDLERS, empty, valid, before=before, reset_guard=reset_guard)

if __name__ == "__main__":
    sys.exit(main())
