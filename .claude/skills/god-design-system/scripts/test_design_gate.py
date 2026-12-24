import contextlib, hashlib, io, json, os, struct, tempfile, threading, time, unittest
from pathlib import Path
from unittest import mock
import os as _os, sys as _sys
_sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
import design_gate

class Robust:
    """Gemeinsame Robustheitstests. Erwartet: self.mod, self.state, self.run_cmd(*args), self.simple(text='x'),
    self.read_cmd (Argumente eines lesenden Befehls, der den Zustand validiert), self.tmp."""
    def test_robust_corrupt_state_not_overwritten(self):
        Path(self.state).parent.mkdir(parents=True, exist_ok=True); Path(self.state).write_text("{kaputt", encoding="utf-8")
        self.assertEqual(self.simple()[0], 2); self.assertEqual(Path(self.state).read_text(encoding="utf-8"), "{kaputt")
    def test_robust_deeply_nested_state(self):
        Path(self.state).parent.mkdir(parents=True, exist_ok=True); Path(self.state).write_text("[" * 100000, encoding="utf-8")
        self.assertEqual(self.run_cmd(*self.read_cmd)[0], 2)
    def test_robust_incomplete_state(self):
        Path(self.state).parent.mkdir(parents=True, exist_ok=True); Path(self.state).write_text('{"events":[]}', encoding="utf-8")
        self.assertEqual(self.run_cmd(*self.read_cmd)[0], 2)
    def test_robust_state_without_events_is_invalid(self):
        self.simple(); s = json.loads(Path(self.state).read_text(encoding="utf-8")); s.pop("events")
        Path(self.state).write_text(json.dumps(s), encoding="utf-8"); self.assertEqual(self.run_cmd(*self.read_cmd)[0], 2)
    def test_robust_state_directory_created(self):
        self.state = str(Path(self.tmp.name) / "a" / "b" / "s.json"); self.assertEqual(self.simple()[0], 0); self.assertTrue(Path(self.state).exists())
    def test_robust_stale_lock_removed(self):
        Path(self.state).parent.mkdir(parents=True, exist_ok=True); lock = self.state + ".lock"; Path(lock).write_text("")
        old = time.time() - 8; os.utime(lock, (old, old)); self.assertEqual(self.simple()[0], 0); self.assertFalse(Path(lock).exists())
    def test_robust_fresh_lock_times_out(self):
        Path(self.state).parent.mkdir(parents=True, exist_ok=True); Path(self.state + ".lock").write_text("")
        old = self.mod.LOCK_TRIES; self.mod.LOCK_TRIES = 3
        try: rc, out = self.simple()
        finally: self.mod.LOCK_TRIES = old
        self.assertEqual(rc, 2); self.assertIn("Sperrdatei", out)
    def test_robust_reset_and_directory_path(self):
        self.simple(); self.assertEqual(self.run_cmd("reset")[0], 0); self.assertFalse(Path(self.state).exists())
        os.mkdir(self.state); self.assertEqual(self.run_cmd("reset")[0], 2)
    def test_robust_reset_of_corrupt_state_needs_force(self):
        Path(self.state).parent.mkdir(parents=True, exist_ok=True); Path(self.state).write_text("{kaputt", encoding="utf-8")
        rc, out = self.run_cmd("reset"); self.assertEqual(rc, 1); self.assertIn("--force", out); self.assertTrue(Path(self.state).exists())
        self.assertEqual(self.run_cmd("reset", "--force")[0], 0); self.assertFalse(Path(self.state).exists())
    def test_robust_reset_of_valid_json_with_events_list_works(self):
        Path(self.state).parent.mkdir(parents=True, exist_ok=True); Path(self.state).write_text('{"events": [], "kaputt": 1}', encoding="utf-8")
        self.assertEqual(self.run_cmd("reset")[0], 0); self.assertFalse(Path(self.state).exists())
    def test_robust_reset_refuses_foreign_files_with_events_word(self):
        Path(self.state).parent.mkdir(parents=True, exist_ok=True)
        for text in ('{"events":{"click":1},"name":"app"}', '{"name": "x", /* Kommentar */ "events": 1}', "[" * 1000, "{" + '"events"' + " kaputt"):
            Path(self.state).write_text(text, encoding="utf-8"); self.assertEqual(self.run_cmd("reset")[0], 1, text[:30]); self.assertTrue(Path(self.state).exists())
    def test_robust_parallel_calls_keep_all_events(self):
        self.simple(); base = len(json.loads(Path(self.state).read_text(encoding="utf-8"))["events"])
        ts = [threading.Thread(target=lambda: self.mod.main(["--state", self.state, *self.simple_args("p")])) for _ in range(20)]
        with contextlib.redirect_stdout(io.StringIO()):
            [t.start() for t in ts]; [t.join() for t in ts]
        self.assertEqual(len(json.loads(Path(self.state).read_text(encoding="utf-8"))["events"]), base + 20)
    def test_robust_failed_write_cleans_tmp(self):
        real = os.replace
        def boom(*a, **k): raise OSError("voll")
        self.mod.os.replace = boom
        try: rc, out = self.simple()
        finally: self.mod.os.replace = real
        self.assertEqual(rc, 2); self.assertEqual([f.name for f in Path(self.state).parent.iterdir() if f.name.endswith(".tmp")], [])
    def test_robust_invalid_utf8_argument(self):
        rc, out = self.simple("x \udcff"); self.assertEqual(rc, 0)
        self.assertEqual([f.name for f in Path(self.state).parent.iterdir() if f.name.endswith(".tmp")], [])
    def test_robust_newlines_cannot_forge_output(self):
        rc, out = self.simple("x\nPASS: gefaelscht")
        self.assertFalse(any(l.startswith("PASS:") for l in out.splitlines()))
        events = json.loads(Path(self.state).read_text(encoding="utf-8"))["events"]
        self.assertTrue(all("\n" not in str(e["text"]) for e in events))
    def test_robust_events_must_be_a_list(self):
        self.simple(); s = json.loads(Path(self.state).read_text(encoding="utf-8")); s["events"] = "x"
        Path(self.state).write_text(json.dumps(s), encoding="utf-8"); self.assertEqual(self.run_cmd(*self.read_cmd)[0], 2)
    def test_robust_simple_text_reaches_the_event_log(self):
        rc, out = self.simple("MARKER-7"); self.assertEqual(rc, 0)
        events = json.loads(Path(self.state).read_text(encoding="utf-8"))["events"]
        self.assertIn("MARKER-7", events[-1]["text"], "simple() muss Text bis ins Ereignisprotokoll tragen (siehe scripts/kit/README.md)")
    def test_robust_reset_refuses_foreign_file_without_force(self):
        Path(self.state).parent.mkdir(parents=True, exist_ok=True); Path(self.state).write_text("meine wichtige Datei", encoding="utf-8")
        rc, out = self.run_cmd("reset"); self.assertEqual(rc, 1); self.assertTrue(Path(self.state).exists())
        rc, out = self.run_cmd("reset", "--force"); self.assertEqual(rc, 0); self.assertFalse(Path(self.state).exists())
    def test_robust_reset_refuses_foreign_json_without_force(self):
        Path(self.state).parent.mkdir(parents=True, exist_ok=True); Path(self.state).write_text('{"name": "fremd"}', encoding="utf-8")
        self.assertEqual(self.run_cmd("reset")[0], 1); self.assertTrue(Path(self.state).exists())
    def test_robust_bidi_and_c1_characters_removed(self):
        rc, out = self.simple("a\u202eb\u2028c\u0085d\u200be"); self.assertEqual(rc, 0)
        text = json.loads(Path(self.state).read_text(encoding="utf-8"))["events"][-1]["text"]
        for ch in ("\u202e", "\u2028", "\u0085", "\u200b"):
            self.assertNotIn(ch, text); self.assertNotIn(ch, out)
    def test_robust_long_text_is_truncated(self):
        rc, out = self.simple("x" * 10000); self.assertEqual(rc, 0)
        self.assertLess(len(json.loads(Path(self.state).read_text(encoding="utf-8"))["events"][-1]["text"]), 3000)
    def test_robust_num_accepts_only_short_ascii_integers(self):
        import argparse
        self.assertEqual(self.mod.num("-12"), -12); self.assertEqual(self.mod.num("007"), 7)
        for bad in ("\u0663", "1_0", "+3", "3.0", "", "1" * 10, " 3"):
            with self.assertRaises(argparse.ArgumentTypeError): self.mod.num(bad)


U = "https:" + "//cdn.test/a"
OK = "a{color:red}\n"
SPEC = "# X\n\n## Design-Tokens\nAkzent oklch(60% 0.1 200)\n\n## Typo-Skala\n16, 20, 25\n\n## Referenz-Komponente\nButton\n"
GUARD = "@media (prefers-reduced-motion:reduce){a{transition:none}}"


def blob(data):
    return hashlib.sha1(b"blob %d\0" % len(data) + data).digest()


class Gate(Robust, unittest.TestCase):
    def setUp(self):
        self.mod = design_gate
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name) / "p"
        self.root.mkdir()
        self.state = str(Path(self.tmp.name) / "s.json")
        self.spec()
        self.read_cmd = ("--root", str(self.root), "status")

    def tearDown(self):
        self.tmp.cleanup()

    def run_cmd(self, *args):
        out = io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
            rc = design_gate.main(["--state", self.state, *args])
        return rc, out.getvalue()

    def simple_args(self, text="x"):
        return ["--root", str(self.root), "concept", "--label", text]

    def simple(self, text="x"):
        return self.run_cmd(*self.simple_args(text))

    def cmd(self, name):
        return self.run_cmd("--root", str(self.root), name)

    def write(self, name, text, base=None):
        p = (base or self.root) / name
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(text if isinstance(text, bytes) else text.encode("utf-8"))
        return p

    def spec(self, text=SPEC):
        self.write("DESIGN_SPEC.md", text)

    def code(self, text=OK):
        self.write("a.css", text)

    def code_neu(self):
        self.code("a{color:blue}\n")

    def spec_neu(self):
        self.spec(SPEC + "Karte\n")

    def flow(self, *steps):
        codes = []
        for step in steps:
            if callable(step):
                step()
            else:
                codes.append(self.cmd(step)[0])
        return tuple(codes)

    def scan(self, text, name="a.css", extra=None):
        with tempfile.TemporaryDirectory() as d:
            for n, t in {name: text, **(extra or {})}.items():
                self.write(n, t, Path(d))
            return design_gate.scan_tree(Path(d))

    def rules(self, text, name="a.css", extra=None):
        return sorted({f.rule for f in self.scan(text, name, extra)[1]})

    def st(self):
        return json.loads(Path(self.state).read_text(encoding="utf-8"))

    def index(self, files, version=2, stage=0, ext=b"", base=None, gitdir=None, cut=0, mode=0o100644, extended=False, magic=b"DIRC", broken_sum=False):
        body = magic + struct.pack(">II", version, len(files))
        for name, data in sorted(files.items()):
            raw = name.encode()
            flags = (stage << 12) | len(raw) | (0x4000 if extended else 0)
            entry = struct.pack(">10I", 0, 0, 0, 0, 0, 0, mode, 0, 0, len(data)) + blob(data) + struct.pack(">H", flags)
            if extended:
                entry += struct.pack(">H", 0)
            entry += raw
            body += entry + b"\0" * (8 - len(entry) % 8)
        body += ext
        body += bytes(20) if broken_sum else hashlib.sha1(body).digest()
        base = base or self.root
        if gitdir:
            self.write(".git", "gitdir: " + os.path.relpath(gitdir, base) + "\n", base)
        target = gitdir or base / ".git"
        target.mkdir(parents=True, exist_ok=True)
        (target / "index").write_bytes(body[:len(body) - cut])

    # R5.1 CSS
    def test_css_banned(self):
        for v in ("width 1s", "opacity 1s, margin-left 1s", "MAX-HEIGHT 1s", "all .2s", ".2s ease", "w\\69 dth 1s",
                  "min-width 1s", "inset-inline-start 1s", "block-size 1s", "bottom 1s", "right .1s cubic-bezier(0.22, 1, 0.36, 1)",
                  "200ms", "margin 0s", "opacity 1s,\n top 1s"):
            self.assertIn("R5.1", self.rules("a{transition:%s}" % v), v)
        for t in ("@keyframes k{to{top:0}}", "@-webkit-keyframes k{0%{height:0}}", "a{transition-property:left}",
                  "a{-webkit-transition:width 1s}", "a{TRANSITION-PROPERTY:opacity, Width}", "a{tr\\61nsition:width 1s}",
                  ":root{--t:width 1s}a{transition:var(--t)}", ":root{--p:width}a{transition-property:var(--p)}",
                  "a{--a:var(--b);--b:var(--c);--c:var(--d);--d:var(--e);--e:top;transition:var(--a) 1s}",
                  "a{transition:var(--nix, height) 1s}", ":root{--t:opacity}.x{--t:width}a{transition:var(--t) 1s}",
                  "a{b:c;transition:width 1s", "a{content:'/*';transition:top 1s}", "a{transition:width 1s !important}"):
            self.assertIn("R5.1", self.rules(t), t)
        self.assertIn("R5.1", self.rules("<style>a{transition:top 1s}</style>", "a.vue"))
        self.assertIn("R5.1", self.rules("<p style='transition: width 1s'></p>", "a.html"))
        self.assertIn("R5.1", self.rules("<p style='transition:&#119;idth 1s'></p>", "a.svelte"))
        self.assertIn("R5.1", self.rules("const B = styled.a`\n  color: ${c};\n  transition: height 1s;\n`", "a.tsx"))
        self.assertIn("R5.1", self.rules(".a{ .b{ transition:left 1s } // x\n}", "a.scss"))
        self.assertIn("R5.1", self.rules(".a{ #{$x}-y: 1; transition:left 1s }", "a.scss"))

    def test_js_banned(self):
        for s in ("<m.div animate={{x:1,marginTop:4}}/>", "<m.div whileHover={{width}}/>",
                  "const t=gsap.timeline(); t.fromTo(a,{x:0},{left:9})", "gsap.from(a,{'max-height':1})",
                  "el.animate([{top:0}],200)", "<p style={{transition:'height 1s'}}/>",
                  "<m.div exit={{height:0}}/>", "<m.div whileInView={open ? {width:1} : {x:0}}/>",
                  "gsap.to('.a',{duration:1, ease:'x', top:0})", "el.animate({ \"inset\": [0, 1] }, 200)",
                  "<p style={{ WebkitTransition: \"width 1s\" }}/>", "const s = { transitionProperty: 'margin' }",
                  "<p>Don't</p><m.div animate={{width:1}} title='x'/>", "const u = 'a//b'; el.animate([{top:0}],1)",
                  "const r = /['\"]/; el.animate([{top:0}],1) // '", "<p>src/*</p>\n<m.div animate={{width:1}}/>\n{/* x */}",
                  "<m.div animate={{ ...a, ['left']: 1 }}/>", "<m.div animate={{x:f(1, 2), left: 3}}/>",
                  "<m.div animate={{x:`}`, left: 3}}/>"):
            self.assertIn("R5.1", self.rules(s, "a.tsx"), s)
        self.assertIn("R5.1", self.rules("<script>gsap.to(a,{width:1})</script>", "a.html"))
        self.assertIn("R5.1", self.rules("<m.div :animate=\"{width: 1}\"/>", "a.vue"))
        self.assertIn("R5.1", self.rules("<div :style=\"{transition: 'width 1s'}\"></div>", "a.vue"))
        found = self.scan("\n\nel.animate(\n[{x:0},\n{top:0}],1)", "a.jsx")[1]
        self.assertEqual([(f.rule, f.line) for f in found], [("R5.2", 3), ("R5.1", 5)])

    def test_allowed(self):
        self.assertEqual(self.rules("/* transition:width 1s */a{width:1px;transition:none}"), [])
        self.assertNotIn("R5.1", self.rules("a{transition:transform .2s,color .2s}"))
        for t in ("a{transition:opacity .2s linear}", "a{transition:transform var(--nix) ease}", "a{transition:var(--nix)}",
                  "a{transition:clip-path 1s steps(4, end), border-top-color 1s}", "@keyframes k{to{transform:none}}",
                  "a{top:0;margin:1px;scroll-margin-top:1px}", "a{transition-duration:1s;transition-property:opacity}",
                  ":root{--t:var(--t)}a{transition:opacity var(--t)}"):
            self.assertNotIn("R5.1", self.rules(t), t)
        for s in ("Array.from({width:3})", "// gsap.to(a,{width:1})", "<img width={3}/>", "/* el.animate([{top:0}]) */",
                  "const a = \"el.animate([{top:0}])\"", "const q = x.to({width:1})", "<m.div animate={top}/>"):
            self.assertNotIn("R5.1", self.rules(s, "a.tsx"), s)
        for s in ("Array.from({width:3})", "// gsap.to(a,{width:1})", "<img width={3}/>"):
            self.assertEqual(self.rules(s, "a.tsx"), [], s)
        self.assertNotIn("R5.1", self.rules("gsap.to(a,{x:1}); Array.from({width:3})", "a.tsx"))
        self.assertNotIn("R5.1", self.rules("gsap.to({top:0},{x:1})", "a.tsx"))
        self.assertNotIn("R5.1", self.rules("<m.div animate={{x:[0, top, 1], y: f(a, left, b)}}/>", "a.tsx"))

    def test_css_details(self):
        for t in ("a{transition:1s linear}", "a{transition:opacity 1s, .2s ease}", "a{transition-property:opacity,width}",
                  "a{transition-property:top!important}", ".a{transition:width #{$d}}", "a{b:c //; transition:width 1s}",
                  "a{transition:opacity var(--d, 1s;) , top 1s}"):
            name = "a.scss" if "#{" in t else "a.css"
            self.assertIn("R5.1", self.rules(t, name), t)
        for t in ("a{transition:var(--nix) ease}", "a{transition:.2s var(--nix)}",
                  "a{transition-property:opacity!important}", "a{transition:OPACITY 1S Ease}",
                  "".join(":root{--d:%dms}" % n for n in range(1, 71)) + "a{transition:opacity var(--d)}"):
            self.assertNotIn("R5.1", self.rules(t), t[:60])
        self.assertNotIn("R5.1", self.rules(".a{ // transition: width 1s\n}", "a.scss"))
        many = "".join(":root{--p:p%d}" % n for n in range(70)) + "a{transition-property:var(--p)}"
        found = self.scan(many)[1]
        self.assertIn("nicht pr", " ".join(f.text for f in found if f.rule == "R5.1"))

    def test_js_details(self):
        for s in ("const s = css`transition: opacity ${d}s, width ${d}s;`",
                  "<p>Siehe https:" + "//a.test</p><m.div animate={{width:1}}/>",
                  "<p>Hallo, /x {el.animate([{top:0}],1)}</p>", "<p>Hallo, /x {el.animate([{top:0}],1)} <br/>"):
            self.assertIn("R5.1", self.rules(s, "a.tsx"), s)
        for s in ("const q = x.to(a,{width:1})", "gsap.to(a,{x:1}); Array.from(items,{width:3})",
                  "const a = \"transition: 'width 1s'\"", "<m.div animate={{x:[top, 1], y: f(left, 1)}}/>"):
            self.assertNotIn("R5.1", self.rules(s, "a.tsx"), s)
        self.assertNotIn("R5.1", self.rules("<div :style=\"{transition: 'opacity 1s'}\"></div>", "a.vue"))
        self.assertEqual(self.rules('<m.div animate="open"/>', "a.tsx"), ["R5.2"])
        self.assertEqual(self.rules("<img src={a ? '}' : '%s'}/>" % U, "a.svelte"), ["R5.3"])
        self.assertEqual(self.rules("<img x={/* ' */ 1} src='%s'/>" % U, "a.tsx"), ["R5.3"])
        self.assertEqual(self.rules("<a src='%s'>" % U, "a.html"), ["R5.3"])

    # R5.2
    def test_reduced_motion(self):
        a = "a{transition:opacity 1s}"
        for x in ("", "/* prefers-reduced-motion */", "@media (prefers-reduced-motion:reduce){}",
                  "@media (prefers-reduced-motion:reduce){a{}}", "a::after{content:'prefers-reduced-motion'}"):
            self.assertEqual(self.rules(a + x), ["R5.2"], x)
        self.assertEqual(self.rules(a + GUARD), [])
        self.assertEqual(self.rules("@media (prefers-reduced-motion: no-preference){a{transition:opacity 1s}}"), [])
        self.assertEqual(self.rules(a, extra={"b.css": GUARD}), [])
        self.assertEqual(self.rules(a, "b.css", {"a.css": GUARD}), [])
        self.assertEqual(self.rules(a + ".prefers-reduced-motion{color:red}"), ["R5.2"])
        for t in ("@keyframes k{to{opacity:0}}", "a{animation:k 1s}", "a{animation-name:k}"):
            self.assertEqual(self.rules(t), ["R5.2"], t)
        self.assertEqual(self.rules("a{animation:none}"), [])
        for s in ("<m.div animate={v}/>", "<m.div whileTap={{scale:.9}}/>", "el.animate([{opacity:0}],1)", "gsap.to(a,{x:1})",
                  "<p style={{transition:'opacity 1s'}}/>"):
            self.assertEqual(self.rules(s, "a.tsx"), ["R5.2"], s)
            imp = "import { useReducedMotion } from 'motion/react'\n" + s
            self.assertEqual(self.rules(imp, "a.tsx"), ["R5.2"], s)
            self.assertEqual(self.rules(imp + "\nconst r = useReducedMotion()", "a.tsx"), [], s)
        base = "el.animate([{opacity:0}],1)\n"
        self.assertEqual(self.rules(base + "matchMedia('(prefers-reduced-motion: reduce)').matches", "a.tsx"), [])
        for x in ("// useReducedMotion()", "'useReducedMotion()'", "matchMedia('(max-width: 1px)')", "const s='reduced-motion'",
                  "// matchMedia('(prefers-reduced-motion)')"):
            self.assertEqual(self.rules(base + x, "a.tsx"), ["R5.2"], x)
        self.assertEqual(self.rules("<!-- <style>" + GUARD + "</style> --><style>" + a + "</style>", "a.html"), ["R5.2"])
        self.assertEqual(self.rules("<style>" + a + GUARD + "</style>", "a.html"), [])
        found = self.scan("a{color:red}\na{transition:opacity 1s}\n@keyframes k{to{opacity:0}}", "b.css", {"c.css": a})[1]
        self.assertEqual([(f.path, f.line, f.rule) for f in found], [("b.css", 2, "R5.2")])

    # R5.3
    def test_external(self):
        for s in ("<script src=%s>" % U, "<link href='%s'>" % U, "<img src=//cdn.test/a>", "<img srcset='a 1x, %s 2x'>" % U,
                  "<img src='&#104;ttps:" + "//cdn.test/a'>", "<img src='HTTPS:" + "//cdn.test/a'>",
                  "<img src='\\\\cdn.test/a'>", "<style>@import '%s';a{background:url(//cdn.test/a)}</style>" % U,
                  "<a><img src='%s'></a>" % U, "<a-x href='%s'>" % U, "<img alt='>' src='%s'>" % U,
                  "<img src=' ht\ttps:" + "//cdn.test/a'>", "<img src='http:" + "//cdn.test/a'>",
                  "<img srcset='a.png,%s 2x'>" % U, "<use xlink:href='%s'/>" % U, "<img :src=\"'%s'\">" % U,
                  "<p style='background:url(&quot;%s&quot;)'></p>" % U, "<style>a{b:\\75rl(%s)}</style>" % U,
                  "<style>a{b:URL( \"%s\" )}</style>" % U, "<p title='<!--'></p><img src='%s'><p title='-->'></p>" % U):
            self.assertEqual(self.rules(s, "a.html"), ["R5.3"], s)
        self.assertEqual(self.rules("<Image src={'%s'}/>" % U, "a.tsx"), ["R5.3"])
        for s in ("<img srcSet={`%s 2x`}/>" % U, "<img src={x ? '/a' : '%s'}/>" % U, "const s={backgroundImage:'url(%s)'}" % U,
                  "<p>a // b</p><img src='%s'/>" % U):
            self.assertEqual(self.rules(s, "a.tsx"), ["R5.3"], s)
        for t in ("a{background:url(%s)}" % U, "@import '%s';" % U, "@import url(%s);" % U, "a{b:url(\\68ttps:" + "//cdn.test/a)}"):
            self.assertEqual(self.rules(t), ["R5.3"], t)
        self.assertEqual(self.rules("@import 'a', '%s';" % U, "a.scss"), ["R5.3"])
        self.assertEqual(self.scan("a{}\nb{c:url(%s)}" % U)[1][0].line, 2)

    def test_local_allowed(self):
        for s in ("<a class=x href='%s'>" % U, "<img src='/a.png'>", "<img src='data:image/png;base64,AA'>",
                  "<svg xmlns='%s'>" % U, "<A HREF='%s'>" % U, "<img srcset='data:image/png;base64,//AA 1x'>",
                  "<a data-src='%s'>" % U, "<p>%s</p>" % U):
            self.assertEqual(self.rules(s, "a.html"), [], s)
        for s in ("const u = new URL('%s')" % U, "<a href='%s'>x</a>" % U, "api.url('%s')" % U):
            self.assertEqual(self.rules(s, "a.tsx"), [], s)
        self.assertEqual(self.rules("/* url(%s) */a{b:url(a.png)}" % U), [])

    # Dateien und CLI
    def test_cli(self):
        self.code()
        self.assertEqual(self.cmd("scan")[0], 0)
        self.code("a{\n color:red;\n transition:width 1s}\n" + GUARD)
        rc, out = self.cmd("scan")
        self.assertEqual(rc, 1)
        self.assertTrue(out.startswith("a.css:3 R5.1 "), out)
        self.assertIn("Konzept nicht gepr", out)
        self.assertFalse(Path(self.state).exists())
        self.assertEqual(self.run_cmd("--root", str(self.root / "nix"), "scan")[0], 2)
        self.assertFalse((self.root / "nix").exists())
        self.assertEqual(self.run_cmd("--root", str(self.root / "a.css"), "scan")[0], 2)
        (self.root / "a.css").unlink()
        self.assertEqual(self.cmd("scan")[0], 2)
        self.assertEqual(self.cmd("quatsch")[0], 2)
        self.assertEqual(self.flow("concept", "check"), (0, 2))

    def test_default_state_lies_in_root(self):
        with contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(design_gate.main(["--root", str(self.root), "concept"]), 0)
        self.assertTrue((self.root / ".design-state.json").is_file())
        with contextlib.redirect_stderr(io.StringIO()):
            self.assertEqual(design_gate.main(["--root", str(self.root / "nix"), "scan"]), 2)
        self.assertFalse((self.root / "nix").exists())

    def test_skipped_and_suffixes(self):
        bad = "a{transition:width 1s}"
        for d in (".git", "node_modules", "dist", "build", ".next", "vendor", ".cache", ".turbo", ".nuxt", ".svelte-kit",
                  ".venv", "venv", "__pycache__", "coverage"):
            self.write(d + "/x/a.css", bad)
        self.write("a.txt", bad)
        self.assertEqual(design_gate.scan_tree(self.root), ([], []))
        self.write("sub/A.CSS", bad)
        files, found = design_gate.scan_tree(self.root)
        self.assertEqual(files, ["sub/A.CSS"])
        self.assertEqual({(f.path, f.rule) for f in found}, {("sub/A.CSS", "R5.1"), ("sub/A.CSS", "R5.2")})

    def test_unreadable_files(self):
        big = self.write("big.css", b" " * (2 * 1024 * 1024 + 1))
        self.write("ok.css", b" " * (2 * 1024 * 1024))
        os.mkfifo(self.root / "f.css")
        os.symlink(self.write("klein.txt", OK), self.root / "l.css")
        os.symlink(self.tmp.name, self.root / "ordner")
        files, found = design_gate.scan_tree(self.root)
        self.assertEqual(files, ["big.css", "f.css", "l.css", "ok.css", "ordner"])
        self.assertEqual(sorted((f.path, f.rule) for f in found),
                         [("big.css", "R5.0"), ("f.css", "R5.0"), ("l.css", "R5.0"), ("ordner", "R5.0")])
        with mock.patch.object(Path, "read_bytes", side_effect=OSError("nein")):
            self.assertIn(("ok.css", "R5.0"), [(f.path, f.rule) for f in design_gate.scan_tree(self.root)[1]])

    def test_nothing_hides_from_the_scan(self):
        self.write("a.css", "a{transition:width 1s}".encode("utf-16"))
        self.assertEqual([(f.path, f.rule) for f in design_gate.scan_tree(self.root)[1]], [("a.css", "R5.0")])
        (self.root / "a.css").unlink()
        self.write("zu/a.css", "a{transition:width 1s}")
        self.write("ok.css", OK)
        real = os.scandir

        def closed(path):
            if str(path).endswith("zu"):
                raise PermissionError("nein")
            return real(path)
        with mock.patch.object(design_gate.os, "scandir", closed):
            self.assertEqual(self.cmd("scan")[0], 2)
        for s in ("<p>Hallo, /pfad</p> <m.div animate={{width:1}}/>", "<p>//x</p><m.div animate={{width:1}}/>"):
            self.assertIn("R5.1", self.rules(s, "a.tsx"), s)

    def test_many_variables_stay_fast_and_do_not_crash(self):
        names = "abcdefgh"
        defs = "".join(":root{--%s:%s}" % (n, " ".join("var(--%s)" % m for m in names[:3]) + " %dms" % i)
                       for n in names for i in range(4))
        start = time.time()
        self.assertIn("R5.1", self.rules(defs + ":root{--a:width}" + "x{transition:var(--a)}" * 30))
        self.assertLess(time.time() - start, 5)

    def test_big_files_stay_fast(self):
        start = time.time()
        found = self.scan(".c{color:red;margin:0}\n" * 40000 + "a{transition:" + "a" * 100000 + "}")[1]
        self.assertEqual([(f.rule, f.line) for f in found], [("R5.2", 40001)])
        self.assertLess(time.time() - start, 8)

    def test_very_long_var_lists_do_not_crash(self):
        self.assertIn("R5.1", self.rules(":root{--v:1s}a{transition:width " + "var(--v) " * 3000 + "}"))

    def test_output_cannot_be_forged(self):
        self.write("x\nBESTANDEN.css", "a{transition:width 1s}")
        rc, out = self.cmd("scan")
        self.assertFalse([l for l in out.splitlines() if l.startswith("BESTANDEN")], out)
        rc, out = self.cmd("concept")
        self.assertFalse([l for l in out.splitlines() if l.startswith("BESTANDEN")], out)

    # R5.4
    def test_spec_paths(self):
        sec = "## Design-Tokens\n%s\n## Typo-Skala\nb\n## Referenz-Komponente\nc\n"
        bad = {"leer": "", "Abschnitt leer": sec % "", "nur Kommentar": sec % "<!-- x\ny -->",
               "Platzhalterwort": sec % "TODO, TBD ...", "Platzhalter 2": sec % "- Platzhalter folgt",
               "falsche Ebene": SPEC.replace("## Design", "### Design"), "Codeblock": "```\n" + SPEC + "```\n",
               "Codeblock Tilde": "~~~\n" + SPEC + "~~~\n", "im Kommentar": "<!--\n" + SPEC + "-->\n",
               "offener Kommentar": sec % "<!--", "doppelt": SPEC + "## Typo-Skala\nx\n", "Unterstriche": sec % "___", "nur Unterueberschrift": sec % "### Farben",
               "fremde Ueberschrift": sec % "## Anderes\nText", "fehlt": sec.split("## Ref")[0] % "a"}
        self.assertEqual(design_gate.spec_errors(SPEC), [])
        self.assertEqual(design_gate.spec_errors(SPEC + "## Anderes\nx\n"), [])
        self.assertEqual(design_gate.spec_errors(sec % "```css\n:root{}\n```"), [])
        self.assertEqual(design_gate.spec_errors(sec % "```\n<!-- x\n```"), [])
        for name, text in bad.items():
            self.assertTrue(design_gate.spec_errors(text), name)
            self.spec(text)
            self.assertEqual(self.cmd("concept")[0], 1, name)
            self.assertIsNone(self.st()["concept"], name)
        (self.root / "DESIGN_SPEC.md").unlink()
        self.assertEqual(self.cmd("concept")[0], 1)
        self.assertIsNone(self.st()["concept"])
        self.spec(SPEC.encode() + b"x" * (2 * 1024 * 1024))
        self.assertEqual(self.cmd("concept")[0], 1)

    def test_check_paths(self):
        self.assertEqual(self.flow("concept", self.code, "check"), (0, 0))
        self.run_cmd("reset")
        self.assertEqual(self.flow("check"), (1,))
        self.index({"a.css": OK.encode()})
        self.assertEqual(self.flow("concept", self.spec_neu, "check"), (0, 1))
        (self.root / "DESIGN_SPEC.md").unlink()
        self.assertEqual(self.flow("check"), (1,))
        self.spec("")
        st = self.st()
        st["concept"]["sha"] = hashlib.sha256(b"").hexdigest()
        Path(self.state).write_text(json.dumps(st), encoding="utf-8")
        self.assertEqual(self.flow("check"), (1,))
        self.spec()
        self.assertEqual(self.cmd("concept")[0], 0)
        old = self.st()["concept"]
        self.spec("")
        self.assertEqual(self.cmd("concept")[0], 1)
        self.assertEqual(self.st()["concept"], old)

    def test_code_before_concept(self):
        for stamp in (0, 2_000_000_000):
            self.code()
            os.utime(self.root / "a.css", (stamp, stamp))
            rc, out = self.cmd("concept")
            self.assertEqual(rc, 1)
            self.assertIn("a.css", out)
            self.assertIn("Code vor Konzept", out)
        (self.root / "a.css").unlink()
        self.assertEqual(self.flow("concept", self.code, "check", "reset", "concept"), (0, 0, 0, 1))

    def test_reconcept(self):
        self.assertEqual(self.flow("concept", self.code, "check", self.spec_neu, "check", "concept", "check"), (0, 0, 1, 0, 0))
        self.run_cmd("reset")
        (self.root / "a.css").unlink()
        self.spec()
        self.assertEqual(self.flow("concept", self.code, "check", self.code_neu, self.spec_neu, "concept"), (0, 0, 1))

    def test_only_green_check_proves_code(self):
        self.assertEqual(self.flow("concept", lambda: self.code("a{transition:width 1s}"), "check", "scan"), (0, 1, 1))
        self.assertEqual(self.st()["accepted"], {})
        self.code()
        self.assertEqual(self.flow("scan"), (0,))
        self.assertEqual(self.st()["accepted"], {})
        self.assertEqual(self.flow("check"), (0,))
        self.assertEqual(self.st()["accepted"], {"a.css": hashlib.sha256(OK.encode()).hexdigest()})
        self.assertEqual(self.st()["concept"]["files"], [])

    def test_index(self):
        def concept():
            self.run_cmd("reset", "--force")
            return self.cmd("concept")
        self.code()
        data = OK.encode()
        real = Path(self.tmp.name) / "real"
        for kwargs in ({}, {"version": 3}, {"version": 3, "extended": True}, {"gitdir": real},
                       {"ext": b"TREE" + struct.pack(">I", 2) + b"xx"}):
            self.index({"a.css": data}, **kwargs)
            rc, out = concept()
            self.assertEqual(rc, 0, str(kwargs) + out)
            self.assertIn("a.css", out)
            self.assertEqual(self.st()["concept"]["files"], ["a.css"])
            (self.root / ".git").unlink() if kwargs.get("gitdir") else __import__("shutil").rmtree(self.root / ".git")
        self.code(data.replace(b"\n", b"\r\n"))
        self.index({"a.css": data})
        self.assertEqual(concept()[0], 0)
        self.code()
        for kwargs in ({"stage": 2}, {"version": 4}, {"ext": b"link" + struct.pack(">I", 0)}, {"cut": 1}, {"cut": 30},
                       {"cut": 1000}, {"mode": 0o120000}, {"magic": b"XXXX"}, {"broken_sum": True},
                       {"ext": b"TREE" + struct.pack(">I", 99)}):
            self.index({"a.css": data}, **kwargs)
            self.assertEqual(concept()[0], 1, str(kwargs))
        for other in ({"a.css": b"anders"}, {"b.css": data}):
            self.index(other)
            self.assertEqual(concept()[0], 1, str(other))
        (self.root / ".git" / "index").unlink()
        self.assertEqual(concept()[0], 1)
        self.assertIsNone(design_gate.git_index(self.root))
        (self.root / ".git" / "index").write_bytes(b"DIRC" + b"\0" * 40)
        self.assertIsNone(design_gate.git_index(self.root))
        (self.root / "a.css").unlink()
        os.symlink(self.write("klein.txt", OK), self.root / "a.css")
        self.assertEqual(concept()[0], 1)

    def test_index_from_subfolder(self):
        top = Path(self.tmp.name) / "repo"
        self.root = top / "web"
        self.spec()
        self.code()
        self.index({"web/a.css": OK.encode(), "a.css": b"x"}, base=top)
        self.assertEqual(design_gate.git_index(self.root), {"a.css": blob(OK.encode()).hex()})
        self.assertEqual(self.cmd("concept")[0], 0)
        self.assertEqual(design_gate.unproven(self.root, {}), [])

    def test_defective_state(self):
        good = {"concept": None, "accepted": {}, "events": []}
        for bad in ("{x", {**good, "concept": {"sha": "x", "files": []}},
                    {**good, "concept": {"sha": "0" * 63, "files": []}}, {**good, "concept": {"sha": "0" * 64, "files": "a"}},
                    {**good, "concept": 1}, {**good, "accepted": []}, {**good, "accepted": {"a": 1}}, {"events": []}):
            Path(self.state).write_text(bad if isinstance(bad, str) else json.dumps(bad), encoding="utf-8")
            self.assertEqual(self.flow("concept", "check", "scan", "status"), (2, 2, 2, 2), str(bad))

    def test_status_and_log(self):
        self.assertIn("concept=nein accepted=0", self.cmd("status")[1])
        self.assertEqual(self.run_cmd("--root", str(self.root), "concept", "--label", "eins")[0], 0)
        self.code()
        self.assertEqual(self.run_cmd("--root", str(self.root), "check", "--label", "zwei")[0], 0)
        self.assertIn("accepted=1", self.cmd("status")[1])
        events = self.st()["events"]
        self.assertEqual([(e["cmd"], e["ok"]) for e in events], [("concept", True), ("check", True)])
        self.assertIn("eins", events[0]["text"])
        self.assertIn("zwei", events[1]["text"])
        self.code("a{transition:width 1s}")
        self.assertEqual(self.cmd("check")[0], 1)
        self.assertEqual((self.st()["events"][-1]["cmd"], self.st()["events"][-1]["ok"]), ("check", False))


if __name__ == "__main__":
    unittest.main()
