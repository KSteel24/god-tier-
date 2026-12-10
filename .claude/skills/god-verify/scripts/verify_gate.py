#!/usr/bin/env python3
"""Verifikations-Gate. Evidenz gilt nur frisch: sie ist an einen Hash des Arbeitsbaums gebunden und verfaellt
bei jeder Aenderung. Prueft Aussagen gegen vorhandene Evidenz, Rot-Gruen-Zyklen, Agent-Diffs und Formulierungen.
Protokolliert Exit-Codes und Zaehlungen des Agenten. Kein Netz, fuehrt nichts aus."""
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

import fnmatch, hashlib, stat

DEFAULT_STATE = ".verify-state.json"
MAX_FILES = 20000
IGNORE_DIRS = {".git", "node_modules", "__pycache__", ".venv", "venv", ".mypy_cache", ".pytest_cache"}
STATE_NAMES = (".verify-state.json", ".tdd-state.json", ".debug-state.json")
BEAT_EVERY = 500
EVIDENCE_KINDS = ("tests", "lint", "build", "bugfix")
PLAN_KINDS = ("tests", "lint", "build", "bugfix", "redgreen", "requirements", "agent")
CLAIMS = {"tests-pass": "tests", "lint-clean": "lint", "build-ok": "build", "bug-fixed": "bugfix",
          "regression-ok": "redgreen", "requirements-met": "requirements", "agent-done": "agent"}
HEDGES = re.compile(
    r"(?<!\w)(should|probably|seems?|looks? (?:correct|good|right|fine|great)|i(?:['\u2019]m| am) confident|"
    r"sollte|sollten|müsste|müssten|dürfte|wahrscheinlich|vermutlich|anscheinend|scheint|scheinen|"
    r"sieht (?:gut|korrekt|richtig|super|toll) aus|ich bin sicher)(?!\w)", re.I)
CHEERS = re.compile(r"(?<!\w)(great|perfect|done|awesome|nice|super|perfekt|fertig|toll|klasse|prima)(?:\s+job)?\s*!", re.I)


def empty():
    return {"plan": [], "pending": None, "evidence": [], "reqs": [], "redgreen": None, "delegate": None, "claims": [], "events": []}

def valid(st):
    if not isinstance(st, dict) or not set(empty()) <= set(st):
        return False
    ok = isinstance(st.get("plan"), list) and all(isinstance(k, str) for k in st["plan"])
    ok = ok and isinstance(st.get("claims"), list) and isinstance(st.get("events"), list)
    ev, rq = st.get("evidence"), st.get("reqs")
    ok = ok and isinstance(ev, list) and all(isinstance(e, dict) and isinstance(e.get("kind"), str)
                                             and isinstance(e.get("ok"), bool) and isinstance(e.get("hash"), str) for e in ev)
    ok = ok and isinstance(rq, list) and all(isinstance(r, dict) and isinstance(r.get("done"), bool)
                                             and isinstance(r.get("hash"), str) and isinstance(r.get("text"), str) for r in rq)
    rg, dl = st.get("redgreen"), st.get("delegate")
    ok = ok and (rg is None or (isinstance(rg, dict) and isint(rg.get("step")) and isinstance(rg.get("h1"), str)
                                and isinstance(rg.get("files"), dict)
                                and all(isinstance(k, str) and isinstance(v, str) for k, v in rg["files"].items())))
    pd = st.get("pending")
    ok = ok and (pd is None or (isinstance(pd, dict) and isinstance(pd.get("hash"), str)))
    return ok and (dl is None or (isinstance(dl, dict) and isinstance(dl.get("hash"), str)))


class Tree:
    """Hash des Arbeitsbaums (Pfade und Inhalte). Ignoriert Zustandsdateien, .git und Cache-Ordner.
    Liest nur regulaere Dateien, Symlinks zaehlen mit ihrem Linkziel-Text, Sonderdateien (FIFO, Socket) ohne Lesen."""
    def __init__(self, root, ignore, state_path, beat=None):
        self.root, self.ignore, self.state = Path(root), list(ignore or []), os.path.abspath(state_path)
        self.beat, self.count, self._h, self._files = beat, 0, None, None
    def _skip(self, rel, name):
        return any(fnmatch.fnmatch(rel, p) or fnmatch.fnmatch(name, p) for p in self.ignore)
    def _is_state(self, name, full):
        ab = os.path.abspath(full)
        if ab in (self.state, self.state + ".lock") or (ab.startswith(self.state + ".") and ab.endswith(".tmp")):
            return True
        return any(name == n or name == n + ".lock" or (name.startswith(n + ".") and name.endswith(".tmp"))
                   for n in STATE_NAMES)
    def _walk(self):
        if self._files is not None:
            return
        if not self.root.is_dir():
            raise StateError(f"Wurzel nicht gefunden: {self.root}")
        files, count = {}, 0
        for dirpath, dirnames, filenames in os.walk(self.root, followlinks=False):
            entries, keep = [], []
            for d in sorted(dirnames):
                full = os.path.join(dirpath, d)
                rel = os.path.relpath(full, self.root).replace(os.sep, "/")
                if d in IGNORE_DIRS or self._skip(rel, d):
                    continue
                if os.path.islink(full):
                    entries.append((d, full))
                else:
                    keep.append(d)
            dirnames[:] = keep
            entries += [(f, os.path.join(dirpath, f)) for f in sorted(filenames)]
            for name, full in sorted(entries):
                rel = os.path.relpath(full, self.root).replace(os.sep, "/")
                if self._is_state(name, full) or self._skip(rel, name):
                    continue
                count += 1
                if count > MAX_FILES:
                    raise StateError(f"Wurzel enthaelt mehr als {MAX_FILES} Dateien: --root enger waehlen oder --ignore nutzen.")
                if self.beat and count % BEAT_EVERY == 0:
                    self.beat()
                try:
                    mode = os.lstat(full).st_mode
                except OSError:
                    files[rel] = "E\0"
                    continue
                if stat.S_ISLNK(mode):
                    files[rel] = "L\0" + hashlib.sha256(os.readlink(full).encode("utf-8", "replace")).hexdigest()
                elif stat.S_ISREG(mode):
                    d2, kind = hashlib.sha256(), "F"
                    try:
                        with open(full, "rb") as fh:
                            for chunk in iter(lambda: fh.read(1 << 20), b""):
                                d2.update(chunk)
                    except OSError:
                        kind = "E"
                    files[rel] = kind + "\0" + d2.hexdigest()
                else:
                    files[rel] = "S\0"
        h = hashlib.sha256()
        for rel in sorted(files):
            h.update(f"{rel}\0{files[rel]}\n".encode("utf-8", "replace"))
        self._files, self._h, self.count = files, h.hexdigest(), count
    def hash(self):
        self._walk()
        return self._h
    def files(self):
        self._walk()
        return dict(self._files)

def wording_hits(text):
    return [m.group(0) for m in list(HEDGES.finditer(text)) + list(CHEERS.finditer(text))]

def kind_status(st, kind, cur):
    if kind == "requirements":
        reqs = st["reqs"]
        if not reqs:
            return False, "Keine Anforderungen erfasst (req add).", None
        open_ = [i + 1 for i, r in enumerate(reqs) if not r["done"]]
        if open_:
            return False, f"Anforderungen offen: {open_}.", None
        if any(r["hash"] != cur for r in reqs):
            return False, "veraltet: Arbeitsbaum seit der Pruefung der Anforderungen geaendert.", None
        return True, "", {"cmd": f"{len(reqs)} Anforderungen einzeln belegt", "exit": 0, "failures": None}
    evs = [e for e in st["evidence"] if e["kind"] == kind]
    if not evs:
        return False, f"Keine Evidenz fuer '{kind}'.", None
    e = evs[-1]
    if not e["ok"]:
        return False, f"Letzte Evidenz fuer '{kind}' belegt Fehlschlag.", e
    if e["hash"] != cur:
        return False, f"veraltet: Arbeitsbaum seit der Evidenz fuer '{kind}' geaendert.", e
    return True, "", e

def scope(tree, a):
    return f"  Umfang: {tree.count} Dateien gehasht, root={a.root}, ignore={','.join(a.ignore) or '-'} (nicht erfasst: Rechte, Zeitstempel, leere Ordner, Ignorier-Ordner)"

def cite(kind, e):
    f = "" if e.get("failures") is None else f", Fehlschlaege {e['failures']}"
    return f"{kind}: {e.get('cmd', '')} (Exit {e.get('exit', 0)}{f})"

def cmd_begin(st, a, path, tree):
    st["pending"] = {"hash": tree.hash()}
    log(st, "begin", True, f"{tree.count} Dateien")
    save(path, st)
    print(f"Messpunkt gesetzt ({tree.count} Dateien). Jetzt den Pruefbefehl ausfuehren, danach 'evidence'. Nach jeder Aenderung neu 'begin'.")
    return 0

def cmd_evidence(st, a, path, tree):
    cmd = join(a.cmd)
    if not cmd:
        return reject(st, path, "evidence", "Befehl (--cmd) benennen.")
    if a.exit < 0 or a.exit in (126, 127):
        return reject(st, path, "evidence", f"Befehl nicht ausgefuehrt (Exit {a.exit}): kein Beleg.")
    if a.kind in ("tests", "lint") and a.failures is None:
        return reject(st, path, "evidence", "--failures N nennen: Ausgabe lesen, Fehlschlaege zaehlen.")
    if a.failures is not None and a.failures < 0:
        return reject(st, path, "evidence", "--failures darf nicht negativ sein.")
    if not st["pending"]:
        return reject(st, path, "evidence", "Messpunkt fehlt: erst 'begin', dann den Befehl ausfuehren, dann 'evidence'.")
    cur = tree.hash()
    if cur != st["pending"]["hash"]:
        return reject(st, path, "evidence", "Arbeitsbaum hat sich seit 'begin' geaendert: der Befehl lief nicht auf dem aktuellen Stand. "
                      "Erneut 'begin', Befehl ausfuehren, 'evidence'.")
    ok = a.exit == 0 and a.failures in (None, 0)
    st["evidence"].append({"kind": a.kind, "cmd": cmd, "exit": a.exit, "failures": a.failures, "ok": ok,
                           "hash": cur, "summary": join(a.summary or [])})
    log(st, "evidence", ok, f"{a.kind}: {cmd}")
    save(path, st)
    if not ok:
        print("FEHLSCHLAG: Die Evidenz belegt einen Fehlschlag. Tatsaechlichen Status mit Beleg berichten, keine Erfolgsaussage.")
        return 1
    print(f"Evidenz '{a.kind}' aufgezeichnet (frisch fuer den aktuellen Arbeitsbaum).")
    return 0

def cmd_claim(st, a, path, tree):
    text = join(a.text)
    hits = wording_hits(text)
    if hits:
        return reject(st, path, "claim", "Formulierung impliziert Erfolg ohne Beleg: " + ", ".join(sorted(set(h.lower() for h in hits))))
    kinds = [CLAIMS[a.kind]] if a.kind != "ready" else list(st["plan"])
    if a.kind == "ready" and not kinds:
        return reject(st, path, "claim", "Plan fehlt: erst 'plan' mit den noetigen Pruefarten aufzeichnen.")
    cur, problems, cites = tree.hash(), [], []
    for k in kinds:
        ok, why, e = kind_status(st, k, cur)
        (cites if ok else problems).append(cite(k, e) if ok else why)
    if problems:
        return reject(st, path, "claim", " ".join(problems))
    st["claims"].append({"kind": a.kind, "text": text})
    log(st, "claim", True, f"{a.kind}: {text}")
    save(path, st)
    print(f"FREIGABE {a.kind}: {text}")
    for c in cites:
        print("  Beleg " + c)
    print(scope(tree, a))
    return 0

def cmd_wording(st, a, path, tree):
    hits = wording_hits(join(a.text))
    if hits:
        print("FORMULIERUNG: " + ", ".join(sorted(set(h.lower() for h in hits))) + ". Durch belegte Tatsachen ersetzen.")
        return 1
    print("Formulierung ohne Vermutungs- oder Jubelwoerter.")
    return 0

def cmd_plan(st, a, path, tree):
    st["plan"] = list(dict.fromkeys(([] if a.replace else st["plan"]) + a.kinds))
    log(st, "plan", True, ",".join(st["plan"]))
    save(path, st)
    print("Plan: " + ", ".join(st["plan"]))
    return 0

def cmd_redgreen(st, a, path, tree):
    cur, rg = tree.hash(), st["redgreen"]
    if a.step == "pass":
        if a.exit != 0:
            return reject(st, path, "redgreen", "Erster Lauf muss bestehen (Exit 0).")
        st["redgreen"] = {"step": 1, "h1": cur, "files": tree.files()}
        msg = "Schritt 1 (besteht) aufgezeichnet. Jetzt den Fix zuruecknehmen und 'revert-fail' aufzeichnen."
    elif a.step == "revert-fail":
        if not rg or rg["step"] != 1:
            return reject(st, path, "redgreen", "Reihenfolge: erst 'pass', dann 'revert-fail'.")
        if a.exit < 0 or a.exit in (126, 127):
            return reject(st, path, "redgreen", f"Befehl nicht ausgefuehrt (Exit {a.exit}): kein Beleg.")
        if a.exit == 0:
            return reject(st, path, "redgreen", "Ohne den Fix muss der Test scheitern (Exit ungleich 0). Test prueft nichts.")
        before, now = rg["files"], tree.files()
        changed = sorted(r for r in set(before) | set(now) if before.get(r) != now.get(r))
        if not changed:
            return reject(st, path, "redgreen", "Arbeitsbaum unveraendert: der Fix wurde nicht zurueckgenommen.")
        named = {os.path.normpath(clean(f)).replace(os.sep, "/") for f in a.files}
        outside = [c for c in changed if c not in named]
        if outside:
            return reject(st, path, "redgreen", "Aenderungen ausserhalb der genannten Dateien: " + ", ".join(outside[:5]) +
                          ". Nur den Fix zuruecknehmen und genau diese Dateien mit --files nennen.")
        rg["step"] = 2
        msg = "Schritt 2 (scheitert ohne Fix) aufgezeichnet. Fix exakt wiederherstellen, 'restore-pass' aufzeichnen."
    else:
        if not rg or rg["step"] != 2:
            return reject(st, path, "redgreen", "Reihenfolge: erst 'revert-fail', dann 'restore-pass'.")
        if a.exit != 0:
            return reject(st, path, "redgreen", "Nach dem Wiederherstellen muss der Test bestehen (Exit 0).")
        if cur != rg["h1"]:
            return reject(st, path, "redgreen", "Wiederhergestellter Arbeitsbaum nicht identisch mit dem Stand des ersten Laufs.")
        rg["step"] = 3
        st["evidence"].append({"kind": "redgreen", "cmd": "Rot-Gruen-Zyklus", "exit": 0, "failures": None,
                               "ok": True, "hash": cur, "summary": ""})
        msg = "Rot-Gruen-Zyklus vollstaendig belegt."
    log(st, "redgreen", True, a.step)
    save(path, st)
    print(msg)
    return 0

def cmd_req(st, a, path, tree):
    if a.action == "add":
        text = join(a.args)
        if not text:
            return reject(st, path, "req", "Anforderung benennen.")
        st["reqs"].append({"text": text, "done": False, "note": "", "hash": ""})
        log(st, "req-add", True, text)
        save(path, st)
        print(f"Anforderung {len(st['reqs'])} erfasst.")
        return 0
    try:
        idx = int(a.args[0])
    except (IndexError, ValueError):
        return reject(st, path, "req", "Index der Anforderung (Zahl) nennen.")
    if idx < 1 or idx > len(st["reqs"]):
        return reject(st, path, "req", f"Index ausserhalb 1..{len(st['reqs'])}.")
    note = join(a.args[1:])
    if not note:
        return reject(st, path, "req", "Notiz mit Beleg noetig (Test, Befehl, Fundstelle).")
    st["reqs"][idx - 1].update(done=True, note=note, hash=tree.hash())
    log(st, "req-done", True, f"{idx}: {note}")
    save(path, st)
    print(f"Anforderung {idx} belegt.")
    return 0

def cmd_delegate(st, a, path, tree):
    st["delegate"] = {"hash": tree.hash(), "what": join(a.text)}
    st["evidence"] = [e for e in st["evidence"] if e["kind"] != "agent"]
    log(st, "delegate", True, st["delegate"]["what"])
    save(path, st)
    print("Delegation aufgezeichnet (Arbeitsbaum-Stand gemerkt). Nach der Rueckmeldung 'agent-diff' mit dem VCS-Diff.")
    return 0

def cmd_agent_diff(st, a, path, tree):
    cmd = join(a.cmd)
    if not st["delegate"]:
        return reject(st, path, "agent-diff", "Delegation nicht aufgezeichnet (delegate).")
    if a.files < 1:
        return reject(st, path, "agent-diff", "Diff leer: die Erfolgsmeldung des Agenten ist nicht belegt.")
    if not cmd:
        return reject(st, path, "agent-diff", "Diff-Befehl (--cmd) benennen.")
    cur = tree.hash()
    if cur == st["delegate"]["hash"]:
        return reject(st, path, "agent-diff", "Arbeitsbaum unveraendert seit der Delegation: Agent-Erfolg nicht belegt.")
    st["evidence"].append({"kind": "agent", "cmd": cmd, "exit": 0, "failures": None, "ok": True, "hash": cur,
                           "summary": f"{a.files} Dateien geaendert"})
    log(st, "agent-diff", True, cmd)
    save(path, st)
    print(f"Agent-Diff belegt ({a.files} Dateien). Aenderungen selbst pruefen, dann 'claim agent-done'.")
    return 0

def cmd_check(st, a, path, tree):
    if not st["plan"]:
        print("CHECK FAIL\n  - Kein Plan aufgezeichnet (plan KIND ...).")
        return 1
    cur, problems, cites = tree.hash(), [], []
    for k in st["plan"]:
        ok, why, e = kind_status(st, k, cur)
        (cites if ok else problems).append(cite(k, e) if ok else why)
    if problems:
        print("CHECK FAIL")
        for p in problems:
            print("  - " + p)
        return 1
    print("CHECK PASS: alle geplanten Pruefungen frisch belegt.")
    for c in cites:
        print("  Beleg " + c)
    print(scope(tree, a))
    return 0

def cmd_status(st, a, path, tree):
    print(f"plan={','.join(st['plan']) or '-'} evidence={len(st['evidence'])} reqs={len(st['reqs'])} claims={len(st['claims'])}")
    return 0

def commands(sub):
    e = sub.add_parser("evidence"); e.add_argument("kind", choices=EVIDENCE_KINDS); e.add_argument("exit", type=num)
    e.add_argument("--cmd", nargs="+", required=True); e.add_argument("--failures", type=num, default=None)
    e.add_argument("--summary", nargs="+", default=[])
    c = sub.add_parser("claim"); c.add_argument("kind", choices=list(CLAIMS) + ["ready"]); c.add_argument("text", nargs="+")
    sub.add_parser("wording").add_argument("text", nargs="+")
    pl = sub.add_parser("plan"); pl.add_argument("--replace", action="store_true"); pl.add_argument("kinds", nargs="+", choices=PLAN_KINDS)
    r = sub.add_parser("redgreen"); r.add_argument("step", choices=["pass", "revert-fail", "restore-pass"]); r.add_argument("exit", type=num)
    r.add_argument("--files", nargs="+", default=None)
    q = sub.add_parser("req"); q.add_argument("action", choices=["add", "done"]); q.add_argument("args", nargs="*")
    sub.add_parser("delegate").add_argument("text", nargs="+")
    d = sub.add_parser("agent-diff"); d.add_argument("files", type=num); d.add_argument("--cmd", nargs="+", required=True)
    for name in ("begin", "check", "status"):
        sub.add_parser(name)

def globals_(ap):
    ap.add_argument("--root", default=".")
    ap.add_argument("--ignore", action="append", default=[])

HANDLERS = {"begin": cmd_begin, "evidence": cmd_evidence, "claim": cmd_claim, "wording": cmd_wording, "plan": cmd_plan,
            "redgreen": cmd_redgreen, "req": cmd_req, "delegate": cmd_delegate, "agent-diff": cmd_agent_diff,
            "check": cmd_check, "status": cmd_status}

def touch(p):
    try:
        os.utime(p)
    except OSError:
        pass

def post_parse(ap, a):
    if a.command == "redgreen" and a.step == "revert-fail" and not a.files:
        ap.error("redgreen revert-fail braucht --files <Datei> ...: die zurueckgenommenen Dateien nennen")

def extra(a, path, lock):
    return Tree(a.root, a.ignore, path, beat=lambda: touch(lock))

def main(argv=None):
    return run_gate(argv, "verify_gate.py", DEFAULT_STATE, commands, HANDLERS, empty, valid, post_parse=post_parse, globals_=globals_, extra=extra)

if __name__ == "__main__":
    sys.exit(main())
