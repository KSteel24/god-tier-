#!/usr/bin/env python3
"""Design-Gate. 'scan' prueft Frontend-Dateien (.css .scss .tsx .jsx .vue .svelte .html) deterministisch: R5.1 Animation
auf Layout-Eigenschaften, R5.2 Animation ohne prefers-reduced-motion, R5.3 externe Assets, R5.0 nicht pruefbare Datei.
'concept' zeichnet die Pruefsumme von DESIGN_SPEC.md auf und lehnt Code ab, der weder im Git-Index noch im letzten
bestandenen 'check' steht. 'check' verlangt das unveraenderte Konzept und null Befunde. Kein Netz, keine Fremdprozesse.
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

import hashlib, html, struct
from typing import NamedTuple

DEFAULT_STATE = ""
MAX_BYTES = 2 * 1024 * 1024
MAX_VAR_DEPTH = 5
MAX_READINGS = 64
MAX_LISTED = 200
SUFFIXES = {".css", ".scss", ".tsx", ".jsx", ".vue", ".svelte", ".html"}
SKIPPED = {".git", "node_modules", "dist", "build", ".next", "vendor", ".cache", ".turbo", ".nuxt", ".svelte-kit",
           ".venv", "venv", "__pycache__", "coverage"}
BANNED = re.compile(r"(?:(?:min|max)-)?(?:width|height|inline-size|block-size)|top|left|right|bottom|(?:margin|inset)(?:-[a-z-]+)?")
KEYWORDS = {"ease", "ease-in", "ease-out", "ease-in-out", "linear", "step-start", "step-end", "normal", "allow-discrete"}
CSS_TOKEN = r""""(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?|url\(\s*[^"'()\s][^)]*\)|/\*.*?(?:\*/|\Z)"""
SPEC = "DESIGN_SPEC.md"
SECTIONS = ("## Design-Tokens", "## Typo-Skala", "## Referenz-Komponente")
EMPTY_WORDS = {"todo", "tbd", "tba", "xxx", "platzhalter", "folgt", "lorem", "ipsum"}
MARKUP = {".html", ".vue", ".svelte"}
JSX = {".jsx", ".tsx"}


class Finding(NamedTuple):
    path: str
    line: int
    rule: str
    text: str


def walk(root):
    """Alle Frontend-Dateien unter root als relative Pfade, samt verlinkter Ordner (nicht pruefbar)."""
    found = []

    def unreadable(error):
        raise error
    for base, dirs, files in os.walk(root, onerror=unreadable):
        dirs[:] = [d for d in dirs if d not in SKIPPED]
        names = [f for f in files if Path(f).suffix.lower() in SUFFIXES]
        names += [d for d in dirs if os.path.islink(os.path.join(base, d))]
        found += [Path(base, n).relative_to(root).as_posix() for n in names]
    return sorted(found)


def read_source(path):
    """Inhalt einer regulaeren Datei bis MAX_BYTES, sonst (None, Grund)."""
    if path.is_symlink() or not path.is_file():
        return None, "keine regulaere Datei (fehlt, Symlink oder Sonderdatei)"
    try:
        if path.stat().st_size > MAX_BYTES:
            return None, "groesser als 2 MB"
        return path.read_bytes(), ""
    except OSError:
        return None, "unlesbar"


def blank(text):
    return re.sub(r"[^\n]", " ", text)


def line_at(text, offset):
    return text.count("\n", 0, offset) + 1


def unescape_css(text):
    def one(m):
        if m.group(1) is None:
            return m.group(2)
        code = int(m.group(1), 16)
        return chr(code) if 0 < code <= 0x10FFFF else "\ufffd"
    return re.sub(r"\\([0-9a-fA-F]{1,6})[ \t]?|\\([^\n])", one, text)


def css_clean(text, line_comments=False):
    """Leert Kommentare, ohne Zeichenketten, url(...) oder Zeilennummern anzutasten."""
    pattern = CSS_TOKEN + (r"|(?<!:)//[^\n]*" if line_comments else "")
    return re.sub(pattern, lambda m: blank(m[0]) if m[0].startswith(("/*", "//")) else m[0], text, flags=re.S)


def css_decls(text, first_line=1):
    """Deklarationen als (Zeile, Eigenschaft, Wert, Blockstapel) aus kommentarfreiem CSS."""
    out, stack, start, depth, i = [], [], 0, 0, 0
    counted, line = 0, first_line

    def emit(end):
        nonlocal counted, line
        seg = text[start:end]
        if ":" in seg:
            prop, value = seg.split(":", 1)
            prop = unescape_css(prop).strip()
            if not prop.startswith("--"):
                prop = re.sub(r"^-(?:webkit|moz|ms|o)-", "", prop.lower())
            at = start + len(seg) - len(seg.lstrip())
            line, counted = line + text.count("\n", counted, at), at
            out.append((line, prop, unescape_css(value).strip(), tuple(stack)))

    while i < len(text):
        c = text[i]
        if c in "\"'":
            m = re.compile(c + r"(?:\\.|[^\\\n" + c + "])*" + c + "?", re.S).match(text, i)
            i = m.end()
            continue
        if text.startswith("#{", i):
            i = text.find("}", i) + 1 or len(text)
            continue
        if c == "(":
            depth += 1
        elif c == ")":
            depth = max(0, depth - 1)
        elif c == "{":
            stack.append(unescape_css(text[start:i]).strip().lower())
            start, depth = i + 1, 0
        elif c == "}" or (c == ";" and depth == 0):
            emit(i)
            if c == "}" and stack:
                stack.pop()
            start, depth = i + 1, 0
        i += 1
    emit(len(text))
    return out


def closing(text, i):
    """Index der schliessenden Klammer zur oeffnenden bei i, Zeichenketten uebersprungen, sonst Textende."""
    depth, quote = 0, ""
    while i < len(text):
        c = text[i]
        if quote:
            if c == "\\":
                i += 1
            elif c == quote:
                quote = ""
        elif c in "\"'`":
            quote = c
        elif c in "([{":
            depth += 1
        elif c in ")]}":
            depth -= 1
            if depth == 0:
                return i
        i += 1
    return len(text)


def string_end(text, i):
    """Ende der Zeichenkette ab i, -1 wenn sie nicht schliesst (dann ist das Zeichen nur Text)."""
    quote, j = text[i], i + 1
    while j < len(text):
        if text[j] == "\\":
            j += 2
            continue
        if text[j] == quote:
            return j
        if quote == "`" and text.startswith("${", j):
            j = closing(text, j + 1)
        elif quote != "`" and text[j] == "\n":
            return -1
        j += 1
    return -1


def js_split(text):
    """(Code ohne Kommentare, Maske ohne Zeichenketteninhalte, Template-Literale als (Versatz, Inhalt))."""
    code, mask, templates, i, prev = list(text), list(text), [], 0, ""
    while i < len(text):
        c, end = text[i], -1
        before = text[i - 1] if i else ""
        if text.startswith("//", i) and before not in (":", ">"):
            end = text.find("\n", i)
            end = len(text) if end < 0 else end
            code[i:end] = mask[i:end] = blank(text[i:end])
            i = end
            continue
        if text.startswith("/*", i) and not (before.isalnum() or before in "_.") and text.find("*/", i + 2) >= 0:
            end = text.find("*/", i + 2) + 2
            code[i:end] = mask[i:end] = blank(text[i:end])
            i = end
            continue
        if c == "`" or (c in "\"'" and not (before.isalnum() or before == "_")):
            end = string_end(text, i)
            if end >= 0 and c == "`":
                body = text[i + 1:end]
                for m in reversed([m for m in re.finditer(r"\$\{", body)]):
                    stop = closing(body, m.end() - 1)
                    body = body[:m.start()] + blank(body[m.start():stop + 1]) + body[stop + 1:]
                templates.append((i + 1, body))
        elif c == "/" and (prev == "" or prev in "(,=:[!&|?;{") and text[i + 1:i + 2] != ">":
            m = re.compile(r"/(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n\[])+(?<!<)/(?!>)").match(text, i)
            end = m.end() - 1 if m else -1
        if end >= 0:
            mask[i + 1:end] = blank(text[i + 1:end])
            i, prev = end + 1, c
            continue
        if not c.isspace():
            prev = c
        i += 1
    return "".join(code), "".join(mask), templates


def tags(text, struct):
    """(Tagname, [(Attribut, Wert, Art, Versatz)]) je Tag. 'struct' dient nur der Klammersuche."""
    for m in re.finditer(r"<([A-Za-z][\w.:-]*)", text):
        attrs, i = [], m.end()
        while i < len(text):
            gap = re.compile(r"[\s/]*").match(text, i)
            i = gap.end()
            if i >= len(text) or text[i] in "<>":
                break
            if text[i] == "{":
                i = closing(struct if struct[i] == "{" else text, i) + 1
                continue
            name = re.compile(r"""[^\s"'<>/={}]+""").match(text, i)
            if not name:
                i += 1
                continue
            i = name.end()
            eq = re.compile(r"\s*=\s*").match(text, i)
            if not eq:
                continue
            i = eq.end()
            if text[i:i + 1] in ('"', "'"):
                end = text.find(text[i], i + 1)
                if end < 0:
                    break
                attrs.append((name[0], text[i + 1:end], "str", i + 1))
                i = end + 1
            elif text[i:i + 1] == "{":
                end = closing(struct if struct[i] == "{" else text, i)
                attrs.append((name[0], text[i + 1:end], "expr", i + 1))
                i = end + 1
            else:
                bare = re.compile(r"[^\s>]*").match(text, i)
                attrs.append((name[0], bare[0], "str", i))
                i = bare.end()
        yield m[1], attrs


def blocks(text, tag):
    """(Versatz, Inhalt) aller <tag>-Bloecke."""
    rx = r"<" + tag + r"\b[^>]*(?<!/)>(.*?)(?:</" + tag + r"\s*>|\Z)"
    return [(m.start(1), m[1]) for m in re.finditer(rx, text, re.S | re.I)]


def object_keys(code, mask):
    """(Versatz, Schluessel in CSS-Schreibweise) aller Objektliterale eines Ausdrucks."""
    stack, expecting, i = [], False, 0
    while i < len(mask):
        c = mask[i]
        if expecting and not c.isspace():
            expecting = False
            m = re.compile(r"""(?:\[\s*)?(?:(["'])([^"'\n]*)\1|([A-Za-z_$][\w$]*))(?:\s*\])?(?=\s*(?:[:,}]|$))""").match(code, i)
            if m:
                yield i, re.sub(r"(?<!^)(?=[A-Z])", "-", m[2] if m[1] else m[3]).lower()
                i = m.end()
                continue
        if c in "{[(":
            stack.append(c)
            expecting = c == "{"
        elif c in "}])" and stack:
            stack.pop()
        elif c == ",":
            expecting = bool(stack) and stack[-1] == "{"
        i += 1


def arguments(mask, start, end):
    """(Anfang, Ende) der obersten Argumente zwischen start und end."""
    depth, at = 0, start
    for i in range(start, end):
        if mask[i] in "([{":
            depth += 1
        elif mask[i] in ")]}":
            depth -= 1
        elif mask[i] == "," and depth == 0:
            yield at, i
            at = i + 1
    yield at, end


def js_scan(text, offset, code, mask, out):
    """Aufrufe von .animate und GSAP sowie transition-Zeichenketten in Objekten."""
    for m in re.finditer(r"""(?<![\w-])["']?(?:Webkit|Moz|ms|O)?[tT]ransition(?:Property)?["']?\s*(:)\s*(["'`])((?:\\.|(?!\2)[^\\\n])*)\2""", code):
        if mask[m.start(1)] == ":":
            out.decls.append((line_at(text, offset + m.start()), "transition", m[3], ()))
    calls = r"\.\s*(animate)\s*\(" + (r"|(?<!\bArray)\.\s*(to|from|fromTo)\s*\(" if re.search(r"\bgsap\b", code) else "")
    for m in re.finditer(calls, mask):
        end = closing(mask, m.end() - 1)
        out.anims.append(line_at(text, offset + m.start()))
        args = list(arguments(mask, m.end(), end))
        for a, b in args if m[1] else args[1:]:
            motion_keys(text, offset + a, code[a:b], mask[a:b], out)


def motion_keys(text, offset, code, mask, out):
    for at, key in object_keys(code, mask):
        if BANNED.fullmatch(key):
            out.moving.append((line_at(text, offset + at), "JS animiert " + key))


def js_guarded(code, mask):
    """useReducedMotion-Aufruf oder matchMedia samt Zeichenkette mit reduced-motion."""
    if re.search(r"\buseReducedMotion\s*\(", mask):
        return True
    return bool(re.search(r"\bmatchMedia\s*\(", mask) and re.search(r"""["'`][^"'`\n]*reduced-motion""", code))


def css_guarded(decls):
    return any(s.startswith("@media") and "prefers-reduced-motion" in s for d in decls for s in d[3])


def external(address):
    address = re.sub(r"[\x00-\x20]+", "", address).lower().replace("\\", "/")
    return address.startswith(("http:", "https:", "//"))


def candidates(attr, address):
    """Einzeladressen eines Attributwerts; srcset ist eine Liste, data:-Adressen enthalten selbst Kommas."""
    if attr != "srcset":
        return [address]
    words = [w.strip(",") for w in re.sub(r"[\t\r\n]", "", address).split()]
    return [p for w in words for p in ([w] if w.lower().startswith("data:") else w.split(","))]


def css_assets(text, first_line=1):
    """(Zeile, Befund) fuer externe url(...) und @import, roh und mit aufgeloesten CSS-Escapes."""
    found = set()
    for chunk in (text, unescape_css(text)):
        for m in re.finditer(r"""(?<![\w.$-])(?<!new )url\(\s*(?:"([^"]*)"|'([^']*)'|([^"')\s]*))""", chunk, re.I):
            if external(m[1] or m[2] or m[3] or ""):
                found.add((first_line + chunk.count("\n", 0, m.start()), "externes url(...)"))
        for m in re.finditer(r"@(?:import|use|forward)\s+([^;{}]*)", chunk, re.I):
            if any(external(x) for x in re.findall(r"""["']([^"']*)["']""", m[1])):
                found.add((first_line + chunk.count("\n", 0, m.start()), "externes @import"))
    return found


def tag_assets(text, mask, markup):
    """(Zeile, Befund) fuer externe src, href und srcset; frei ist nur href am Element a."""
    for tag, attrs in tags(text, mask):
        for attr, value, kind, offset in attrs:
            bound = re.match(r"(?::|v-bind:)", attr)
            plain = attr[bound.end():].lower() if bound else attr.lower()
            if plain not in ("src", "href", "srcset", "xlink:href"):
                continue
            if plain.endswith("href") and (tag.lower() if markup else tag) == "a":
                continue
            values = [value] if kind == "str" and not bound else [m[2] for m in re.finditer(r"""(["'`])((?:\\.|(?!\1).)*)\1""", value, re.S)]
            if any(external(x) for v in values for x in candidates(plain, html.unescape(v))):
                yield line_at(text, offset), "externe Adresse in " + plain


class Source:
    def __init__(self):
        self.decls, self.moving, self.anims, self.guarded, self.assets = [], [], [], False, set()


def collect(name, text):
    """CSS-Deklarationen, JS-Befunde und Animationsstellen einer Datei."""
    suffix = Path(name).suffix.lower()
    out = Source()
    if suffix in (".css", ".scss"):
        out.decls = css_decls(css_clean(text, suffix == ".scss"))
        out.guarded = css_guarded(out.decls)
        out.assets = css_assets(css_clean(text, suffix == ".scss"))
        return out
    if suffix in JSX:
        code, mask, templates = js_split(text)
        scripts = [(0, code, mask, templates)]
    else:
        code = mask = text
        scripts = [(at, *js_split(body)) for at, body in blocks(text, "script")]
        for at, body in blocks(text, "style"):
            out.decls += css_decls(css_clean(body, True), line_at(text, at))
    for at, script, masked, templates in scripts:
        js_scan(text, at, script, masked, out)
        out.guarded = out.guarded or js_guarded(script, masked)
        for offset, body in templates:
            out.decls += css_decls(css_clean(body, True), line_at(text, at + offset))
    # Adressen aus dem Rohtext: ein vermeintlicher Kommentar im Fliesstext darf nichts verstecken
    out.assets = css_assets(text) | set(tag_assets(text, mask, suffix in MARKUP))
    for _, attrs in tags(code, mask):
        for attr, value, kind, offset in attrs:
            bound = re.match(r"(?::|v-bind:)", attr)
            plain = attr[bound.end():].lower() if bound else attr.lower()
            if plain == "style" and kind == "str" and not bound:
                style = css_clean("x{" + html.unescape(value) + "}")
                out.decls += css_decls(style, line_at(text, offset))
                out.assets |= css_assets(style, line_at(text, offset))
                continue
            motion = plain in ("animate", "exit") or plain.startswith("while")
            if motion:
                out.anims.append(line_at(text, offset))
            if kind == "expr" or bound:
                inner, masked = (value, mask[offset:offset + len(value)]) if kind == "expr" else js_split(value)[:2]
                if motion:
                    motion_keys(text, offset, inner, masked, out)
                elif plain == "style" and bound:
                    js_scan(text, offset, inner, masked, out)
    visible = text
    if suffix in MARKUP:
        visible = re.sub(r"<!--.*?(?:-->|\Z)", lambda m: blank(m[0]), text, flags=re.S)
    # Abschalter im HTML-Kommentar zaehlen nicht, Befunde darin schon (im Zweifel streng)
    out.guarded = collect(name, visible).guarded if visible != text else out.guarded or css_guarded(out.decls)
    return out


def shape(value):
    """Zeiten und Kurven vereinheitlichen, damit gleichartige var()-Werte nur einmal zaehlen."""
    value = re.sub(r"(?:cubic-bezier|steps|linear)\((?:[^()]|\([^()]*\))*\)", "ease", value)
    return re.sub(r"(?<![\w.-])\d*\.?\d+m?s\b", "1s", value).strip()


def expand(value, variables, cache, depth=0):
    """(Lesarten eines Werts nach var()-Aufloesung, gekuerzt?); Unaufloesbares wird zu '$'."""
    readings, cut, rest = [""], False, value
    while True:
        m = re.search(r"(?<![\w-])var\(", rest, re.I)
        if not m:
            return [r + rest for r in readings], cut
        end = closing(rest, m.end() - 1)
        name, comma, fallback = rest[m.end():end].partition(",")
        heads, short = var_readings(name.strip(), fallback if comma else None, variables, cache, depth)
        readings = list(dict.fromkeys(r + rest[:m.start()] + h for r in readings for h in heads))
        cut = cut or short or len(readings) > MAX_READINGS
        readings, rest = readings[:MAX_READINGS], rest[end + 1:]


def var_readings(name, fallback, variables, cache, depth):
    known = variables.get(name) or ([] if fallback is None else [fallback])
    if depth >= MAX_VAR_DEPTH or not known:
        return ["$"], False
    key = (name, fallback, depth)
    if key not in cache:
        heads, cut = {}, False
        for value in sorted(known):
            readings, short = expand(value, variables, cache, depth + 1)
            heads.update(dict.fromkeys(shape(r) for r in readings))
            cut = cut or short
        cache[key] = (list(heads)[:MAX_READINGS], cut or len(heads) > MAX_READINGS)
    return cache[key]


def split_list(value):
    return [p for p in re.split(r",(?![^(]*\))", value) if p.strip()]


def moved(value):
    """Verbotene Eigenschaften, die eine transition- oder transition-property-Angabe animiert."""
    found = []
    for item in split_list(value.lower().replace("!important", " ")):
        words = item.split()
        names = [w for w in words if re.fullmatch(r"-?-?[a-z_][a-z0-9_-]*", w) and w not in KEYWORDS]
        if not names and "$" not in item and "#{" not in item:
            names = ["all"]
        found += [n for n in names if n == "all" or BANNED.fullmatch(n)]
    return found


def judge(decls, variables, cache):
    """(Befunde R5.1, Zeilen mit Animation) aus CSS-Deklarationen."""
    found, anims = [], []
    for line, prop, value, stack in decls:
        if any(re.match(r"@(?:-[a-z]+-)?keyframes\b", s) for s in stack):
            anims.append(line)
            if BANNED.fullmatch(prop.lower()):
                found.append((line, "Keyframes animieren " + prop.lower()))
        if prop in ("transition", "transition-property", "transition-duration", "animation", "animation-name"):
            if value.lower().split()[:1] != ["none"]:
                anims.append(line)
        if prop in ("transition", "transition-property"):
            readings, cut = expand(value, variables, cache)
            if cut:
                found.append((line, "Transition mit zu vielen var()-Varianten, nicht pruefbar"))
            for reading in readings:
                found += [(line, "Transition auf " + n) for n in moved(reading)]
    return found, anims


def scan_tree(root):
    root = Path(root)
    files, found, sources = walk(root), [], []
    for name in files:
        data, why = read_source(root / name)
        if data is not None and b"\0" in data:
            data, why = None, "Nullbytes (binaer oder UTF-16): nicht pruefbar"
        if data is None:
            found.append(Finding(name, 1, "R5.0", why))
        else:
            sources.append((name, collect(name, data.decode("utf-8", "replace"))))
    variables = {}
    for _, source in sources:
        for _, prop, value, _ in source.decls:
            if prop.startswith("--"):
                variables.setdefault(prop, set()).add(value)
    anims, guarded, cache = [], False, {}
    for name, source in sources:
        moving, lines = judge(source.decls, variables, cache)
        moving += source.moving
        guarded = guarded or source.guarded
        anims += [(name, line) for line in lines + source.anims]
        found += [Finding(name, line, "R5.1", text) for line, text in moving]
        found += [Finding(name, line, "R5.3", text) for line, text in source.assets]
    if anims and not guarded:
        name, line = min(anims)
        found.append(Finding(name, line, "R5.2", "Animation ohne prefers-reduced-motion"))
    return files, sorted(set(found))


def spec_errors(text):
    """Maengel eines Konzepts: jeder Pflichtabschnitt genau einmal und mit Inhalt."""
    sections, current, fence, comment = {}, None, "", False
    for line in text.splitlines():
        if fence:
            if line.strip().startswith(fence):
                fence = ""
            elif current:
                sections[current][-1].append(line)
            continue
        kept, rest = "", line
        while rest:
            before, mark, rest = rest.partition("-->" if comment else "<!--")
            kept += "" if comment else before
            comment = not mark if comment else bool(mark)
        opened = re.match(r" {0,3}(```|~~~)", kept)
        if opened:
            fence = opened[1]
        elif re.match(r"#{1,2}\s", kept):
            current = kept.rstrip() if kept.rstrip() in SECTIONS else None
            if current:
                sections.setdefault(current, []).append([])
        elif current and not kept.startswith("#"):
            sections[current][-1].append(kept)
    errors = []
    for title in SECTIONS:
        bodies = sections.get(title, [])
        words = re.findall(r"\w+", " ".join(bodies[0])) if bodies else []
        if len(bodies) != 1:
            errors.append(title + (" fehlt" if not bodies else " steht mehrfach da"))
        elif not any(w.lower() not in EMPTY_WORDS and w.strip("_") for w in words):
            errors.append(title + " ist leer")
    return errors


def read_spec(root):
    """(SHA-256 des Konzepts, Maengel)."""
    data, why = read_source(root / SPEC)
    if data is None:
        return "", [SPEC + ": " + why]
    return hashlib.sha256(data).hexdigest(), spec_errors(data.decode("utf-8", "replace"))


def git_top(root):
    """(Arbeitsbaum, Git-Ordner) ab root aufwaerts; .git darf eine 'gitdir:'-Datei sein (Worktree)."""
    for top in (root, *root.parents):
        dot = top / ".git"
        if dot.is_dir():
            return top, dot
        if dot.is_file():
            head, mark, target = dot.read_text(encoding="utf-8").strip().partition("gitdir: ")
            return (top, top / target) if mark and not head else None
    return None


def git_index(root):
    """Pfad (relativ zu root) -> Blob-SHA-1 aus dem Index (Format 2 und 3), None wenn er nicht sicher lesbar ist."""
    try:
        root = Path(root).resolve()
        found = git_top(root)
        if found is None:
            return None
        data = (found[1] / "index").read_bytes()
        if data[:4] != b"DIRC" or hashlib.sha1(data[:-20]).digest() != data[-20:]:
            return None
        version, count = struct.unpack_from(">II", data, 4)
        if version not in (2, 3):
            return None
        prefix = root.relative_to(found[0]).as_posix()
        prefix = "" if prefix == "." else prefix + "/"
        entries, pos, end = {}, 12, len(data) - 20
        for _ in range(count):
            mode, sha, flags = struct.unpack_from(">I", data, pos + 24)[0], data[pos + 40:pos + 60], struct.unpack_from(">H", data, pos + 60)[0]
            head = 64 if flags & 0x4000 else 62
            nul = data.index(b"\0", pos + head, end)
            name = data[pos + head:nul].decode("utf-8", "surrogateescape")
            pos += (nul - pos + 8) // 8 * 8
            if not flags & 0x3000 and mode >> 12 == 0o10 and name.startswith(prefix):
                entries[name[len(prefix):]] = sha.hex()
        while pos + 8 <= end:
            if data[pos:pos + 4] == b"link":
                return None
            pos += 8 + struct.unpack_from(">I", data, pos + 4)[0]
        return entries if pos == end else None
    except (OSError, ValueError, struct.error):
        return None


def unproven(root, accepted):
    """Frontend-Dateien, deren Inhalt weder im Git-Index noch im letzten bestandenen check steht."""
    root = Path(root)
    index = git_index(root) or {}
    missing = []
    for name in walk(root):
        path = root / name
        try:
            data = path.read_bytes() if path.is_file() and not path.is_symlink() else None
        except OSError:
            data = None
        if data is not None:
            if accepted.get(name) == hashlib.sha256(data).hexdigest():
                continue
            blobs = [hashlib.sha1(b"blob %d\0" % len(d) + d).hexdigest() for d in (data, data.replace(b"\r\n", b"\n"))]
            if index.get(name) in blobs:
                continue
        missing.append(name)
    return missing


def empty():
    return {"concept": None, "accepted": {}, "events": []}


def is_sha(v):
    return isinstance(v, str) and re.fullmatch(r"[0-9a-f]{64}", v) is not None


def valid(st):
    if not (isinstance(st, dict) and set(empty()) <= set(st) and isinstance(st["accepted"], dict)):
        return False
    c = st["concept"]
    if not (c is None or (isinstance(c, dict) and is_sha(c.get("sha")) and isinstance(c.get("files"), list)
                          and all(isinstance(f, str) for f in c["files"]))):
        return False
    return all(is_sha(v) for v in st["accepted"].values())


def commands(sub):
    for name in ("concept", "check"):
        sub.add_parser(name).add_argument("--label", default="")
    sub.add_parser("scan")
    sub.add_parser("status")


def global_options(ap):
    ap.add_argument("--root", default=".")


def post_parse(ap, a):
    if not Path(a.root).is_dir():
        ap.error("Wurzel fehlt: " + clean(a.root)[:80])
    a.state = a.state or str(Path(a.root) / ".design-state.json")


def cmd_concept(st, a, path):
    root = Path(a.root)
    sha, errors = read_spec(root)
    if errors:
        return reject(st, path, "concept", clean("Konzept unvollstaendig: " + "; ".join(errors)))
    missing = unproven(root, st["accepted"])
    if missing:
        return reject(st, path, "concept", clean("Code vor Konzept, weder im Git-Index noch in einem bestandenen check: " + ", ".join(missing)))
    files = walk(root)
    st["concept"] = {"sha": sha, "files": files}
    log(st, "concept", True, clean(f"sha={sha[:12]} label={a.label}"))
    save(path, st)
    for name in files[:50]:
        print("Bestand: " + clean(name))
    print(f"KONZEPT aufgezeichnet, {len(files)} Frontend-Datei(en) im Bestand.")
    return 0


def report(root):
    files, found = scan_tree(root)
    if not files:
        raise StateError("Keine Frontend-Dateien unter " + clean(root)[:80] + ": nichts geprueft.")
    for f in found[:MAX_LISTED]:
        print(f"{clean(f.path)}:{f.line} {f.rule} {clean(f.text)}")
    if len(found) > MAX_LISTED:
        print(f"... {len(found) - MAX_LISTED} weitere Befunde")
    return files, found


def cmd_scan(st, a, path):
    files, found = report(Path(a.root))
    print(f"SCAN: {len(files)} Datei(en), {len(found)} Befund(e). Konzept nicht geprueft.")
    return 1 if found else 0


def cmd_check(st, a, path):
    root, concept = Path(a.root), st["concept"]
    if concept is None:
        return reject(st, path, "check", "Kein Konzept aufgezeichnet. Erst 'concept' ausfuehren.")
    sha, errors = read_spec(root)
    if errors:
        return reject(st, path, "check", clean("Konzept unvollstaendig: " + "; ".join(errors)))
    if sha != concept["sha"]:
        return reject(st, path, "check", SPEC + " wurde seit 'concept' geaendert. Erneut 'concept' ausfuehren.")
    # Belege vor der Pruefung bilden: eine spaetere Aenderung gilt dann als ungeprueft
    proofs = {}
    for name in walk(root):
        data = read_source(root / name)[0]
        if data is not None:
            proofs[name] = hashlib.sha256(data).hexdigest()
    files, found = report(root)
    if found:
        return reject(st, path, "check", f"{len(found)} Befund(e). Beheben, dann erneut 'check'.")
    st["accepted"] = proofs
    log(st, "check", True, clean(f"files={len(files)} label={a.label}"))
    save(path, st)
    print(f"BESTANDEN: {len(files)} Datei(en), Konzept unveraendert.")
    return 0


def cmd_status(st, a, path):
    c = st["concept"]
    print("concept=" + ("nein" if c is None else "sha=" + c["sha"][:12]) + f" accepted={len(st['accepted'])} events={len(st['events'])}")
    return 0


HANDLERS = {"concept": cmd_concept, "check": cmd_check, "scan": cmd_scan, "status": cmd_status}


def main(argv=None):
    return run_gate(argv, "design_gate.py", DEFAULT_STATE, commands, HANDLERS, empty, valid,
                    post_parse=post_parse, globals_=global_options)


if __name__ == "__main__":
    sys.exit(main())
