# Apex-Upgrade Umsetzungsplan

> **Für ausführende Agenten:** Diesen Plan Aufgabe für Aufgabe umsetzen, jede vor der nächsten verifizieren. Schritte nutzen Checkboxen (`- [ ]`) zur Nachverfolgung. Umsetzung nach `god-tdd` (Tier 2), Prüfläufe nach `god-verify` (Tier 3).

**Ziel:** Das Skill-System bekommt 3-Stufen-Routing, drei Design-Skills und ein deterministisches, auf Umgehung getestetes Design-Gate.

**Architektur:** `design_gate.py` wird aus dem Kit (`scripts/kit/gatekit.txt`) und der Domäne `scripts/kit/skills/design/` gebaut. `visual_check.js` ist ein eigenständiges Node-Skript. Text- und Verdrahtungsregeln prüft `scripts/test_apex_wiring.py` außerhalb der Skills.

**Technik:** Python 3 Standardbibliothek und unittest, Node 22 mit `node --test`, lokal vorhandenes Playwright.

**Spezifikation:** docs/specs/2026-12-24-apex-upgrade.md

## Globale Vorgaben

- Jedes `SKILL.md` höchstens 99 Zeilen, deutsch, ohne CDN und Telemetrie; Skills identisch in `.claude/skills/` und `god-tier-skills/`; `MEMORY.md`, Spezifikation und `validate_skill.py` bleiben unverändert.
- Validator-Verbote gelten auch für Gate und Python-Tests: kein `subprocess.`, `exec(`, `eval(`, `os.system(`, Testadressen zusammensetzen (`"http:" + "//cdn.test/a"`).
- Nur Kit-Quellen ändern, dann BAUEN = `python3 -B scripts/kit/rebuild.py design god-design-system design_gate.py test_design_gate.py`. Vor jedem Commit `bash scripts/precommit-scan.sh`.

## Prüffokus

- Code zuerst, Spec nachgereicht, auch nach `reset` und mit gefälschten Dateizeiten: `concept` endet mit 1 und nennt die Dateien (Aufgabe 1)
- `prefers-reduced-motion` nur im Kommentar oder als leerer Media-Block: zählt nicht (Aufgabe 1)
- Externe Adresse als `HTTPS:`, `&#104;ttps:`, `\\cdn` oder ohne Anführungszeichen: Befund (Aufgabe 1)
- Lokale Seite leitet per 302 auf fremden Host um: dort kommt keine Anfrage an (Aufgabe 2)

---

### Aufgabe 1: design_gate.py (R5)

**Dateien:**
- Neu: `scripts/kit/skills/design/domain.txt`, dazu `doc.txt`, `test_header.txt`, `mutants.py` im selben Ordner
- Ändern: `.gitignore` (`.design-state.json*`), `scripts/kit/README.md` (Zeile für `design`)
- Test: `scripts/kit/skills/design/test_body.txt`

**Schnittstellen:**
- Nutzt: `run_gate(argv, prog, default_state, commands, handlers, empty, valid, before, reset_guard, post_parse, globals_, extra)` (bestehend), Mixin `Robust` (bestehend)
- Liefert: `scan_tree(root: Path) -> tuple[list[str], list[Finding]]`, `spec_errors(text: str) -> list[str]`, `git_index(root: Path) -> dict[str, str] | None`, `unproven(root: Path, accepted: dict[str, str]) -> list[str]`, `Finding(path: str, line: int, rule: str, text: str)`

- [ ] **Schritt 1: Scheiternde Tests in `test_body.txt` schreiben**

Helfer: `rules(text, name="a.css")` liefert die sortierten, eindeutigen Regelkennungen aus `scan`, `flow(*schritte)` die Exit-Codes nacheinander, `index(...)` baut einen Git-Index per `struct`. `OK` ist befundfreies CSS, `U` = `https:` plus `//cdn.test/a`. Jeder aufgezählte Ausdruck muss wahr sein. `Robust` erhält `simple(t)` = `concept --label t`, `read_cmd` = `status`.

```text
def test_css_banned(): all("R5.1" in rules("a{transition:%s}" % v) for v in ("width 1s", "opacity 1s, margin-left 1s", "MAX-HEIGHT 1s", "all .2s", ".2s ease", "w\\69 dth 1s")); "R5.1" in rules("@keyframes k{to{top:0}}"), rules("a{transition-property:left}"), rules(":root{--t:width 1s}a{transition:var(--t)}"), rules("<style>a{transition:top 1s}</style>", "a.vue")
def test_js_banned(): all("R5.1" in rules(s, "a.tsx") for s in ("<m.div animate={{x:1,marginTop:4}}/>", "<m.div whileHover={{width}}/>", "const t=gsap.timeline(); t.fromTo(a,{x:0},{left:9})", "gsap.from(a,{'max-height':1})", "el.animate([{top:0}],200)", "<p style={{transition:'height 1s'}}/>"))
def test_allowed(): rules("/* transition:width 1s */a{width:1px;transition:none}") == []; "R5.1" not in rules("a{transition:transform .2s,color .2s}"); all(rules(s, "a.tsx") == [] for s in ("Array.from({width:3})", "// gsap.to(a,{width:1})", "<img width={3}/>"))
def test_reduced_motion(): rules("a{transition:opacity 1s}" + X) == ["R5.2"] for X in ("", "/* prefers-reduced-motion */", "@media (prefers-reduced-motion:reduce){}"); == [] for "@media (prefers-reduced-motion:reduce){a{transition:none}}"; Schutz in b.css zählt für a.css; reiner Import von useReducedMotion zählt nicht, Aufruf zählt
def test_external(): rules(s, "a.html") == ["R5.3"] for s in ("<script src=U>", "<link href='U'>", "<img src=//cdn.test/a>", "<img srcset='a 1x, U 2x'>", "<img src='&#104;ttps://…'>", "<img src='HTTPS://…'>", "<img src='\\\\cdn.test/a'>", "<style>@import 'U';a{background:url(//cdn.test/a)}</style>", "<a><img src='U'></a>", "<a-x href='U'>"); rules("<Image src={'U'}/>", "a.tsx") == ["R5.3"]
def test_local_allowed(): rules(s, "a.html") == [] for s in ("<a class=x href='U'>", "<img src='/a.png'>", "<img src='data:image/png;base64,AA'>", "<svg xmlns='U'>")
def test_cli(): (sauber, Befund, Wurzel fehlt, null Frontend-Dateien, unbekannter Befehl) == (0, 1, 2, 2, 2); Ausgabe beginnt "a.css:3 R5.1 "; node_modules/ und dist/ ohne Befund, A.CSS mit; über 2 MB, unlesbar oder Symlink == "R5.0"; scan legt keinen Zustand an und druckt "Konzept nicht geprüft"
def test_spec_paths(): concept == 1 und kein Konzept im Zustand bei: Spec fehlt, leer, Abschnitt leer, nur HTML-Kommentar oder Platzhalterwort, "### " statt "## ", alles im Codeblock, Abschnitt doppelt
def test_check_paths(): flow(concept, code, check) == (0, 0); check == 1 ohne Konzept, nach Spec-Änderung, nach Spec-Löschung, bei gefälschtem Zustand mit Hash einer leeren Spec; gescheitertes concept lässt den alten Eintrag stehen
def test_code_before_concept(): concept == 1 und nennt "a.css" sowie "Code vor Konzept" bei os.utime 0 und 2_000_000_000; flow(concept, code, check, reset, concept) == (0, 0, 0, 1)
def test_reconcept(): flow(concept, code, check, spec_neu, check, concept, check) == (0, 0, 1, 0, 0); flow(concept, code, check, code_neu, spec_neu, concept) == (0, 0, 1); rotes check und scan lassen accepted == {}
def test_index(): concept == 0 und listet "a.css" als Bestand bei index({"a.css": OK}), auch per gitdir-Datei, Unterordner als --root, CRLF-Checkout, nur vorgemerkt (dokumentierte Grenze); == 1 bei anderem Inhalt, Konfliktstufe, Format 4, Split-Index, abgeschnitten, fehlend
def test_defective_state(): (concept, check, scan, status) == (2, 2, 2, 2)
```

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `python3 -B scripts/kit/rebuild.py design god-design-system design_gate.py test_design_gate.py && python3 -B .claude/skills/god-design-system/scripts/test_design_gate.py`
Erwartet: FAIL, `scan_tree` nicht definiert

- [ ] **Schritt 3: Domäne in `domain.txt` implementieren, Regel für Regel im Rot-Grün-Zyklus**

- Kit passt: `globals_` ergänzt `--root` (Vorgabe `.`), `post_parse` setzt den Zustand auf `<root>/.design-state.json` und weist fehlende Wurzeln ab; `--label` an `concept` und `check` wie bei `slop_gate.py`. Übersprungen: .git, node_modules, dist, build, .next, vendor, .cache, .turbo, .nuxt, .svelte-kit, .venv, venv, `__pycache__`, coverage.
- R5.1: verboten sind width, height, top, left, right, bottom, margin, inset, inline-size, block-size samt `min-`, `max-`, `margin-*`, `inset-*`. Kommentare vorher zeichenkettenbewusst leeren, CSS-Escapes auflösen, `var()` projektweit bis 5 Stufen; Transition ohne Eigenschaft heißt `all`. CSS gilt auch in `<style>`, `style`-Attributen und Template-Literalen.
- R5.1 in JS: nur Schlüssel von Objektliteralen in `animate`, `exit`, `while*`, `.animate(`, und in `.to(`, `.from(`, `.fromTo(` nur bei Dateien mit dem Namen `gsap`, nie bei `Array`. R5.2 meldet einmal, an der ersten Animation. R5.3 vergleicht nach Entity-Auflösung, ohne Leerraum, klein, `\` als `/`; frei ist nur `href` am Element `a`.
- R5.4 Beleg statt Dateizeit: `git_index` liest den Index selbst (Format 2 und 3, auch Worktree-`gitdir:`) und vergleicht Blob-SHA-1. Frontend-Dateien sind nur belegt mit gleichem Inhalt im Index oder in `accepted` (SHA-256 je Pfad, schreibt allein ein bestandener `check`, `reset` löscht es). Ohne lesbaren Index gilt nichts als belegt. Zustand: `concept` (null oder `sha`, `files`), `accepted`, `events`.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `python3 -B scripts/kit/rebuild.py design god-design-system design_gate.py test_design_gate.py && (cd .claude/skills/god-design-system/scripts && python3 -B -m unittest test_design_gate) && python3 -B "$PWD/.claude/skills/god-design-system/scripts/test_design_gate.py"`
Erwartet: PASS, beide Läufe OK mit gleicher Testzahl

- [ ] **Schritt 5: Mutationslauf ausführen (mindestens ein Mutant je Regel, Ausnahme, Abschlussweg)**

Ausführen: `python3 -B scripts/kit/mutate.py .claude/skills/god-design-system design_gate.py test_design_gate.py scripts/kit/skills/design/mutants.py`
Erwartet: Exit 0, Prüfung bestanden, kein Mutant überlebt

- [ ] **Schritt 6: Commit**

```bash
git add .gitignore scripts/kit .claude/skills/god-design-system god-tier-skills/god-design-system
git commit -m "feat: design_gate mit Konzept vor Code"
```

### Aufgabe 2: Skills god-design-system (R2), god-motion (R3), god-visual-qa (R4)

**Dateien:**
- Neu: `.claude/skills/god-visual-qa/scripts/visual_check.js`, `.claude/skills/god-visual-qa/SKILL.md`, `.claude/skills/god-motion/SKILL.md`, `.claude/skills/god-design-system/SKILL.md`, alles gespiegelt in `god-tier-skills/`
- Test: `.claude/skills/god-visual-qa/scripts/test_visual_check.js`, `scripts/test_apex_wiring.py`

**Schnittstellen:**
- Nutzt: `validate_tree(skill_dir: str) -> int` (bestehend)
- Liefert: `assert_skill(case, name: str, tokens: tuple[str, ...]) -> None` (Validator 0, höchstens 99 Zeilen, Ordner bytegleich, Tokens da), `resolveTarget(arg: string, cwd: string): string`, `main(argv: string[], deps?: {loadPlaywright}): Promise<0|1|2|3>`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

```text
py test_skills: assert_skill je Skill mit allen Werten und Namen aus R2, R3, R4 wörtlich, dazu "Grenzen"; kein SKILL.md im Bestand über 99 Zeilen
js resolveTarget: wirft UsageError bei https://example.test, http://localhost@evil.test, http://127.0.0.1.evil.test, http://127.0.0.2, file://host/a.html, data:, fehlender Datei; "ok.html" ergibt file:///, http://localhost:3000/a bleibt  (leak-ok: Testadresse, keine E-Mail)
js main Aufruf: [] == 2, "--out" ohne Wert == 2; loadPlaywright wirft == 3 mit "NICHT GEPRÜFT", nie "BESTANDEN"
js main Browser: sauber == 0 mit desktop-1440x900.png und mobile-375x812.png; 600 px breit == 1 nur mobil ("600 > 375"); Konsolenfehler, Seitenfehler, Status 500, fremdes Bild je == 1; 302 auf 127.0.0.2 == 1 und dortiger Server zählt 0 Anfragen
```

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `python3 -B scripts/test_apex_wiring.py; node --test .claude/skills/god-visual-qa/scripts/test_visual_check.js`
Erwartet: FAIL, SKILL.md und Modul `./visual_check.js` fehlen

- [ ] **Schritt 3: Skript samt drei SKILL.md implementieren**

- `visual_check.js`: Routing-Sperre plus Chromium mit `--no-proxy-server` und `--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1`, denn Umleitungen laufen am Routing vorbei (im Probelauf belegt). Service Worker aus, kein `isMobile` (verdeckt Überlauf), Zeitlimit 15 s, `/favicon.ico` mit 204, ohne `--out` neuer Temp-Ordner.
- Pflicht unter Grenzen in `god-design-system`: committeter oder vorgemerkter Code gilt als Bestand (wird gelistet), Zustand fälschbar, engeres `--root`, `.js`/`.ts`, Tailwind-Klassen, Variablen als Animationswert, JS-Importe aus dem Netz, `poster` ungeprüft. In `god-visual-qa`: `overflow-x: hidden` verdeckt Überlauf, Screenshots selbst ansehen. `god-motion`: Exit = Eintritt mal 0,7, `linear()` als Feder erlaubt.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `python3 -B scripts/test_apex_wiring.py && node --test .claude/skills/god-visual-qa/scripts/test_visual_check.js`
Erwartet: PASS, 0 übersprungen (Playwright startet hier)

- [ ] **Schritt 5: Commit**

```bash
git add scripts/test_apex_wiring.py .claude/skills god-tier-skills
git commit -m "feat: Skills god-design-system, god-motion, god-visual-qa"
```

### Aufgabe 3: Routing (R1), Verdrahtung und Hygiene (R6)

**Dateien:**
- Ändern: `CLAUDE.md`, `god-tier-skills/README.md`, beide `NOTICE.md`, `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, in beiden Skill-Ordnern `ui-ux-core/SKILL.md`, `ios-pwa-design/SKILL.md`, `god-verify/SKILL.md`
- Test: `scripts/test_apex_wiring.py`

**Schnittstellen:**
- Nutzt: `assert_skill(case, name: str, tokens: tuple[str, ...])`
- Liefert: Abschnitt `<model_routing>` in `CLAUDE.md`

- [ ] **Schritt 1: Scheiternde Tests in `scripts/test_apex_wiring.py` schreiben**

```text
test_routing: <model_routing> enthält Opus, `model: sonnet`, `model: haiku`, DESIGN_SPEC.md, alle sechs god-Skills aus R1, "Sir's decision"
test_wiring: ui-ux-core hat model: opus, effort: high, @font-face, next/font/local, die drei neuen Skills, Werte aus R3, nicht "150–250", "300–500", "30–60"; ios-pwa-design hat "cubic-bezier(0.22, 1, 0.36, 1)", nicht "0.32, 0.72", "200 bis 350"; god-verify hat "design_gate.py check", "god-visual-qa"
test_docs: neue Namen in README und beiden NOTICE; Plugin-Texte und README nennen die gezählte Skill-Zahl (nach Aufgabe 2: 29, heute steht 35)
```

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `python3 -B scripts/test_apex_wiring.py`
Erwartet: FAIL in test_routing, test_wiring, test_docs

- [ ] **Schritt 3: Texte implementieren**

R1: Routing-Block englisch wie die Umgebung, nach `<core_directives>`. R6, iOS: Antippen 100–160 ms, Sheets und Ansichten 280–400 ms, Exit 30 % schneller. `god-verify`: Exit 3 von `visual_check.js` ist keine Evidenz. NOTICE: Eigenentwicklung mit SHA-256 der vier Skriptdateien, vorhandene Unterschiede beider Dateien bleiben.

- [ ] **Schritt 4: Gesamtlauf ausführen, er muss bestehen**

Ausführen: `python3 -B scripts/test_apex_wiring.py && python3 -B .claude/skills/god-design-system/scripts/test_design_gate.py && node --test .claude/skills/god-visual-qa/scripts/test_visual_check.js && python3 -B -I scripts/kit/selftest.py && git diff --exit-code HEAD -- MEMORY.md`
Erwartet: PASS, alle Läufe Exit 0

- [ ] **Schritt 5: Commit**

```bash
git add CLAUDE.md .claude/skills god-tier-skills .claude-plugin scripts/test_apex_wiring.py
git commit -m "feat: Modell-Routing und Verdrahtung der Design-Skills"
```
