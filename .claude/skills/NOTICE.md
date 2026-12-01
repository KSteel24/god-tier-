# NOTICE

Teile dieses Ordners stammen aus **obra/superpowers** (Jesse Vincent, MIT-Lizenz), Commit `22f0b463e7a5e579904dd6211a520321035526f7`. Lizenztext: `THIRD-PARTY-LICENSE-superpowers.txt`.

Übernommen (nur Markdown):
`test-driven-development`, `systematic-debugging`, `verification-before-completion`, `writing-plans`, `requesting-code-review`, `receiving-code-review`, `finishing-a-development-branch`, `dispatching-parallel-agents`, `using-git-worktrees`.

Geändert gegenüber dem Original:
- Alle Skripte, `.ts`-Beispiele, der Sitzungsstart-Hook und der Visual-Companion (enthält Versions-Ping an primeradiant.com) entfernt.
- Querverweise auf nicht übernommene Skills (`subagent-driven-development`, `executing-plans`, `brainstorming`, `using-superpowers`) durch eigenständige Anweisungen ersetzt.
- Nicht übernommen: `using-superpowers` (erzwingt Skill-Aufruf bei "1 % Chance", widerspricht knapper Arbeitsweise).

Eigenentwicklungen: `stop-slop`, `local-memory`, `observer-lite`, `ui-ux-core`, `skill-vetting`.
Abgelehnt: context7 (entfernter Dienst, Telemetrie), Claude-Mem (Konto, Bezahl-Observer, Telemetrie).

Ideen ohne Textübernahme, eigene Formulierung, nichts installiert: JuliusBrussee/caveman (Apache-2.0, 47c61be) in `token-surgeon`; trailofbits/skills (CC BY-SA 4.0, nur Konzepte, 149d7b2) in `god-secops`; anthropics/skills frontend-design und webapp-testing (Apache-2.0, e4bb5d9) in `ui-ux-core` und `app-builder`; blader/humanizer (MIT, a32f244) in `god-creator`. Einzelheiten: `god-tier-skills/NOTICE.md`.

Assimiliert aus Instagram-Liste "15 GitHub-Repos" (quantacortex-Kommentar, Klone nur gelesen, nie ausgeführt, `scripts/vet-scan.sh` plus Handprüfung; Treffer waren Codekommentare, Lockfile-Hashes und Beispiel-URLs, keine versteckten Anweisungen):
- `ui-ux-core` (Politur in Schichten): heydamir/unslop (CC BY 4.0, 620163e) und Nutlope/hallmark (MIT, 04977e1). Nur Konzepte in eigener Formulierung, kein Satz kopiert, daher keine Namensnennungspflicht; Quelle trotzdem hier genannt.
| Quelle | Commit | Lizenz | Urteil / Grund |
|---|---|---|---|
| heydamir/unslop | 620163e | CC BY 4.0 | Verbessert übernommen (Konzepte) |
| Nutlope/hallmark | 04977e1 | MIT | Verbessert übernommen (Regel mit Ausnahme, Konzepte); sloplint.mjs nicht übernommen (Skript, Together-API-Aufruf in Hilfsskript) |
| xikhar/papercraft | 30e9aaf | MIT | Abgelehnt: Nischenstil (Papier-Optik), `ui-ux-core` deckt Kern |
| alexgreensh/anidoodle | 4ae27d2 | Apache-2.0 | Abgelehnt: Nischenbedarf, Engine mit npm-Abhängigkeiten, Beispiele laden Google Fonts und Fremd-Assets (Zero-Data-Leak) |
| Vincentwei1021/mg-styles-15 | 51703de | MIT | Abgelehnt: Demo-Galerie mit 86 Medien, kein Skill |
| nexu-io/open-design | 829d4c6 | Apache-2.0 | Abgelehnt: 562 SKILL.md, Browser-Erweiterung mit Datenschutztext, Analytics-Verweise, Lieferkettenrisiko |
| heygen-com/hyperframes | 5d05e16 | Apache-2.0 | Weiter abgelehnt (siehe oben) |
| remotion-dev/remotion | 9d64310 | Remotion License | Abgelehnt: keine Open-Source-Lizenz, Firmenlizenz kostenpflichtig |
| ahujasid/mcp-for-blender | 76da658 | GPL-3.0 | Abgelehnt: Telemetrie-Modul, Consent-Dialog, Premium-Hinweise, MCP führt Code aus |
| Comfy-Org/ComfyUI | 1271d36 | GPL-3.0 | Kein Skill, Werkzeug; Custom Nodes führen Fremdcode aus. Nur Docker ohne Netz, falls je gebraucht |
| danielgatis/rembg | 61fca30 | MIT | Kein Skill; lokal nutzbar, Modelle werden zur Laufzeit von GitHub geladen (Hash prüfen) |
| xinntao/Real-ESRGAN | a4abfb2 | BSD-3 | Kein Skill; lokal nutzbar, Modellgewichte extern |
| mrdoob/three.js, excalidraw/excalidraw, airbnb/lottie-web | a4066d0, 30a4c63, bede03d | MIT | Kein Skill; Bibliotheken, bei Bedarf als npm-Abhängigkeit mit festem Stand und lokal gebündelt |

Eigenentwicklung 2026-12-01: `god-skill-assimilator` (Skill-Kompiler, 7 Stufen, `scripts/validate_skill.py` als zweite Skript-Ausnahme neben `vet-scan.sh`). Aus Nutzer-Direktive APEX-ZERO v4.0; Validator übernommen und gehärtet (alle Funde statt erstem Fund, Namensprüfung, `__pycache__` übersprungen, Exit-Code 1, 20 Negativtests grün). Überschneidung mit CLAUDE.md-Protokoll und `skill-vetting` bewusst aufgelöst: Skill erzeugt, jene prüfen und registrieren.
