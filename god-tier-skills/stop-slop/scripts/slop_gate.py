#!/usr/bin/env python3
"""Schreibmuster-Gate als Zustandsautomat. 'check <Datei>' prueft einen Text deterministisch gegen die harten Regeln
(Gedankenstriche, Einleitungs- und Schlussfloskeln, Kontrastschablone, rhetorische Frage mit Antwort, Fuellwoerter,
Ankuendigungen, gleich lange Satzfolgen) und zeichnet Pruefsumme und Befundzahl auf. 'release <Datei>' gibt nur den
Text frei, der zuletzt geprueft wurde, unveraendert und ohne Befund. Zitate (Zeilen mit '>') und Codebloecke sind
ausgenommen, hoechstens 30 Prozent des Textes. Nicht pruefbar: Dreierlisten aus Reflex, Doppelungen. Kein Netz.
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

import hashlib

DEFAULT_STATE = ".slop-state.json"
MAX_BYTES = 200000
MAX_EXEMPT = 0.3
FILLER = r"(?:wirklich|extrem|absolut|quasi|im grunde|tats(?:ae|[aä])chlich\w*|grunds(?:ae|[aä])tzlich\w*|crucial|delv\w*|tapestry|landscape|game-changer|unlock\w*|leverag\w*|absolutely)"
RULES = (
    ("Gedankenstrich", re.compile(r"\u2014|(?<!\d)\u2013|\u2013(?!\d)|(?<=\S) - (?=\S)")),
    ("Einleitungsfloskel", re.compile(r"in der heutigen (?:schnelllebigen |digitalen |modernen )?welt|in today'?s (?:fast-paced |digital )?world|great question", re.I)),
    ("Schlussfloskel", re.compile(r"\bzusammenfassend\b|\bfazit\b|ich hoffe,? (?:das|dass)|lass mich wissen|let me know if|hope this helps|\bin conclusion\b", re.I)),
    ("Kontrastschablone", re.compile(r"\bgeht(?: (?:es|hier))* nicht (?:nur )?(?:um|darum)\b[^.!?\n]{1,100}\bsondern\b|\b(?:it'?s|it is|this is|that'?s) not (?:just |only |about )[^.!?\n]{1,80}?[,;]? (?:but|it'?s|it is)\b", re.I)),
    ("Ankuendigung", re.compile(r"hier ist,? was (?:du|sie|man) wissen (?:musst|m[uü]ssen)|here'?s what you need to know|let'?s dive|tauchen wir ein|lass uns eintauchen", re.I)),
    ("Fuellwort", re.compile(r"\b" + FILLER + r"\b", re.I)),
)
OPENER = re.compile(r"\s*(?:gerne|nat(?:ue|[uü])rlich|selbstverst(?:ae|[aä])ndlich|certainly|of course|sure)\b", re.I)

def split_exempt(text):
    """Trennt Pruefzeilen von ausgenommenen (Codebloecke, Zitatzeilen). Gibt (Zeilenliste, ausgenommene Zeichen) zurueck."""
    lines, exempt, fence = [], 0, False
    for i, line in enumerate(text.splitlines(), 1):
        if line.lstrip().startswith("```"):
            fence = not fence; exempt += len(line); continue
        if fence or line.lstrip().startswith(">"):
            exempt += len(line); continue
        lines.append((i, line))
    return lines, exempt

def sentences(lines):
    out = []
    for i, line in lines:
        for s in re.split(r"(?<=[.!?])\s+", line.strip()):
            if s: out.append((i, s))
    return out

def words(s):
    return len(re.findall(r"\w+", s))

def lint(text):
    lines, exempt = split_exempt(text)
    found = []
    total = max(len(text), 1)
    if exempt / total > MAX_EXEMPT:
        found.append((1, "Ausnahme-Anteil", "mehr als 30 Prozent Zitat oder Code"))
    for i, line in lines:
        for name, rx in RULES:
            for m in rx.finditer(line):
                found.append((i, name, m.group(0)))
    first = next(((i, l) for i, l in lines if l.strip()), None)
    if first and OPENER.match(first[1]) and not any(f[0] == first[0] and f[1] == "Einleitungsfloskel" for f in found):
        found.append((first[0], "Einleitungsfloskel", first[1].strip()[:40]))
    sents = sentences(lines)
    for k in range(len(sents) - 1):
        q, ans = sents[k][1], sents[k + 1][1]
        if q.endswith("?") and words(q) <= 4 and 1 <= words(ans) <= 5 and not ans.endswith("?"):
            found.append((sents[k][0], "Rhetorische Frage", q + " " + ans))
    for k in range(len(sents) - 3):
        w = [words(s) for _, s in sents[k:k + 4]]
        if min(w) >= 5 and max(w) - min(w) <= 1:
            found.append((sents[k][0], "Gleichfoermiger Rhythmus", "4 Saetze mit " + str(w[0]) + " Woertern"))
    found.sort(key=lambda f: (f[0], f[1]))
    return found

def read_text_file(name):
    p = Path(name)
    if not p.is_file():
        raise StateError("Keine Datei: " + clean(name)[:80])
    raw = p.read_bytes()
    if len(raw) > MAX_BYTES:
        raise StateError("Datei zu gross (hoechstens " + str(MAX_BYTES) + " Bytes).")
    return raw, hashlib.sha256(raw).hexdigest()

def empty():
    return {"checked": None, "releases": 0, "events": []}

def valid(st):
    c = st.get("checked") if isinstance(st, dict) else 0
    return (isinstance(st, dict) and set(empty()) <= set(st) and isint(st["releases"]) and st["releases"] >= 0
            and (c is None or (isinstance(c, dict) and isinstance(c.get("sha"), str) and re.fullmatch(r"[0-9a-f]{64}", c["sha"]) is not None
                               and isint(c.get("findings")) and c["findings"] >= 0)))

def cmd_check(st, a, path):
    raw, sha = read_text_file(a.file)
    found = lint(raw.decode("utf-8", "replace"))
    st["checked"] = {"sha": sha, "findings": len(found)}
    log(st, "check", not found, clean(f"findings={len(found)} sha={sha[:12]} label={a.label}"))
    save(path, st)
    for i, name, frag in found[:50]:
        print(f"Z{i} {name}: \"{clean(frag)[:60]}\"")
    if found:
        print(f"SLOP: {len(found)} Befund(e). Umschreiben, dann erneut 'check'.")
        return 1
    print("SAUBER: keine Befunde.")
    return 0

def cmd_release(st, a, path):
    raw, sha = read_text_file(a.file)
    c = st["checked"]
    if c is None:
        return reject(st, path, "release", "Kein check aufgezeichnet. Erst 'check' ausfuehren.")
    if c["sha"] != sha:
        return reject(st, path, "release", "Text wurde seit dem letzten check geaendert. Erneut 'check' ausfuehren.")
    if c["findings"] != 0 or lint(raw.decode("utf-8", "replace")):
        return reject(st, path, "release", "Text hat Befunde. Umschreiben und 'check' bestehen.")
    st["releases"] += 1
    log(st, "release", True, "sha=" + sha[:12])
    save(path, st)
    print("FREIGABE: Text unveraendert seit geprueftem Stand.")
    return 0

def cmd_status(st, a, path):
    c = st["checked"]
    print("checked=" + ("nein" if c is None else f"sha={c['sha'][:12]} findings={c['findings']}") + f" releases={st['releases']} events={len(st['events'])}")
    return 0

def commands(sub):
    c = sub.add_parser("check"); c.add_argument("file"); c.add_argument("--label", default="")
    sub.add_parser("release").add_argument("file")
    sub.add_parser("status")

HANDLERS = {"check": cmd_check, "release": cmd_release, "status": cmd_status}

def main(argv=None):
    return run_gate(argv, "slop_gate.py", DEFAULT_STATE, commands, HANDLERS, empty, valid)

if __name__ == "__main__":
    sys.exit(main())
