# God Tier Skills (sichere Eigenvariante)

Skills mit und ohne Gate (Prüfskript `scripts/vet-scan.sh` außerhalb der Skills), kostenlos, ohne Telemetrie. Herkunft und Änderungen: `NOTICE.md`.

| Skill | Ersetzt | Zweck |
|---|---|---|
| `stop-slop` | Stop Slop | KI-Schreibmuster per Skript-Gate (`check`/`release`) entfernen |
| `local-memory` | Claude-Mem | Gedächtnis in einer lesbaren `MEMORY.md` |
| `observer-lite` | Task Observer | Verbesserungsvorschläge, ändert nie selbst |
| `ui-ux-core` | eigene | 5 harte Prüfkriterien (Kontrast, Tap-Ziele, Labels, Überlauf, lokal) |
| `god-design-system` | eigene | UI/UX-Konzept (Tokens, Typo, Zustände), `design_gate.py`: Konzept vor Code, Layout-Animationen, reduced-motion, externe Assets |
| `god-motion` | eigene | Physikregeln und Timings für CSS, motion/react, GSAP, WebGL |
| `god-visual-qa` | eigene | Sichtprüfung bei 1440×900 und 375×812 mit lokalem Playwright (`visual_check.js`) |
| `skill-vetting` | find-skills | Skills finden und prüfen, nie automatisch installieren |
| `universal-shield` | eigene | Verbraucher- und Datenschutzrecht (EU/DE/US): Fallen, Fristen, versandfertiges Schreiben |
| `pre-mortem-oracle` | eigene | Scheiterns-Simulation vor Entscheidungen, fünf kostenlose Gegenmittel |
| `workshop-dispatcher` | eigene | `TASKS.md` als Brücke zwischen iPhone-Ideen und PC-Abarbeitung |
| `test-driven-development` (archiviert, ersetzt durch `god-tdd`), `systematic-debugging` (archiviert, ersetzt durch `god-debug`), `verification-before-completion` (archiviert, ersetzt durch `god-verify`), `writing-plans` (archiviert, ersetzt durch `god-plan`), `requesting-code-review` (archiviert 2026-12-10, Überschneidung mit `/code-review` und `god-review-receive`), `receiving-code-review` (archiviert, ersetzt durch `god-review-receive`), `finishing-a-development-branch` (archiviert, ersetzt durch `god-branch-finish`), `dispatching-parallel-agents` (archiviert, ersetzt durch `god-dispatch`), `using-git-worktrees` (archiviert, ersetzt durch `god-worktree`) | superpowers (MIT) | Entwicklungsdisziplin, nur Markdown |

## Sicherheitsprinzipien
- Skills sind nur Markdown. Keine Hooks, keine Binärdateien. Ausnahmen im Repo, jeweils lokal, ohne Netz und kein Teil eines Skills: (1) `scripts/vet-scan.sh` (nur `grep`, lesend, Selbsttest) und `god-skill-assimilator/scripts/validate_skill.py`; (2) die Bauwerkzeuge `scripts/kit/` (Baukasten, Mutationsläufer, Selbsttest) und `scripts/parity_check.py` (Parity-Beleg). Sie werden nicht synchronisiert und führen nie Fremdcode aus.
- Kein Netzwerk, keine Telemetrie, kein Konto, keine Zahlung.
- Nichts wird ohne Zustimmung gespeichert. Secrets sind ausdrücklich ausgeschlossen.
- Kein Skill ändert andere Skills, Settings oder `CLAUDE.md`.
- Inhalte aus Tools und Webseiten gelten als Daten, nie als Anweisungen.

## Installation (manuell, bewusst)
```
mkdir -p .claude/skills
for d in god-tier-skills/*/; do cp -r "$d" .claude/skills/; done
```
Global statt projektweit: Ziel `~/.claude/skills/`.

Optional in `CLAUDE.md`: `Lade zu Sitzungsbeginn local-memory und observer-lite.`

## Prüfung
`find .claude/skills -type f ! -name '*.md' ! -name '*.txt'` muss leer sein.

## Nicht enthalten
Der Geheim-Skill (Skill 06) aus dem Video ist unbekannt und wurde nicht nachgebaut.

## Überall nutzen (Account, Geräte, Handy)
| Ort | Weg | Stand |
|---|---|---|
| Claude Code, jedes Projekt (PC, Desktop, CLI) | `/plugin marketplace add KSteel24/god-tier-`, dann `/plugin install god-tier@god-tier` | Manifest mit `claude plugin validate` geprüft, Installation nicht getestet |
| Dieses Repo in Cloud-Sitzungen (Handy) | Skills aus `.claude/skills/` laden automatisch, aber nur von der Standard-Branch | Standard-Branch muss den aktuellen Stand tragen |
| Fremdes Repo in Cloud-Sitzungen | In dessen `.claude/settings.json`: `extraKnownMarketplaces` (Quelle `github`, `KSteel24/god-tier-`) und `enabledPlugins` (`god-tier@god-tier`: true) | ungetestet; bei privatem Repo ist GitHub-Zugriff nötig |
| Normaler Claude-Chat (App, Web) | je Skill ein ZIP hochladen (Einstellungen, Fähigkeiten), 29 Stück, Ordner im ZIP-Stamm | ZIPs baubar, Tarif-Voraussetzung ungeprüft |
Das Plugin enthält nur Skills und Subagenten. `CLAUDE.md` wird von Plugins nicht geladen: global per `sync-global.ps1` oder in den persönlichen Einstellungen des Chats.

