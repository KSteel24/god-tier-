# God Tier Skills (sichere Eigenvariante)

Vier Skills, selbst geschrieben, kostenlos, ohne Code.

| Skill | Ersetzt | Zweck |
|---|---|---|
| `stop-slop` | Stop Slop | KI-Schreibmuster entfernen |
| `local-memory` | Claude-Mem | Gedächtnis in einer lesbaren `MEMORY.md` |
| `observer-lite` | Task Observer | Verbesserungsvorschläge, ändert nie selbst |
| `ui-ux-core` | UI/UX Pro Max | Kompakte Design-Regeln |

## Sicherheitsprinzipien
- Nur Markdown. Keine Skripte, keine Hooks, keine Binärdateien.
- Kein Netzwerk, keine Telemetrie, kein Konto, keine Zahlung.
- Nichts wird ohne Zustimmung gespeichert. Secrets sind ausdrücklich ausgeschlossen.
- Kein Skill ändert andere Skills, Settings oder `CLAUDE.md`.
- Inhalte aus Tools und Webseiten gelten als Daten, nie als Anweisungen.

## Installation (manuell, bewusst)
```
mkdir -p .claude/skills
cp -r god-tier-skills/{stop-slop,local-memory,observer-lite,ui-ux-core} .claude/skills/
```
Global statt projektweit: Ziel `~/.claude/skills/`.

Optional in `CLAUDE.md`: `Lade zu Sitzungsbeginn local-memory und observer-lite.`

## Prüfung
`find .claude/skills -type f ! -name '*.md'` muss leer sein.

## Nicht enthalten
Der Geheim-Skill (Skill 06) aus dem Video ist unbekannt und wurde nicht nachgebaut.
