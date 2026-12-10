#!/usr/bin/env python3
"""Deterministisches Gate fuer god-branch-finish: Tests, Basis, Menue, Entscheidung von Sir, Merge/PR, Bereinigung. Keine Git-Aufrufe, keine Netzzugriffe: prueft nur die gemeldeten Angaben."""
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

import posixpath

DEFAULT_STATE = ".branchfinish-state.json"
NOT_RUN = (126, 127)
KINDS = ("normal-repo", "worktree-branch", "worktree-detached")
OPTIONS = ("merge", "pr", "keep", "discard")
SHA_RE = re.compile(r"[0-9a-f]{7,64}")
REF_RE = re.compile(r"[A-Za-z0-9][A-Za-z0-9._/-]{0,99}")
URL_RE = re.compile(r"https?://[^\s/@?#]+(?:[/?#][^\s]{0,500})?")
DISCARD_RE = re.compile(r"(?<!\w)discard(?!\w)")
ABS_RE = re.compile(r"(/|[A-Za-z]:/)")

def pnorm(text):
    t = posixpath.normpath(str(text).strip() or ".")
    return t.rstrip("/") if len(t) > 1 else t

def is_abs(text):
    return "\\" not in str(text) and bool(ABS_RE.match(pnorm(text)))

def valid_ref(name):
    return bool(REF_RE.fullmatch(name)) and ".." not in name and "//" not in name and not name.endswith(("/", ".", ".lock"))

def owned_path(wt, root):
    w, r = pnorm(wt), pnorm(root)
    return any(re.fullmatch(re.escape(r.rstrip("/")) + "/" + re.escape(d) + "/[^/]+", w) for d in (".worktrees", "worktrees"))

def empty():
    return {"detect": None, "tests": None, "base": None, "menu": None, "choice": None, "merged": None, "pushed": None,
            "files": None, "cleanup": None, "outcome": None, "events": []}

def counts_ok(x):
    e, n, f = x.get("exit"), x.get("tests"), x.get("failures")
    return (all(isint(v) for v in (e, n, f)) and n >= 0 and f >= 0 and e >= 0 and e not in NOT_RUN and (n > 0 or e != 0)
            and x.get("ok") == (e == 0 and f == 0) and bool(SHA_RE.fullmatch(x.get("head", ""))))

def valid(st):
    if not isinstance(st, dict) or not set(empty()) <= set(st):
        return False
    d, t, m, c, mg, p, f, cl = (st[k] for k in ("detect", "tests", "menu", "choice", "merged", "pushed", "files", "cleanup"))
    ok = d is None or (isinstance(d, dict) and d.get("kind") in KINDS and isinstance(d.get("branch"), str) and isinstance(d.get("owned"), bool)
                       and all(isinstance(d.get(k), str) and clean(d[k]) == d[k] and is_abs(d[k]) for k in ("wt", "root"))
                       and (d["branch"] == "") == (d["kind"] == "worktree-detached") and (d["branch"] == "" or valid_ref(d["branch"]))
                       and d["owned"] == (d["kind"] == "worktree-branch" and owned_path(d["wt"], d["root"])))
    ok = ok and (t is None or (isinstance(t, dict) and isinstance(t.get("ok"), bool) and isinstance(t.get("head"), str) and counts_ok(t)))
    ok = ok and (st["base"] is None or (isinstance(st["base"], str) and valid_ref(st["base"])))
    ok = ok and (m is None or (isinstance(m, dict) and isinstance(m.get("options"), list) and d is not None
                               and m["options"] == (["pr", "keep"] if d["kind"] == "worktree-detached" else ["merge", "pr", "keep"])))
    ok = ok and (c is None or (isinstance(c, dict) and c.get("option") in OPTIONS and isinstance(c.get("quote"), str) and c["quote"] != ""
                               and clean(c["quote"]) == c["quote"] and (c["option"] != "discard" or bool(DISCARD_RE.search(c["quote"])))))
    ok = ok and (mg is None or (isinstance(mg, dict) and isinstance(mg.get("ok"), bool) and isinstance(mg.get("head"), str) and counts_ok(mg)))
    ok = ok and (p is None or (isinstance(p, dict) and all(isinstance(p.get(k), str) for k in ("remote_branch", "url")) and isinstance(p.get("force"), bool)
                               and bool(URL_RE.fullmatch(p["url"])) and valid_ref(p["remote_branch"])))
    ok = ok and (f is None or (isinstance(f, dict) and f.get("decision") in (None, "commit", "move", "delete")))
    ok = ok and (cl is None or (isinstance(cl, dict) and cl.get("worktree") in ("none", "removed", "left", "refused")
                                and cl.get("branch") in ("none", "d", "D") and isinstance(cl.get("done"), bool)))
    ok = ok and st["outcome"] in (None, "reported", "aborted")
    return ok and consistent(st)

def push_target_ok(st, rb):
    d, base = st["detect"], st["base"]
    return rb != base and (d["kind"] == "worktree-detached" or rb == d["branch"])

def consistent(st):
    d, t, m, c, mg, p, f, cl = (st[k] for k in ("detect", "tests", "menu", "choice", "merged", "pushed", "files", "cleanup"))
    if d is None and any(x is not None for x in (t, st["base"], m, c, mg, p, f, cl)):
        return False
    if m is not None and (t is None or not t["ok"] or st["base"] is None):
        return False
    if c is not None and (m is None or c["option"] not in m["options"] and not (c["option"] == "discard" and d["kind"] != "worktree-detached")):
        return False
    if mg is not None and (c is None or c["option"] != "merge"):
        return False
    if p is not None and (c is None or c["option"] != "pr" or not push_target_ok(st, p["remote_branch"])):
        return False
    if cl is not None and (c is None or c["option"] not in ("merge", "discard") or (c["option"] == "merge" and (mg is None or not mg["ok"]))):
        return False
    if f is not None and cl is None:
        return False
    if cl is not None and cl["done"] and cl["worktree"] == "refused":
        return False
    if st["outcome"] == "reported":
        if c is None:
            return False
        o = c["option"]
        return (o == "keep" or (o == "pr" and p is not None) or (o in ("merge", "discard") and cl is not None and cl["done"]))
    return True

def before(st, a):
    if a.command in ("check", "status"):
        return None
    if st["outcome"] is not None:
        return "Ablauf abgeschlossen (" + st["outcome"] + "). Mit 'reset' neu beginnen."
    return None

def need(st, path, cmd, key, msg):
    if st[key] is None:
        return reject(st, path, cmd, msg)
    return None

def decided(st, path, cmd):
    if st["choice"] is not None:
        return reject(st, path, cmd, "Entscheidung ist schon gefallen (" + st["choice"]["option"] + "): dieser Schritt ist nur davor erlaubt.")
    return None

def menu_text(st):
    d, base = st["detect"], st["base"]
    if d["kind"] == "worktree-detached":
        return ["Umsetzung abgeschlossen. Detached HEAD (extern verwalteter Arbeitsbereich).",
                "1. Als neuen Branch pushen und Pull Request erstellen", "2. Unveraendert lassen (ich kuemmere mich spaeter)", "Welche Option?"]
    return ["Umsetzung abgeschlossen. Was soll geschehen?", f"1. Lokal in {base} zusammenfuehren",
            "2. Pushen und Pull Request erstellen", "3. Branch unveraendert lassen (ich kuemmere mich spaeter)", "Welche Option?"]

def cmd_detect(st, a, path):
    if st["choice"] is not None:
        return reject(st, path, "detect", "Entscheidung ist schon gefallen: Erkennung nur davor oder nach 'reset'.")
    branch, wt, root = a.branch, clean(a.worktree_path), clean(a.main_root)
    if not (is_abs(wt) and is_abs(root)):
        return reject(st, path, "detect", "Worktree-Pfad und Hauptverzeichnis muessen absolute Pfade sein (git rev-parse --show-toplevel).")
    if branch and not valid_ref(branch):
        return reject(st, path, "detect", "Branchname unzulaessig (Bindestrich am Anfang, '..', Sonderzeichen): er wird in git-Befehle eingesetzt.")
    same = pnorm(a.git_dir) == pnorm(a.git_common_dir)
    if same and not branch:
        return reject(st, path, "detect", "Detached HEAD im normalen Repo: erst einen Branch anlegen, dann erneut 'detect'.")
    kind = "normal-repo" if same else ("worktree-branch" if branch else "worktree-detached")
    owned = kind == "worktree-branch" and owned_path(wt, root)
    st["detect"] = {"kind": kind, "branch": branch, "wt": wt, "root": root, "owned": owned}
    st["tests"] = st["base"] = st["menu"] = None
    log(st, "detect", True, f"{kind} {branch}")
    save(path, st)
    rules = {"normal-repo": "Standardmenue (3 Optionen), kein Worktree zu bereinigen.",
             "worktree-branch": "Standardmenue (3 Optionen), Bereinigung " + ("durch uns (Worktree unter .worktrees/ oder worktrees/)." if owned else "gehoert dem Host: stehen lassen."),
             "worktree-detached": "Reduziertes Menue (2 Optionen, kein Merge), extern verwaltet: stehen lassen."}
    print(f"Umgebung {kind}: {rules[kind]}")
    return 0

def cmd_tests(st, a, path):
    r = need(st, path, "tests", "detect", "Umgebung fehlt: erst 'detect'.") or decided(st, path, "tests")
    if r:
        return r
    if a.exit < 0 or a.exit in NOT_RUN:
        return reject(st, path, "tests", f"Testbefehl nicht ausgefuehrt (Exit {a.exit}): kein Beleg, die ganze Suite laufen lassen.")
    if a.tests < 0 or a.failures < 0:
        return reject(st, path, "tests", "Zaehlungen duerfen nicht negativ sein.")
    if a.tests == 0 and a.exit == 0:
        return reject(st, path, "tests", "Keine Tests gelaufen: kein Beleg.")
    if not SHA_RE.fullmatch(a.head):
        return reject(st, path, "tests", "--head muss die Commit-ID des getesteten Stands sein (git rev-parse HEAD, Kleinbuchstaben-Hex).")
    if a.dirty == "yes":
        return reject(st, path, "tests", "Arbeitsbaum hat uncommittete Aenderungen: ein gruener Lauf beweist nur diesen Baum. Erst committen oder wegraeumen, dann testen.")
    ok = a.exit == 0 and a.failures == 0
    st["tests"] = {"ok": ok, "exit": a.exit, "tests": a.tests, "failures": a.failures, "head": a.head}
    st["menu"] = None
    log(st, "tests", ok, f"Exit={a.exit} {a.tests} Tests {a.failures} Fehlschlaege head={a.head}")
    save(path, st)
    if ok:
        print(f"Tests gruen ({a.tests} Tests, 0 Fehlschlaege) auf {a.head}. Weiter mit 'base'.")
        return 0
    print(f"Tests rot ({a.failures} Fehlschlaege, Exit {a.exit}): beheben, bevor das Menue kommt. Danach 'tests' erneut.")
    return 1

def cmd_base(st, a, path):
    r = need(st, path, "base", "detect", "Umgebung fehlt: erst 'detect'.") or decided(st, path, "base")
    if r:
        return r
    name = a.name
    if not valid_ref(name):
        return reject(st, path, "base", "Basis-Branchname unzulaessig (Bindestrich am Anfang, '..', Sonderzeichen): er wird in git-Befehle eingesetzt.")
    if name == st["detect"]["branch"]:
        return reject(st, path, "base", "Basis und Arbeits-Branch sind identisch: nichts zu integrieren.")
    if a.confirmed != "yes":
        return reject(st, path, "base", f"Basis nicht bestaetigt: fragen 'Dieser Branch ging von {name} aus, stimmt das?'. Falsche Basis ist teuer rueckgaengig zu machen.")
    st["base"], st["menu"] = name, None
    log(st, "base", True, name)
    save(path, st)
    print(f"Basis {name} bestaetigt. Weiter mit 'menu'.")
    return 0

def cmd_menu(st, a, path):
    r = need(st, path, "menu", "detect", "Umgebung fehlt: erst 'detect'.") or decided(st, path, "menu")
    if r:
        return r
    if st["tests"] is None or not st["tests"]["ok"]:
        return reject(st, path, "menu", "Menue gesperrt: erst gruene Tests ('tests').")
    if st["base"] is None:
        return reject(st, path, "menu", "Menue gesperrt: Basis-Branch fehlt oder ist unbestaetigt ('base').")
    if not SHA_RE.fullmatch(a.head):
        return reject(st, path, "menu", "--head muss die aktuelle Commit-ID sein (git rev-parse HEAD).")
    if a.dirty == "yes" or a.head != st["tests"]["head"]:
        return reject(st, path, "menu", "Die gruene Suite gehoert zu " + st["tests"]["head"] + ", der Stand hat sich geaendert: Tests auf dem aktuellen Baum wiederholen ('tests').")
    opts = ["pr", "keep"] if st["detect"]["kind"] == "worktree-detached" else ["merge", "pr", "keep"]
    st["menu"] = {"options": opts}
    log(st, "menu", True, " ".join(opts))
    save(path, st)
    print("\n".join(menu_text(st)))
    print("(Menue genau so zeigen, auf die Antwort von Sir warten, dann 'choose'. Verwerfen steht nicht im Menue.)")
    return 0

def cmd_choose(st, a, path):
    r = need(st, path, "choose", "menu", "Kein Menue gezeigt: erst 'menu'.") or decided(st, path, "choose")
    if r:
        return r
    quote = join(a.quote)
    if not quote:
        return reject(st, path, "choose", "Wortlaut der Antwort von Sir fehlt (--quote): die Integrationsentscheidung trifft Sir.")
    o = a.option
    if o == "discard":
        if st["detect"]["kind"] == "worktree-detached":
            return reject(st, path, "choose", "Detached HEAD: kein Branch zum Loeschen, der Arbeitsbereich wird extern verwaltet.")
        if a.confirm != "discard" or not DISCARD_RE.search(quote):
            return reject(st, path, "choose", "Verwerfen nur auf ausdruecklichen Wunsch von Sir und mit dem getippten Wort 'discard' im Wortlaut (--confirm discard, --quote muss es enthalten). Zeigen: Branch, Commits, Worktree.")
    else:
        if a.confirm is not None:
            return reject(st, path, "choose", "--confirm gilt nur fuer discard.")
        if o not in st["menu"]["options"]:
            return reject(st, path, "choose", f"Option '{o}' steht in diesem Menue nicht zur Wahl (Optionen: {', '.join(st['menu']['options'])}).")
    st["choice"] = {"option": o, "quote": quote}
    log(st, "choose", True, o + ": " + quote)
    save(path, st)
    nxt = {"merge": "Lokal zusammenfuehren, dann 'merged' (Tests auf dem Ergebnis).",
           "pr": "Pushen, PR gegen die Basis erstellen, dann 'pushed'. Worktree bleibt.",
           "keep": "Nichts veraendern, 'report'.",
           "discard": "Worktree bereinigen und Branch erzwungen loeschen: 'cleanup', dann 'report'."}[o]
    print(f"Entscheidung {o}. {nxt}")
    return 0

def cmd_merged(st, a, path):
    if st["choice"] is None or st["choice"]["option"] != "merge":
        return reject(st, path, "merged", "Nur nach Entscheidung 'merge'.")
    if st["cleanup"] is not None:
        return reject(st, path, "merged", "Bereinigung hat schon begonnen: Merge-Ergebnis nicht mehr aenderbar.")
    if a.exit < 0 or a.exit in NOT_RUN:
        return reject(st, path, "merged", f"Testbefehl nicht ausgefuehrt (Exit {a.exit}): kein Beleg.")
    if a.tests < 0 or a.failures < 0 or (a.tests == 0 and a.exit == 0):
        return reject(st, path, "merged", "Keine gueltige Zaehlung: null Tests oder negative Werte sind kein Beleg.")
    if not SHA_RE.fullmatch(a.head):
        return reject(st, path, "merged", "--head muss die Commit-ID des Merge-Ergebnisses sein.")
    if a.on_branch != st["base"]:
        return reject(st, path, "merged", f"Zusammengefuehrt wird in {st['base']}, aktuell ausgecheckt: {clean(a.on_branch)[:100]}.")
    if a.contains != "yes":
        return reject(st, path, "merged", "Branch-Spitze ist nicht im Ergebnis enthalten (git merge-base --is-ancestor): kein Merge.")
    old = st["merged"]
    if old is not None and not old["ok"] and a.head == old["head"]:
        return reject(st, path, "merged", "Nach rotem Ergebnis zaehlt nur ein Lauf auf neuem Stand: Fix committen, neue Commit-ID (--head).")
    ok = a.exit == 0 and a.failures == 0
    st["merged"] = {"ok": ok, "head": a.head, "exit": a.exit, "tests": a.tests, "failures": a.failures}
    log(st, "merged", ok, f"Exit={a.exit} {a.tests} Tests {a.failures} Fehlschlaege")
    save(path, st)
    if ok:
        print(f"Merge-Ergebnis gruen ({a.tests} Tests). Bereinigung freigegeben ('cleanup').")
        return 0
    print("Merge-Ergebnis rot: Worktree und Branch bleiben stehen, nichts ist gepusht. Ursache klaeren, dann 'merged' erneut oder 'abort'.")
    return 1

def cmd_pushed(st, a, path):
    if st["choice"] is None or st["choice"]["option"] != "pr":
        return reject(st, path, "pushed", "Nur nach Entscheidung 'pr'.")
    if a.exit != 0:
        return reject(st, path, "pushed", f"Push fehlgeschlagen (Exit {a.exit}): der Remote hat sich bewegt oder verweigert. Ursache klaeren, kein Force-Push ohne ausdruecklichen Wunsch von Sir.")
    force = a.force == "yes"
    if force and not join(a.quote):
        return reject(st, path, "pushed", "Force-Push nur auf ausdruecklichen Wunsch von Sir: Wortlaut mit --quote.")
    rb = a.remote_branch
    if st["detect"]["kind"] == "worktree-detached" and not rb:
        return reject(st, path, "pushed", "Detached HEAD: neuen Remote-Branch benennen (--remote-branch).")
    if not rb:
        rb = st["detect"]["branch"]
    if not valid_ref(rb):
        return reject(st, path, "pushed", "Remote-Branchname unzulaessig.")
    if not push_target_ok(st, rb):
        return reject(st, path, "pushed", f"Push nur auf den eigenen Branch ({st['detect']['branch'] or 'neuer Branch'}), nie auf die Basis {st['base']}.")
    url = clean(a.url)
    if not URL_RE.fullmatch(url):
        return reject(st, path, "pushed", "PR-Adresse fehlt oder ist keine http(s)-Adresse (--url): Sir bekommt die Adresse genannt.")
    st["pushed"] = {"remote_branch": rb, "url": url, "force": force}
    log(st, "pushed", True, f"{rb} {url}")
    save(path, st)
    print(f"Gepusht als {rb}, PR gegen {st['base']}: {url}. Worktree bleibt fuer Review-Rueckmeldungen.")
    return 0

def cmd_decide_files(st, a, path):
    cl = st["cleanup"]
    if cl is None or cl["worktree"] != "refused":
        return reject(st, path, "decide-files", "Keine verweigerte Worktree-Entfernung offen.")
    quote = join(a.quote)
    if not quote:
        return reject(st, path, "decide-files", "Wortlaut der Antwort von Sir fehlt (--quote).")
    st["files"] = {"decision": a.choice}
    log(st, "decide-files", True, a.choice + ": " + quote)
    save(path, st)
    print(f"Entscheidung {a.choice}. Ausfuehren, dann Worktree entfernen und 'cleanup --worktree removed'" + (" (--force yes erlaubt)." if a.choice == "delete" else " (ohne --force)."))
    return 0

def cmd_cleanup(st, a, path):
    c, d = st["choice"], st["detect"]
    if c is None or c["option"] not in ("merge", "discard"):
        return reject(st, path, "cleanup", "Bereinigung gibt es nur nach merge oder bestaetigtem discard: Option 2 und 3 lassen den Worktree stehen.")
    if c["option"] == "merge" and (st["merged"] is None or not st["merged"]["ok"]):
        return reject(st, path, "cleanup", "Bereinigung gesperrt: Merge-Ergebnis nicht gruen ('merged').")
    if st["cleanup"] is not None and st["cleanup"]["done"]:
        return reject(st, path, "cleanup", "Bereinigung ist schon abgeschlossen.")
    wt, force = a.worktree, a.force == "yes"
    if d["kind"] == "normal-repo":
        allowed = ("none",)
    elif d["owned"]:
        allowed = ("removed", "refused")
    else:
        allowed = ("left",)
    if wt not in allowed:
        return reject(st, path, "cleanup", f"Worktree-Zustand '{wt}' passt nicht zur Umgebung {d['kind']}" + (" (fremd verwaltet)" if d["kind"] != "normal-repo" and not d["owned"] else "") + f": erlaubt {', '.join(allowed)}.")
    dec = (st["files"] or {}).get("decision")
    if force and not (wt == "removed" and dec == "delete"):
        return reject(st, path, "cleanup", "--force nie aus eigenem Antrieb: nur nach der Entscheidung 'delete' von Sir ('decide-files').")
    if wt == "removed" and st["cleanup"] is not None and st["cleanup"]["worktree"] == "refused" and dec is None:
        return reject(st, path, "cleanup", "Entfernung war verweigert: erst Entscheidung von Sir ('decide-files').")
    want = "none" if wt in ("left", "refused") else ("d" if c["option"] == "merge" else "D")
    if a.branch_delete != want:
        return reject(st, path, "cleanup", f"Branch-Loeschung muss '{want}' sein (merge: -d, discard: -D, bei stehendem oder verweigertem Worktree: none).")
    done = wt != "refused"
    st["cleanup"] = {"worktree": wt, "branch": want, "done": done}
    log(st, "cleanup", done, f"{wt} branch={want}")
    save(path, st)
    if not done:
        st["files"] = st["files"] or {"decision": None}
        save(path, st)
        print("Worktree-Entfernung verweigert: Dateien existieren nur dort (git -C <Worktree> status --porcelain -uall zeigen).")
        print("1. In den Branch committen  2. In das Hauptverzeichnis verschieben  3. Loeschen (unwiederbringlich)  Welche?  Dann 'decide-files'.")
        return 1
    print(f"Bereinigt: Worktree {wt}, Branch-Loeschung {want}.")
    return 0

def cmd_report(st, a, path):
    c = st["choice"]
    if c is None:
        return reject(st, path, "report", "Keine Entscheidung: Bericht gesperrt.")
    summary, o = join(a.summary), c["option"]
    if o == "pr" and st["pushed"] is None:
        return reject(st, path, "report", "Push fehlt ('pushed'): Bericht gesperrt.")
    if o in ("merge", "discard") and (st["cleanup"] is None or not st["cleanup"]["done"]):
        return reject(st, path, "report", "Bereinigung fehlt oder ist offen ('cleanup'): Bericht gesperrt.")
    if o == "merge" and (st["merged"] is None or not st["merged"]["ok"]):
        return reject(st, path, "report", "Merge-Ergebnis nicht gruen: Bericht gesperrt.")
    if not summary:
        return reject(st, path, "report", "Ergebnis benennen (--summary).")
    st["outcome"] = "reported"
    log(st, "report", True, summary)
    save(path, st)
    d = dict(st["detect"], wt=clean(st["detect"]["wt"]))
    if o == "keep":
        print(f"Branch {d['branch'] or '(detached)'} bleibt unveraendert. Worktree erhalten: {d['wt']}. {summary}")
    elif o == "pr":
        print(f"PR gegen {st['base']}: {clean(st['pushed']['url'])}. Worktree erhalten: {d['wt']}. {summary}")
    elif o == "merge":
        print(f"In {st['base']} zusammengefuehrt ({st['merged']['tests']} Tests gruen), Worktree {st['cleanup']['worktree']}, Branch-Loeschung {st['cleanup']['branch']}. {summary}")
    else:
        print(f"Verworfen: Branch {d['branch']}, Worktree {st['cleanup']['worktree']}, Branch-Loeschung {st['cleanup']['branch']}. {summary}")
    return 0

def cmd_abort(st, a, path):
    reason = join(a.reason)
    if not reason:
        return reject(st, path, "abort", "Grund benennen (--reason).")
    st["outcome"] = "aborted"
    log(st, "abort", True, reason)
    save(path, st)
    print("Abgebrochen: " + reason + ". Das Gate hat nichts geloescht, Branch und Worktree bleiben, wie sie sind.")
    return 0

def cmd_check(st, a, path):
    p, c = [], st["choice"]
    if st["detect"] is None:
        p.append("Umgebung (detect) fehlt.")
    elif st["tests"] is None or not st["tests"]["ok"]:
        p.append("Gruene Tests (tests) fehlen.")
    elif st["base"] is None:
        p.append("Basis-Branch (base) unbestaetigt.")
    elif st["menu"] is None:
        p.append("Menue (menu) nicht gezeigt.")
    elif c is None:
        p.append("Entscheidung von Sir (choose) fehlt.")
    else:
        o = c["option"]
        if o == "merge" and (st["merged"] is None or not st["merged"]["ok"]):
            p.append("Merge-Ergebnis (merged) fehlt oder ist rot.")
        if o == "pr" and st["pushed"] is None:
            p.append("Push (pushed) fehlt.")
        if o in ("merge", "discard") and (st["cleanup"] is None or not st["cleanup"]["done"]):
            p.append("Bereinigung (cleanup) fehlt oder ist offen.")
        if st["outcome"] is None:
            p.append("Bericht (report) noch nicht abgegeben.")
    if st["outcome"] == "aborted":
        p.append("Ablauf abgebrochen.")
    if p:
        print("CHECK FAIL")
        for x in p:
            print("  - " + x)
        return 1
    print("CHECK PASS: Tests gruen, Basis bestaetigt, Entscheidung von Sir, Ausfuehrung und Bereinigung belegt, Bericht abgegeben.")
    return 0

def cmd_status(st, a, path):
    t, m, cl = st["tests"], st["merged"], st["cleanup"]
    print(f"kind={st['detect']['kind'] if st['detect'] else None} tests={'-' if t is None else ('ok' if t['ok'] else 'rot')} base={st['base']} "
          f"menu={st['menu'] is not None} choice={st['choice']['option'] if st['choice'] else None} merged={'-' if m is None else ('ok' if m['ok'] else 'rot')} "
          f"pushed={st['pushed'] is not None} cleanup={'-' if cl is None else ('fertig' if cl['done'] else 'offen')} outcome={st['outcome']}")
    return 0

def commands(sub):
    s = sub.add_parser("detect")
    s.add_argument("--git-dir", required=True); s.add_argument("--git-common-dir", required=True)
    s.add_argument("--branch", required=True); s.add_argument("--worktree-path", required=True); s.add_argument("--main-root", required=True)
    t = sub.add_parser("tests")
    t.add_argument("--exit", type=num, required=True); t.add_argument("--tests", type=num, required=True); t.add_argument("--failures", type=num, required=True)
    t.add_argument("--head", required=True); t.add_argument("--dirty", choices=["yes", "no"], required=True)
    b = sub.add_parser("base")
    b.add_argument("name"); b.add_argument("--confirmed", choices=["yes", "no"], required=True)
    m = sub.add_parser("menu")
    m.add_argument("--head", required=True); m.add_argument("--dirty", choices=["yes", "no"], required=True)
    c = sub.add_parser("choose")
    c.add_argument("--option", choices=list(OPTIONS), required=True); c.add_argument("--quote", nargs="+", required=True); c.add_argument("--confirm")
    g = sub.add_parser("merged")
    g.add_argument("--on-branch", required=True); g.add_argument("--contains", choices=["yes", "no"], required=True)
    g.add_argument("--exit", type=num, required=True); g.add_argument("--tests", type=num, required=True); g.add_argument("--failures", type=num, required=True)
    g.add_argument("--head", required=True)
    p = sub.add_parser("pushed")
    p.add_argument("--exit", type=num, required=True); p.add_argument("--url", required=True); p.add_argument("--remote-branch", default="")
    p.add_argument("--force", choices=["yes", "no"], default="no"); p.add_argument("--quote", nargs="+", default=[])
    f = sub.add_parser("decide-files")
    f.add_argument("--choice", choices=["commit", "move", "delete"], required=True); f.add_argument("--quote", nargs="+", required=True)
    k = sub.add_parser("cleanup")
    k.add_argument("--worktree", choices=["none", "removed", "left", "refused"], required=True)
    k.add_argument("--branch-delete", choices=["none", "d", "D"], required=True); k.add_argument("--force", choices=["yes", "no"], default="no")
    sub.add_parser("report").add_argument("--summary", nargs="+", required=True)
    sub.add_parser("abort").add_argument("--reason", nargs="+", required=True)
    for n in ("check", "status"):
        sub.add_parser(n)

HANDLERS = {"detect": cmd_detect, "tests": cmd_tests, "base": cmd_base, "menu": cmd_menu, "choose": cmd_choose, "merged": cmd_merged,
            "pushed": cmd_pushed, "decide-files": cmd_decide_files, "cleanup": cmd_cleanup, "report": cmd_report, "abort": cmd_abort,
            "check": cmd_check, "status": cmd_status}

def reset_guard(cur):
    if cur["outcome"] is None and cur["choice"] is not None:
        return "Ablauf laeuft (Entscheidung " + cur["choice"]["option"] + "): reset wuerde sie verwerfen, nur mit 'reset --force'."
    return None

def main(argv=None):
    return run_gate(argv, "branchfinish_gate.py", DEFAULT_STATE, commands, HANDLERS, empty, valid, before=before, reset_guard=reset_guard)

if __name__ == "__main__":
    sys.exit(main())
