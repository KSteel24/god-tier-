# God Tier Skills (sichere Eigenvariante)

Skills ohne Code (Prüfskript `scripts/vet-scan.sh` außerhalb der Skills), kostenlos, ohne Telemetrie. Herkunft und Änderungen: `NOTICE.md`.

| Skill | Ersetzt | Zweck |
|---|---|---|
| `stop-slop` | Stop Slop | KI-Schreibmuster entfernen |
| `local-memory` | Claude-Mem | Gedächtnis in einer lesbaren `MEMORY.md` |
| `observer-lite` | Task Observer | Verbesserungsvorschläge, ändert nie selbst |
| `ui-ux-core` | UI/UX Pro Max | Kompakte Design-Regeln |
| `skill-vetting` | find-skills | Skills finden und prüfen, nie automatisch installieren |
| `app-builder` | eigene | Apps feature-weise bauen: Architektur zuerst, Datenschutz ab Entwurf |
| `universal-shield` | eigene | Verbraucher- und Datenschutzrecht (EU/DE/US): Fallen, Fristen, versandfertiges Schreiben |
| `pre-mortem-oracle` | eigene | Scheiterns-Simulation vor Entscheidungen, fünf kostenlose Gegenmittel |
| `workshop-dispatcher` | eigene | `TASKS.md` als Brücke zwischen iPhone-Ideen und PC-Abarbeitung |
| `god-engineer`, `god-secops`, `god-researcher`, `god-strategist`, `god-creator`, `god-automator`, `god-polymath` | eigene | Sieben universelle Fachskills (`god-engineer` nur noch Trigger auf den TDD-Gate) |
| `test-driven-development` (archiviert, ersetzt durch `god-tdd`), `systematic-debugging` (archiviert, ersetzt durch `god-debug`), `verification-before-completion` (archiviert, ersetzt durch `god-verify`), `writing-plans` (archiviert, ersetzt durch `god-plan`), `requesting-code-review`, `receiving-code-review` (archiviert, ersetzt durch `god-review-receive`), `finishing-a-development-branch` (archiviert, ersetzt durch `god-branch-finish`), `dispatching-parallel-agents` (archiviert, ersetzt durch `god-dispatch`), `using-git-worktrees` (archiviert, ersetzt durch `god-worktree`) | superpowers (MIT) | Entwicklungsdisziplin, nur Markdown |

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
