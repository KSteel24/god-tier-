# NOTICE

Teile dieses Ordners stammen aus **obra/superpowers** (Jesse Vincent, MIT-Lizenz), Commit `22f0b463e7a5e579904dd6211a520321035526f7`. Lizenztext: `THIRD-PARTY-LICENSE-superpowers.txt`.

Übernommen (nur Markdown):
`test-driven-development`, `systematic-debugging`, `verification-before-completion`, `writing-plans`, `requesting-code-review`, `receiving-code-review`, `finishing-a-development-branch`, `dispatching-parallel-agents`, `using-git-worktrees`.

Geändert gegenüber dem Original:
- Alle Skripte, `.ts`-Beispiele, der Sitzungsstart-Hook und der Visual-Companion (enthält Versions-Ping an primeradiant.com) entfernt.
- Querverweise auf nicht übernommene Skills (`subagent-driven-development`, `executing-plans`, `brainstorming`, `using-superpowers`) durch eigenständige Anweisungen ersetzt.
- Nicht übernommen: `using-superpowers` (erzwingt Skill-Aufruf bei "1 % Chance", widerspricht knapper Arbeitsweise).

Eigenentwicklungen: `stop-slop`, `local-memory`, `observer-lite`, `ui-ux-core`, `skill-vetting`, `app-builder`.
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
