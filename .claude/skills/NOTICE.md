# NOTICE

Teile dieses Ordners stammen aus **obra/superpowers** (Jesse Vincent, MIT-Lizenz), Commit `22f0b463e7a5e579904dd6211a520321035526f7`. Lizenztext: `THIRD-PARTY-LICENSE-superpowers.txt`.

Übernommen (nur Markdown):
`test-driven-development`, `systematic-debugging`, `verification-before-completion`, `writing-plans`, `requesting-code-review`, `receiving-code-review`, `finishing-a-development-branch`, `dispatching-parallel-agents`, `using-git-worktrees`.

Geändert gegenüber dem Original:
- Alle Skripte, `.ts`-Beispiele, der Sitzungsstart-Hook und der Visual-Companion (enthält Versions-Ping an primeradiant.com) entfernt.
- Querverweise auf nicht übernommene Skills (`subagent-driven-development`, `executing-plans`, `brainstorming`, `using-superpowers`) durch eigenständige Anweisungen ersetzt.
- Verdichtet am 2026-11-26: alle 9 SKILL.md auf höchstens 60 Zeilen Handlungs-Checklisten, letzte Zeile trägt den MIT-Vermerk. Unabhängiger Abgleich Gate für Gate gegen die Originale im Git (zwei QA-Prüfer, 9 Skills PASS, `test-driven-development` mit zwei Nachträgen). Zusatzdateien unverändert.
- Nicht übernommen: `using-superpowers` (erzwingt Skill-Aufruf bei "1 % Chance", widerspricht knapper Arbeitsweise).

Eigenentwicklungen: `stop-slop`, `local-memory`, `observer-lite`, `ui-ux-core`, `skill-vetting`, `app-builder`, `universal-shield`, `pre-mortem-oracle`, `workshop-dispatcher`, `god-buyer`, `negotiation-shark`, `feynman-accelerator`, `life-os-optimizer`, `behoerden-schild`, `finanz-kompass-de`, `skill-forge`, `ios-pwa-standard`, `ios-pwa-design` (die letzten zwölf vollständig eigener Text, keine Fremdquelle).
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

Eingaben vom 2026-11-26 (nur gelesen, nichts geklont oder installiert, Bildkarten und Video ohne Ton gesichtet):
- Karussell "42 Must-haves für dein Claude" (herr_tech, 4 von 7 Karten, Abteilungen Bauen, Design, Wachstum, Content): Listen-Funnel ohne Quellenangabe. Bereits geprüft oder abgedeckt: superpowers, graphify, impeccable, humanizer, HyperFrames, Figma, Playwright (in app-builder). Ungeprüft und nicht übernommen: ui-ux-pro-max (ui-ux-core vorhanden), Firecrawl, Apify, Metricool, Granola, Higgsfield, Perplexity, ElevenLabs, GPT Image, Nano Banana (Konten, Cloud, Bezahldienste). Lokal und frei nutzbar ohne eigenen Skill: ffmpeg, Whisper, Remotion, Puppeteer.
- Video "9 schnellstwachsende GitHub-Repos" (sansser.ai): Funnel ("Comment STARS", DM), reine Sternezahlen. Abgelehnt: Sherlock (Nutzernamen-Suche über Plattformen, Profiling von Personen, DSGVO-Risiko), OpenMausBot, Magpie, Victory (GTA-6-Spielerei), T3 Code. Cloudflare security-audit-skill: nur Ideen-Kandidat, ungeprüft, durch god-secops Code-Audit abgedeckt.
- Nachprüfung derselben Karten (offizielle Repos per Suche aufgelöst, flach geklont, nur gelesen, nichts installiert, Scan mit `scripts/vet-scan.sh`: nur Auto-Generierungs-Kommentare, Test-Unicode, Telemetrie-Doku):
  - `emilkowalski/skills` (MIT, 64eb3de): ÜBERNOMMEN als Konzepte, eigene Worte, in `ui-ux-core` Abschnitt Bewegung (Frequenz-Frage, ease-out, Dauergrenzen, kein Einstieg ab scale 0, nur transform/opacity). Skills und Skripte nicht kopiert.
  - `mvanhorn/last30days-skill` (MIT, 8b3c51a): VERBESSERT in `god-researcher` (Zeitfenster, Engagement ist Aufmerksamkeit statt Wahrheit, wörtliche Community-Zitate). Nicht installiert: 615 Skripte, X/TikTok/Instagram-Quellen brauchen Schlüssel oder Bezahldienste, Personen-Profiling (DSGVO).
  - `garrytan/gstack` (MIT, 306ff23): nicht installiert (70 Skills, 3007 Skripte, Bun und `./setup`, Hooks mit lokalem Analytics-Log, Update-Prüfung gegen GitHub, Telemetrie nur auf Nachfrage, laut eigener Doku). Einzige Idee: Retro im `workshop-dispatcher`. Rest durch `writing-plans`, `chief-architect`, `qa-perfectionist`, `pre-mortem-oracle` abgedeckt; `careful` und `freeze` sind Hooks.
  - `jarrodwatts/claude-hud` (MIT, 5fc08cb): abgelehnt, Plugin führt bei jeder Statusleisten-Aktualisierung Code aus und liest das Transkript. Bedarf per eigenem Skript über `statusline-setup` lösbar.
  - `Leonxlnx/taste-skill` (MIT, d1a2bb4): abgelehnt, 381 Zeilen Skill plus 1665 Dateien, Skripte, `install.sh`, v2 im Umbau; kein belegter Zusatz gegenüber `ui-ux-core`.
- Rückwirkende Nacharbeit vom 2026-11-26 (Dauerauftrag "was nicht passt, passend machen"), Quellen nur gelesen, eigene Worte:
  - `Leonxlnx/taste-skill` (MIT, d1a2bb4): Konzept Angebotsart bestimmt Seitenplan und Verbotsliste in `ui-ux-core` (Abschnitt Art des Angebots). Skripte, Assets, Installer nicht übernommen.
  - `garrytan/gstack` (MIT, 306ff23) Skills `careful` und `freeze`: Verkettungs-Falle bei Löschbefehlen, Force-Push-Regel, Edit-Radius als Disziplin in `god-engineer`. Hooks und Skripte nicht übernommen.
  - `jarrodwatts/claude-hud` (MIT, 5fc08cb): Kontextstand sichtbar halten in `token-surgeon`, Umsetzung über vorhandenen Agenten `statusline-setup`. Plugin nicht übernommen.
- Video "Claude besorgt dir gratis Claude Credits" (herr_tech, 2026-11-27, Bildkarten und Ton-Hinweis ohne Transkript gesichtet, keine Repo-Quelle): Funnel ("Kommentiere CLAUDE") zu einem bezahlten Club (2.999 EUR). VERBESSERT statt übernommen: Kernidee (Programme sammeln, Voraussetzungen prüfen, Tabelle mit Frist und Stand) als Abschnitt "Gratis-Programme und Credits" in `god-strategist`, mit Wahrheitspflicht bei Angaben, Falle-Prüfung und Absenden durch Sir. Nicht übernommen: automatisches Bewerben per Browser-Agent mit echten Firmen- und Personendaten (Zero-Data-Leak, Konten, Betrugsrisiko). Betragsangaben aus dem Video sind ungeprüft und stehen nicht in den Skills.

