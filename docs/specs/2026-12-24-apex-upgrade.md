# Apex-Upgrade: Spezifikation (Auftrag Sir, 2026-12-24)

## Vorgaben
Jedes `SKILL.md` < 100 Zeilen, deutsch, eigene Worte, lokal, ohne CDN und Telemetrie. Jeder neue oder geänderte Skill liegt identisch in `.claude/skills/` und `god-tier-skills/`. Tests laufen mit `python3 -B -m unittest` aus dem Skript-Ordner und über den absoluten Pfad aus jedem Verzeichnis. `validate_skill.py` bleibt unverändert und muss für jeden Skill bestehen: in Skill-Ordnern (.md, .py, .sh, .json) kein `subprocess.`, `exec(`, `eval(`, `os.system(`, kein Literal `http://` oder `https://api.`, nicht die Wörter curl, wget, webhook, gmail, slack.

## R1 CLAUDE.md: 3-Stufen-Routing
- Tier 1 (Opus): visuelles Konzept, Typografie- und Farbsysteme, Animations-Physik und Choreografie, 3D/Shader, Systemplanung (`god-plan`), schwierige Bugs (`god-debug`). Ausgabe kompakt: Tokens, Easing-Kurven, Schnittstellen, 1 Referenz-Komponente.
- Tier 2 (Sonnet, Subagent `model: sonnet`): weitere Komponenten, Responsive, Skripte, Unit-Tests (`god-tdd`).
- Tier 3 (Haiku, Subagent `model: haiku`): Datei-Scans, Lint- und Gate-Läufe (`god-verify`), Screenshot-Läufe, Git-Routinen (`god-worktree`, `god-branch-finish`). Merge, PR und Verwerfen bleiben Sirs Entscheidung; Haiku-Berichte werden geprüft.
- Context-Hygiene: bei großen UI-Umbauten schreibt Tier 1 `DESIGN_SPEC.md`, Tier-2-Agenten starten mit frischem, minimalem Kontext.

## R2 god-design-system (SKILL.md)
Agentur-reifes UI/UX, Layout-Hierarchie, Typografie- und Farbsysteme (OKLCH/HSL). Verbote: generische lila KI-Verläufe, unmotivierte Glasmorphismus-Karten, gleichförmige 3-Spalten-Layouts, externe CDN-Schriften und -Assets. Jede interaktive Komponente definiert `default`, `hover`, `focus-visible`, `active`, `loading` (Skeleton), `empty`/`error`. Phase 1 (Opus): Tokens, Typo-Skala, 1 Referenz-Komponente in `DESIGN_SPEC.md`; Phase 2 (Sonnet): Rollout; Phase 3 (Haiku): Gate-Prüfung.

## R3 god-motion (SKILL.md)
CSS, `motion/react`, GSAP + ScrollTrigger, WebGL/Canvas. Nur `transform`, `opacity`, `clip-path` animieren (Hinweis: `clip-path` ist nicht überall compositor-beschleunigt, auf dem Gerät messen), nie `width`, `height`, `top`, `left`, `margin`. Kein `linear` für UI, nur Spring oder `cubic-bezier(0.22, 1, 0.36, 1)`. Hover 100–160 ms, Modal 280–400 ms, Exit 30 % schneller, Stagger höchstens 40–60 ms, Gesamtdauer höchstens 500 ms. Pflicht: `prefers-reduced-motion`, Cleanup (`gsap.context()`/`revert()`, `dispose()` bei Three.js/WebGL).

## R4 god-visual-qa (SKILL.md + scripts/visual_check.js)
Nach UI- oder Animations-Änderungen Prüfung bei 1440×900 und 375×812: horizontaler Überlauf (`scrollWidth > clientWidth`), Konsolen- und Seitenfehler, Layout-Brüche (Screenshots ansehen). Läuft per Tier 3 (Haiku). `node visual_check.js <datei-oder-url> [--out ORDNER]` nutzt lokales Playwright; nur file-Pfade und localhost/127.0.0.1, anderer Netzverkehr wird blockiert. Exit 0 bestanden, 1 Befund, 2 Aufruffehler, 3 kein Playwright/Browser (dann sauberer Fallback: melden, nie als bestanden werten). Test in `scripts/test_visual_check.py` (unittest, überspringt ohne node/Playwright; `subprocess.` ist dort wegen des Validators nicht erlaubt: Test als `scripts/test_visual_check.js` mit `node --test`).

## R5 design_gate.py (in god-design-system/scripts) + test_design_gate.py
Deterministisch, nur Standardbibliothek. Dateien: .css .scss .tsx .jsx .vue .svelte .html. Ordner .git, node_modules, dist, build, .next, vendor-Caches werden übersprungen.
- R5.1 Befund bei Animation/Transition auf width, height, top, left, margin (auch `margin-*`, `max-width`, `max-height` usw. und `transition: all`): CSS `transition`, `transition-property`, `@keyframes`; JS: `animate={{…}}`, `gsap.to/from/fromTo(...)`, `.animate([...])`.
- R5.2 Gibt es Animationen oder Transitions, muss `prefers-reduced-motion` (CSS) oder `useReducedMotion`/`matchMedia` mit reduced-motion im geprüften Bestand vorkommen.
- R5.3 Befund bei externen Assets: `http:`, `https:` oder `//` in `src`, `href` (außer `<a href>`, das ist Navigation), `srcset`, `@import`, `url(...)`.
- R5.4 Konzept vor Code: `concept` verlangt `DESIGN_SPEC.md` mit nicht leeren Abschnitten `## Design-Tokens`, `## Typo-Skala`, `## Referenz-Komponente` und zeichnet Spec-Hash auf. `check` schlägt ohne aufgezeichnetes Konzept oder bei danach geänderter Spec fehl. Ob Code vor dem Konzept entstand, soll `concept` so weit wie ohne Fremdprozesse möglich erkennen; was nicht erkennbar ist, steht ehrlich unter Grenzen. Jeder Abschlussweg (concept, check, reset, fehlende/leere Spec, defekter Zustand) wird einzeln auf Umgehung getestet.
- R5.5 CLI: `design_gate.py [--root DIR] concept|check|scan|status|reset`. `scan` prüft nur R5.1–R5.3 (für Bestand ohne Konzept). Exit 0 bestanden, 1 Befund, 2 Aufruffehler. Zustand `.design-state.json` (in .gitignore). Befunde als `pfad:zeile regel text`.

## R6 Verdrahtung und Hygiene
- `ui-ux-core`: lokale Fonts per `@font-face` oder `next/font/local`; Verweise auf god-design-system, god-motion, god-visual-qa; Motion-Zahlen an R3 angleichen (keine Widersprüche). Header `model: opus`, `effort: high` bleiben (Sirs Entscheidung 2026-12-22).
- `ios-pwa-design`: Easing und Timings an R3 angleichen.
- `god-verify`: bei Frontend-Aufgaben vor der Freigabe `design_gate.py check` und `god-visual-qa`.
- Alle SKILL.md < 100 Zeilen (Stand: maximal 94, nichts auszulagern).
- NOTICE.md (beide), god-tier-skills/README.md nachziehen. MEMORY.md wird NICHT geändert (Eintrag nur vorschlagen).
