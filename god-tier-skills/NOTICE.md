# NOTICE

Teile dieses Ordners stammen aus **obra/superpowers** (Jesse Vincent, MIT-Lizenz), Commit `22f0b463e7a5e579904dd6211a520321035526f7`. Lizenztext: `THIRD-PARTY-LICENSE-superpowers.txt`.

Übernommen (nur Markdown):
`test-driven-development`, `systematic-debugging`, `verification-before-completion`, `writing-plans`, `requesting-code-review`, `receiving-code-review`, `finishing-a-development-branch`, `dispatching-parallel-agents`, `using-git-worktrees`.

Geändert gegenüber dem Original:
- Alle Skripte, `.ts`-Beispiele, der Sitzungsstart-Hook und der Visual-Companion (enthält Versions-Ping an primeradiant.com) entfernt.
- Querverweise auf nicht übernommene Skills (`subagent-driven-development`, `executing-plans`, `brainstorming`, `using-superpowers`) durch eigenständige Anweisungen ersetzt.
- Nicht übernommen: `using-superpowers` (erzwingt Skill-Aufruf bei "1 % Chance", widerspricht knapper Arbeitsweise).

Eigenentwicklungen: `stop-slop`, `local-memory`, `observer-lite`, `ui-ux-core`, `skill-vetting`, `app-builder`, `universal-shield`, `pre-mortem-oracle`, `workshop-dispatcher`.
Abgelehnt: context7 (entfernter Dienst, Telemetrie), Claude-Mem (Konto, Bezahl-Observer, Telemetrie).

Inspiration ohne Textübernahme: Abschnitt "Eingriffsdisziplin" in `god-engineer` (Idee: multica-ai/andrej-karpathy-skills, Commit 2c60614, Lizenzdatei fehlt im Repo, plugin.json nennt MIT). Text komplett neu formuliert, nichts kopiert, Plugin nicht installiert.

Inspiration ohne Textübernahme (Ideen neu formuliert, nichts kopiert, nichts installiert):
- `ui-ux-core`: Modus der Fläche, Gewohnheitsmuster, Abnahme am Rendering. Idee: pbakaus/impeccable (Apache-2.0), Commit 9e460a87ef.
- `skill-vetting` (Versionsbindung) und `god-secops` (Agenten und Werkzeugketten). Idee: affaan-m/ECC, Skills mcp-dependency-review und agent-security-hardening (MIT), Commit 4adeee6732.
Geprüft und nicht übernommen (Klone nur gelesen, nie ausgeführt, `scripts/vet-scan.sh` plus Handprüfung):
| Quelle | Commit | Lizenz | Grund |
|---|---|---|---|
| Panniantong/Agent-Reach | 8d9ecc1f55 | MIT | Liest Reddit, X, YouTube (Nutzungsbedingungen, DSGVO), 91 Skripte |
| Egonex-AI/Understand-Anything | b232f35644 | MIT | Hooks laufen nach jedem Werkzeugaufruf (Auto-Update), Build-Schritt bei Installation |
| gsd-build/get-shit-done | bdcaab2c75 | MIT | 345 Skripte, schwerer Workflow, `writing-plans` deckt den Kern |
| bmad-code-org/BMAD-METHOD | e435a22574 | MIT | 415 Markdown-Dateien, Rollenapparat, widerspricht knapper Arbeitsweise |
| affaan-m/ECC | 4adeee6732 | MIT | 1089 Skills, Hooks (`node -e`-Einzeiler), 1422 Skripte: nur Ideen übernommen |
| pbakaus/impeccable | 9e460a87ef | Apache-2.0 | Hook und Startskript (`impeccable hook`/`context`): nur Ideen übernommen |
| hugohe3/ppt-master | 63a03673d5 | MIT | Nischenbedarf, 386 Skripte, `pptx`-Skill vorhanden |
| OpenMontage | 2e003e65fa | AGPL-3.0 | Copyleft, kein Kopieren; 737 Skripte |
| heygen-com/hyperframes | a3e0903763 | Apache-2.0 | 5557 Skripte, Installationsschritte, Nischenbedarf |
| ai-timon/timon | ea9e8da7b9 | AGPL-3.0 | Desktop-App mit stillem Auto-Update, 4226 Skripte, Installationsschritte |
| vercel-labs/skills (find-skills) | 57217cf86b | MIT | Installations-Telemetrie-Ereignis im Quellcode (Abschaltbarkeit nicht geprüft), Auto-Vorschläge aus Riesenverzeichnis |
Die Zahlen sind Funde nach Stichwort und Dateityp, kein Beweis für aktive Telemetrie oder Schadcode.

Inspiration ohne Textübernahme (Klone nur gelesen, nie ausgeführt, nichts installiert; Ideen neu formuliert, kein Satz kopiert):
- `token-surgeon` (Knappmodus): JuliusBrussee/caveman, Commit 47c61be. Seit Version 3.0.0 Apache-2.0 (davor MIT, nicht wie vermutet MIT). Nicht installiert: CLI mit Nutzungs-Telemetrie als Voreinstellung (inhaltsfrei, Abschaltung per Befehl, laut eigener SECURITY.md) und kommerzieller Cloud-Dienst im selben Repo.
- `god-secops` (Code-Audit) und `red-team-guardian` (Auditdisziplin): trailofbits/skills, Commit 149d7b2. Lizenz CC BY-SA 4.0 mit ShareAlike: Texte dürfen nicht übernommen werden, sonst bände die Lizenz unsere Dateien. Nur Konzepte (differential-review, variant-analysis, fp-check, sharp-edges), eigene Fassung. Nicht installiert: 50 Plugins mit Skripten.
- `ui-ux-core` (zwei Durchgänge, Gewohnheitsmuster, Bedientexte) und `app-builder` (Browser-Abnahme): anthropics/skills, Commit e4bb5d9, Skills `frontend-design` und `webapp-testing`, je Apache-2.0 laut `LICENSE.txt` im Skill-Ordner. Andere Skills dieses Repos (docx, pdf, pptx, xlsx) tragen eigene Bedingungen und sind nicht verwendet. Skripte (`with_server.py`) nicht übernommen, Muster neu beschrieben.
- `god-creator` (Anti-Floskel): blader/humanizer, Commit a32f244, MIT. Muster neu gruppiert, Doppelungen mit `stop-slop` vermieden.
Prüfung: Ziel-`SKILL.md` je Quelle auf unsichtbare Zeichen, HTML-Kommentare und Base64 geprüft (sauber). `scripts/vet-scan.sh` über Gesamtrepos liefert Streutreffer (Auswertungstexte, Beispielskripte, Telemetrie-Hinweise in Doku), keine einzeln bis ins Letzte ausgewertet. Zahlen sind Funde nach Stichwort, kein Beweis.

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
